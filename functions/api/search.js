const json = (data, status = 200) => new Response(JSON.stringify(data), {
  status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "public, max-age=0, s-maxage=3600" }
});
const headers = { accept: "application/json", "user-agent": "MuseMusicPlayer/1.0 (https://muse-music-player.pages.dev)" };
const colors = ["cover-red","cover-sand","cover-violet","cover-blue","cover-orange","cover-night","cover-pink","cover-earth"];
const artistName = credits => (credits || []).map(part => typeof part === "string" ? part : part.name || part.artist?.name || "").join("");

export async function onRequestGet({ request }) {
  const url = new URL(request.url);
  const query = (url.searchParams.get("q") || "").trim().slice(0, 120);
  const type = url.searchParams.get("type") || "track";
  if (query.length < 2) return json({ results: [] });
  const entity = type === "artist" ? "artist" : type === "album" ? "release-group" : "recording";
  const endpoint = new URL(`https://musicbrainz.org/ws/2/${entity}/`);
  endpoint.searchParams.set("query", query);
  endpoint.searchParams.set("fmt", "json");
  endpoint.searchParams.set("limit", "20");
  if (type === "album") endpoint.searchParams.set("inc", "releases");
  try {
    const upstream = await fetch(endpoint.toString(), { headers, cf: { cacheTtl: 3600, cacheEverything: true } });
    if (!upstream.ok) return json({ error: "Music catalog request failed." }, 502);
    const payload = await upstream.json();
    if (type === "artist") return json({ results: (payload.artists || []).map(a => ({
      id: a.id, name: a.name, disambiguation: a.disambiguation || "", country: a.country || "", type: a.type || ""
    })) });
    if (type === "album") return json({ results: (payload["release-groups"] || []).map(a => ({
      id: a.id, title: a.title, artist: artistName(a["artist-credit"]),
      firstReleaseDate: a["first-release-date"] || "", primaryType: a["primary-type"] || "",
      image: a.releases?.[0]?.id ? "https://coverartarchive.org/release/" + a.releases[0].id + "/front-250" : null
    })) });
    return json({ results: (payload.recordings || []).map((recording, index) => {
      const release = recording.releases?.[0];
      const releaseId = release?.id;
      const durationMs = recording.length || 0;
      return {
        id: recording.id || `recording-${index}`, title: recording.title || "Unknown title",
        artist: artistName(recording["artist-credit"]), album: release?.title || "Unknown album",
        duration: durationMs ? `${Math.floor(durationMs / 60000)}:${String(Math.floor(durationMs / 1000) % 60).padStart(2, "0")}` : "—",
        color: colors[index % colors.length],
        image: releaseId ? `https://coverartarchive.org/release/${releaseId}/front-250` : null,
        releaseId
      };
    }) });
  } catch { return json({ error: "Unable to reach the music catalog right now." }, 502); }
}