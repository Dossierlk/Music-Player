import { musicBrainz, json, isUuid, coverUrl, CACHE_LONG } from "../_shared/music.js";

// Discography: every release group credited to the artist, newest first.
export async function onRequestGet({ request }) {
  const id = new URL(request.url).searchParams.get("id");
  if (!isUuid(id)) return json({ error: "A valid artist ID is required." }, 400);

  try {
    const data = await musicBrainz("/release-group", { artist: id, limit: "100" });
    const albums = (data["release-groups"] || [])
      .map(rg => ({
        id: rg.id,
        title: rg.title,
        firstReleaseDate: rg["first-release-date"] || "",
        primaryType: rg["primary-type"] || "",
        secondaryTypes: rg["secondary-types"] || [],
        image: coverUrl("release-group", rg.id)
      }))
      .sort((a, b) => (b.firstReleaseDate || "").localeCompare(a.firstReleaseDate || ""));
    return json({ albums }, 200, CACHE_LONG);
  } catch {
    return json({ error: "Discography is unavailable right now." }, 502);
  }
}
