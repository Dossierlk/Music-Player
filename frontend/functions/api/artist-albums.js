const json = (data, status = 200) => new Response(JSON.stringify(data), { status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "public, max-age=0, s-maxage=3600" } });
const headers = { accept: "application/json", "user-agent": "MuseMusicPlayer/1.0 (https://muse-music-player.pages.dev)" };
export async function onRequestGet({ request }) {
  const id = new URL(request.url).searchParams.get("id");
  if (!id || !/^[0-9a-f-]{36}$/i.test(id)) return json({ error: "A valid artist ID is required." }, 400);
  try {
    const endpoint = new URL("https://musicbrainz.org/ws/2/release-group/");
    endpoint.searchParams.set("artist", id); endpoint.searchParams.set("fmt", "json"); endpoint.searchParams.set("limit", "50"); endpoint.searchParams.set("type", "album|ep"); endpoint.searchParams.set("inc", "releases");
    const response = await fetch(endpoint, { headers, cf: { cacheTtl: 3600, cacheEverything: true } });
    if (!response.ok) return json({ error: "Artist albums unavailable." }, 502);
    const payload = await response.json();
    const albums = (payload["release-groups"] || []).map((group, i) => ({ id: group.id, title: group.title, date: group["first-release-date"] || "", type: group["primary-type"] || "", image: group.releases?.[0]?.id ? "https://coverartarchive.org/release/" + group.releases[0].id + "/front-250" : null, color: ["cover-red","cover-sand","cover-violet","cover-blue","cover-orange","cover-night","cover-pink","cover-earth"][i % 8] }));
    return json({ albums });
  } catch { return json({ error: "Unable to load artist albums." }, 502); }
}