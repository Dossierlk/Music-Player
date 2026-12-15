const MUSICBRAINZ_BASE = "https://musicbrainz.org/ws/2";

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