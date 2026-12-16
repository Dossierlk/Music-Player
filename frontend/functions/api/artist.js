import { musicBrainz, json, isUuid, USER_AGENT, CACHE_LONG } from "../_shared/music.js";

// Artist profile: MusicBrainz metadata plus the English Wikipedia summary (bio and photo).
export async function onRequestGet({ request }) {
  const id = new URL(request.url).searchParams.get("id");
  if (!isUuid(id)) return json({ error: "A valid artist ID is required." }, 400);

  try {
    const artist = await musicBrainz(`/artist/${id}`, { inc: "url-rels+tags" });
    const wikiUrl = (artist.relations || []).find(r => r.type === "wikipedia")?.url?.resource || "";
    const title = wikiUrl.includes("/wiki/") ? decodeURIComponent(wikiUrl.split("/wiki/")[1]) : "";

    let bio = "", image = null, wikipedia = wikiUrl || null;
    if (title) {
      const summary = await fetch(`https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(title)}`, {
        headers: { accept: "application/json", "user-agent": USER_AGENT },
        cf: { cacheTtl: 86400, cacheEverything: true }
      });
      if (summary.ok) {
        const page = await summary.json();
        bio = page.extract || "";
        image = page.originalimage?.source || page.thumbnail?.source || null;
        wikipedia = page.content_urls?.desktop?.page || wikiUrl;
      }
    }

    return json({
      id: artist.id,
      name: artist.name,
      type: artist.type || "",
      country: artist.country || "",
      area: artist.area?.name || artist["begin-area"]?.name || "",
      begin: artist["life-span"]?.begin || "",
      end: artist["life-span"]?.end || "",
      ended: !!artist["life-span"]?.ended,
      disambiguation: artist.disambiguation || "",
      tags: (artist.tags || []).slice(0, 8).map(t => t.name),
      bio,
      image,
      wikipedia
    }, 200, CACHE_LONG);
  } catch {
    return json({ error: "Artist details are unavailable right now." }, 502);
  }
}
