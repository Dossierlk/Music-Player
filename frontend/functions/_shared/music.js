// Shared helpers for the Pages Functions API. Keeps MusicBrainz / Cover Art Archive
// calls, response shaping and caching in one place.

export const MB_BASE = "https://musicbrainz.org/ws/2";
export const USER_AGENT = "Muse/1.0 (https://music.sasmithamedhan.com)";
export const COLORS = ["cover-red", "cover-sand", "cover-violet", "cover-blue", "cover-orange", "cover-night", "cover-pink", "cover-earth"];

// Edge cache windows. Metadata changes rarely, so repeat visits are served from the cache.
export const CACHE_SHORT = "public, max-age=300, s-maxage=3600";
export const CACHE_LONG = "public, max-age=3600, s-maxage=604800, stale-while-revalidate=86400";

export function json(data, status = 200, cacheControl = CACHE_SHORT) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": cacheControl }
  });
}

export function isUuid(value) {
  return typeof value === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
}

// MusicBrainz asks for a meaningful User-Agent and at most ~1 request per second.
export async function musicBrainz(path, params = {}) {
  const url = new URL(MB_BASE + path);
  url.searchParams.set("fmt", "json");
  for (const [key, value] of Object.entries(params)) url.searchParams.set(key, value);
  const response = await fetch(url, {
    headers: { accept: "application/json", "user-agent": USER_AGENT },
    cf: { cacheTtl: 86400, cacheEverything: true }
  });
  if (!response.ok) throw new Error(`MusicBrainz responded ${response.status}`);
  return response.json();
}

export const artistNameOf = credits => (credits || [])
  .map(part => typeof part === "string" ? part : part.name || part.artist?.name || "")
  .join("");

export const artistIdOf = credits => credits?.[0]?.artist?.id || null;

// Cover Art Archive: release-group art is the album cover; release art is the fallback.
export function coverUrl(kind, id, size = 250) {
  return id ? `https://coverartarchive.org/${kind}/${id}/front-${size}` : null;
}

export function formatDuration(ms) {
  if (!ms) return "—";
  const total = Math.floor(ms / 1000);
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")}`;
}

export function normalizeRecording(recording, index = 0) {
  const release = recording.releases?.[0];
  const releaseGroupId = release?.["release-group"]?.id || null;
  return {
    id: recording.id || `recording-${index}`,
    title: recording.title || "Unknown title",
    artist: artistNameOf(recording["artist-credit"]),
    artistId: artistIdOf(recording["artist-credit"]),
    album: release?.title || "Unknown album",
    releaseDate: recording["first-release-date"] || release?.date || "",
    isrc: recording.isrcs?.[0] || "",
    releaseGroupId,
    duration: formatDuration(recording.length),
    durationMs: recording.length || 0,
    color: COLORS[index % COLORS.length],
    image: coverUrl("release-group", releaseGroupId) || coverUrl("release", release?.id) || null
  };
}
