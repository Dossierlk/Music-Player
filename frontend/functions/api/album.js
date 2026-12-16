const json = (data, status = 200) => new Response(JSON.stringify(data), { status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "public, max-age=0, s-maxage=3600" } });
const headers = { accept: "application/json", "user-agent": "MuseMusicPlayer/1.0 (https://muse-music-player.pages.dev)" };
export async function onRequestGet({ request }) {
  const id = new URL(request.url).searchParams.get("id");
  if (!id || !/^[0-9a-f-]{36}$/i.test(id)) return json({ error: "A valid album ID is required." }, 400);
  try {
    const endpoint = new URL(`https://musicbrainz.org/ws/2/release-group/${id}`);
    endpoint.searchParams.set("fmt", "json"); endpoint.searchParams.set("inc", "releases+artist-credits");
    const response = await fetch(endpoint, { headers, cf: { cacheTtl: 86400, cacheEverything: true } });
    if (!response.ok) return json({ error: "Album details unavailable." }, 502);
    const a = await response.json(); const releaseId = a.releases?.[0]?.id;
    return json({ id: a.id, title: a.title, date: a["first-release-date"] || "", artist: (a["artist-credit"] || []).map(x => typeof x === "string" ? x : x.name || x.artist?.name || "").join(""), image: releaseId ? `https://coverartarchive.org/release/${releaseId}/front-500` : null, releaseId, type: a["primary-type"] || "" });
  } catch { return json({ error: "Unable to load album details." }, 502); }
}