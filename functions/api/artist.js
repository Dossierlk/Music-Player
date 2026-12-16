const json = (data, status = 200) => new Response(JSON.stringify(data), { status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "public, max-age=0, s-maxage=3600" } });
const headers = { accept: "application/json", "user-agent": "MuseMusicPlayer/1.0 (https://muse-music-player.pages.dev)" };
export async function onRequestGet({ request }) {
  const id = new URL(request.url).searchParams.get("id");
  if (!id || !/^[0-9a-f-]{36}$/i.test(id)) return json({ error: "A valid artist ID is required." }, 400);
  try {
    const endpoint = new URL(`https://musicbrainz.org/ws/2/artist/${id}`);
    endpoint.searchParams.set("fmt", "json"); endpoint.searchParams.set("inc", "url-rels");
    const response = await fetch(endpoint, { headers, cf: { cacheTtl: 86400, cacheEverything: true } });
    if (!response.ok) return json({ error: "Artist details unavailable." }, 502);
    const a = await response.json();
    const wiki = (a.relations || []).find(r => r.type === "wikipedia");
    let image = null;
    if (wiki?.url?.resource) {
      try {
        const title = decodeURIComponent(wiki.url.resource.split("/").pop());
        const summary = await fetch("https://en.wikipedia.org/api/rest_v1/page/summary/" + encodeURIComponent(title), { headers: { accept: "application/json" }, cf: { cacheTtl: 86400, cacheEverything: true } });
        if (summary.ok) image = (await summary.json()).thumbnail?.source || null;
      } catch {}
    }
    return json({ id: a.id, name: a.name, disambiguation: a.disambiguation || "", country: a.country || "", type: a.type || "", begin: a["life-span"]?.begin || "", wikipedia: wiki?.url?.resource || null, image });
  } catch { return json({ error: "Unable to load artist details." }, 502); }
}