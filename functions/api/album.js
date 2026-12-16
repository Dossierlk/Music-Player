import { musicBrainz, json, isUuid, artistNameOf, artistIdOf, coverUrl, formatDuration, COLORS, CACHE_LONG } from "../_shared/music.js";

// Album details plus the track listing of its earliest official release.
export async function onRequestGet({ request }) {
  const id = new URL(request.url).searchParams.get("id");
  if (!isUuid(id)) return json({ error: "A valid album ID is required." }, 400);

  try {
    const group = await musicBrainz(`/release-group/${id}`, { inc: "artist-credits+releases" });
    const releases = [...(group.releases || [])].sort((a, b) => (a.date || "9999").localeCompare(b.date || "9999"));
    const artist = artistNameOf(group["artist-credit"]);
    const artistId = artistIdOf(group["artist-credit"]);
    const image = coverUrl("release-group", id, 500);

    let tracks = [];
    if (releases[0]) {
      const release = await musicBrainz(`/release/${releases[0].id}`, { inc: "recordings+artist-credits" });
      tracks = (release.media || []).flatMap((medium, discIndex) =>
        (medium.tracks || medium.track || []).map((track, i) => ({
          id: track.recording?.id || track.id,
          title: track.title || track.recording?.title || "Unknown title",
          artist,
          artistId,
          album: group.title,
          releaseGroupId: id,
          image,
          position: track.position ?? track.number ?? i + 1,
          disc: discIndex + 1,
          durationMs: track.length || track.recording?.length || 0,
          duration: formatDuration(track.length || track.recording?.length),
          color: COLORS[i % COLORS.length]
        }))
      );
    }

    return json({
      id: group.id,
      title: group.title,
      date: group["first-release-date"] || "",
      type: group["primary-type"] || "",
      artist,
      artistId,
      image,
      tracks
    }, 200, CACHE_LONG);
  } catch {
    return json({ error: "Album details are unavailable right now." }, 502);
  }
}
