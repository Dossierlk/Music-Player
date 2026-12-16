import { musicBrainz, json, isUuid, artistNameOf, artistIdOf, coverUrl, normalizeRecording, CACHE_SHORT } from "../_shared/music.js";

export async function onRequestGet({ request }) {
  const url = new URL(request.url);
  const query = (url.searchParams.get("q") || "").trim().slice(0, 120);
  const type = url.searchParams.get("type") || "track";
  if (query.length < 2) return json({ results: [] });

  try {
    if (type === "artist") {
      const data = await musicBrainz("/artist/", { query, limit: "20" });
      return json({ results: (data.artists || []).map(a => ({
        id: a.id, name: a.name, disambiguation: a.disambiguation || "", country: a.country || "", type: a.type || ""
      })) }, 200, CACHE_SHORT);
    }
    if (type === "album") {
      const data = await musicBrainz("/release-group/", { query, limit: "20" });
      return json({ results: (data["release-groups"] || []).map(a => ({
        id: a.id, title: a.title, artist: artistNameOf(a["artist-credit"]), artistId: artistIdOf(a["artist-credit"]),
        firstReleaseDate: a["first-release-date"] || "", primaryType: a["primary-type"] || "",
        image: coverUrl("release-group", a.id)
      })) }, 200, CACHE_SHORT);
    }
    const data = await musicBrainz("/recording/", { query, limit: "20" });
    return json({ results: (data.recordings || []).map(normalizeRecording) }, 200, CACHE_SHORT);
  } catch {
    return json({ error: "Music catalog request failed." }, 502);
  }
}
