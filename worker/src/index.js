const MUSICBRAINZ_BASE = "https://musicbrainz.org/ws/2";
const YOUTUBE_API = "https://www.googleapis.com/youtube/v3";
let lastMusicBrainzRequestAt = 0;

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);

    if (request.method === "OPTIONS") {
      return new Response(null, { headers: corsHeaders() });
    }

    if (url.pathname === "/api/health") {
      return json({ ok: true, service: "music-api", version: env.APP_VERSION || "dev" });
    }

    if (url.pathname === "/api/search" && request.method === "GET") {
      return handleSearch(url, ctx);
    }

    if (url.pathname === "/api/match" && request.method === "GET") {
      return handleMatch(url, env, ctx);
    }

    return json({ error: "Not found" }, 404);
  }
};

async function handleSearch(url, ctx) {
  const query = (url.searchParams.get("q") || "").trim();
  if (!query) return json({ error: "A search query is required." }, 400);
  if (query.length > 120) return json({ error: "Search query is too long." }, 400);

  const cacheKey = new Request(`https://music-api-cache.local/search?q=${encodeURIComponent(query.toLowerCase())}`);
  const cache = caches.default;
  const cached = await cache.match(cacheKey);
  if (cached) {
    const response = new Response(cached.body, cached);
    response.headers.set("X-MUSIC-Cache", "HIT");
    return response;
  }

  const mbUrl = new URL(`${MUSICBRAINZ_BASE}/recording/`);
  mbUrl.searchParams.set("query", query);
  mbUrl.searchParams.set("fmt", "json");
  mbUrl.searchParams.set("limit", "25");

  try {
    await paceMusicBrainz();
    const upstream = await fetch(mbUrl, {
      headers: {
        "Accept": "application/json",
        "User-Agent": "MUSIC/0.1.0 (https://music.sasmithamedhan.com)"
      }
    });

    if (upstream.status === 503) {
      return json({ error: "Music catalog is busy. Please wait a moment and try again." }, 503);
    }
    if (!upstream.ok) {
      return json({ error: "The music catalog could not complete this search." }, 502);
    }

    const payload = await upstream.json();
    const recordings = (payload.recordings || []).map((recording) => ({
      id: recording.id,
      title: recording.title || "Untitled recording",
      length: recording.length ?? null,
      isrcs: recording.isrcs || [],
      artistCredit: (recording["artist-credit"] || [])
        .filter((credit) => typeof credit === "object")
        .map((credit) => ({
          name: credit.name || credit.artist?.name || "",
          joinphrase: credit.joinphrase || "",
          artistId: credit.artist?.id || null
        })),
      releases: (recording.releases || []).slice(0, 3).map((release) => ({
        id: release.id,
        title: release.title,
        date: release.date || null
      }))
    }));

    const response = json({ recordings, count: recordings.length });
    response.headers.set("Cache-Control", "public, max-age=300");
    response.headers.set("X-MUSIC-Cache", "MISS");
    ctx.waitUntil(cache.put(cacheKey, response.clone()));
    return response;
  } catch {
    return json({ error: "Unable to reach the music catalog. Please try again." }, 502);
  }
}

async function handleMatch(url, env, ctx) {
  const mbid = (url.searchParams.get("mbid") || "").trim();
  const title = (url.searchParams.get("title") || "").trim();
  const artist = (url.searchParams.get("artist") || "").trim();
  const duration = Number(url.searchParams.get("duration") || 0);

  if (!mbid || !title || !artist) {
    return json({ error: "Recording ID, title and artist are required." }, 400);
  }
  if (!env.YOUTUBE_API_KEY) {
    return json({ error: "YouTube matching is not configured yet. Add YOUTUBE_API_KEY to the Worker secrets." }, 503);
  }

  const cacheKey = new Request(`https://music-api-cache.local/match/${encodeURIComponent(mbid)}`);
  const cache = caches.default;
  const cached = await cache.match(cacheKey);
  if (cached) {
    const response = new Response(cached.body, cached);
    response.headers.set("X-MUSIC-Cache", "HIT");
    return response;
  }

  try {
    const searchUrl = new URL(`${YOUTUBE_API}/search`);
    searchUrl.search = new URLSearchParams({
      key: env.YOUTUBE_API_KEY,
      part: "snippet",
      type: "video",
      maxResults: "8",
      q: `${artist} ${title} official audio`,
      videoCategoryId: "10"
    });

    const searchResponse = await fetch(searchUrl);
    if (!searchResponse.ok) {
      return json({ error: "YouTube search could not be completed. Check the API key and quota." }, 502);
    }
    const searchData = await searchResponse.json();
    const ids = (searchData.items || []).map((item) => item.id?.videoId).filter(Boolean);
    if (!ids.length) return json({ match: null, candidates: [] });

    const detailsUrl = new URL(`${YOUTUBE_API}/videos`);
    detailsUrl.search = new URLSearchParams({
      key: env.YOUTUBE_API_KEY,
      part: "snippet,contentDetails",
      id: ids.join(",")
    });
    const detailsResponse = await fetch(detailsUrl);
    if (!detailsResponse.ok) {
      return json({ error: "YouTube video details could not be loaded." }, 502);
    }
    const detailsData = await detailsResponse.json();

    const candidates = (detailsData.items || [])
      .map((video) => scoreCandidate(video, { title, artist, duration }))
      .filter(Boolean)
      .sort((a, b) => b.confidence - a.confidence)
      .slice(0, 8);

    const best = candidates[0] || null;
    const result = {
      match: best && best.confidence >= 0.68 ? best : null,
      candidates,
      needsConfirmation: Boolean(best && best.confidence >= 0.55 && best.confidence < 0.68)
    };

    const response = json(result);
    response.headers.set("Cache-Control", "public, max-age=86400");
    ctx.waitUntil(cache.put(cacheKey, response.clone()));
    return response;
  } catch {
    return json({ error: "Unable to contact YouTube right now." }, 502);
  }
}

function scoreCandidate(video, target) {
  const snippet = video.snippet || {};
  const videoTitle = snippet.title || "";
  const channelTitle = snippet.channelTitle || "";
  const videoId = video.id;
  if (!videoId) return null;

  const lower = videoTitle.toLowerCase();
  const rejected = /\b(cover|karaoke|tribute|reaction|remix|sped up|slowed|nightcore|live|concert|instrumental|8d audio|fan made)\b/i;
  if (rejected.test(lower)) return null;

  const videoDuration = parseIsoDuration(video.contentDetails?.duration);
  const titleScore = similarity(videoTitle, target.title);
  const artistScore = similarity(videoTitle + " " + channelTitle, target.artist);
  const durationScore = target.duration > 0 && videoDuration > 0
    ? Math.max(0, 1 - Math.abs(videoDuration - target.duration) / Math.max(target.duration, 1))
    : 0.5;

  const officialChannel = /- topic$/i.test(channelTitle) || /\bofficial\b/i.test(channelTitle);
  const officialTitle = /\bofficial audio\b|\bofficial music video\b/i.test(videoTitle);
  const officialBonus = officialChannel || officialTitle ? 1 : 0;

  const confidence = Math.min(1, titleScore * 0.45 + artistScore * 0.30 + durationScore * 0.20 + officialBonus * 0.05);
  return {
    videoId,
    title: videoTitle,
    channelTitle,
    durationSeconds: videoDuration,
    confidence: Number(confidence.toFixed(3)),
    officialSignal: officialChannel ? "channel" : officialTitle ? "title" : "none",
    embedUrl: `https://www.youtube.com/embed/${encodeURIComponent(videoId)}`
  };
}

async function paceMusicBrainz() {
  // Best-effort per-isolate pacing; edge cache handles repeated searches.
  const now = Date.now();
  const wait = Math.max(0, 1100 - (now - lastMusicBrainzRequestAt));
  lastMusicBrainzRequestAt = Math.max(now, lastMusicBrainzRequestAt + 1100);
  if (wait) await new Promise((resolve) => setTimeout(resolve, wait));
}

function normalize(value) {
  return String(value || "")
    .toLowerCase()
    .replace(/\[[^\]]*\]|\([^)]*\)/g, " ")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function similarity(a, b) {
  const left = normalize(a).split(/\s+/).filter(Boolean);
  const right = normalize(b).split(/\s+/).filter(Boolean);
  if (!left.length || !right.length) return 0;
  const leftSet = new Set(left);
  const rightSet = new Set(right);
  const intersection = [...leftSet].filter((word) => rightSet.has(word)).length;
  // Recall-style matching tolerates extra words such as "Official Audio" in provider titles.
  return intersection / rightSet.size;
}

function parseIsoDuration(value) {
  if (!value) return 0;
  const match = value.match(/PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/);
  if (!match) return 0;
  return Number(match[1] || 0) * 3600 + Number(match[2] || 0) * 60 + Number(match[3] || 0);
}

function corsHeaders() {
  return {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type"
  };
}

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      ...corsHeaders()
    }
  });
}