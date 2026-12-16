const json = (data, status = 200) => new Response(JSON.stringify(data), {
  status,
  headers: {
    "content-type": "application/json; charset=utf-8",
    "cache-control": "public, max-age=0, s-maxage=3600"
  }
});

export async function onRequestGet({ request }) {
  const url = new URL(request.url);
  const query = (url.searchParams.get("q") || "").trim().slice(0, 120);
  if (query.length < 2) return json({ tracks: [] });

  const endpoint = new URL("https://musicbrainz.org/ws/2/recording/");
  endpoint.searchParams.set("query", query);
  endpoint.searchParams.set("fmt", "json");
  endpoint.searchParams.set("limit", "25");

  try {
    const upstream = await fetch(endpoint.toString(), {
      headers: {
        "accept": "application/json",
        "user-agent": "MuseMusicPlayer/1.0 (https://muse-music-player.pages.dev)"
      },
      cf: { cacheTtl: 3600, cacheEverything: true }
    });
    if (!upstream.ok) return json({ error: "Music catalog request failed." }, 502);

    const payload = await upstream.json();
    const tracks = (payload.recordings || []).map((recording, index) => {
      const credits = (recording["artist-credit"] || [])
        .map(part => typeof part === "string" ? part : part.name || part.artist?.name || "")
        .filter(Boolean);
      const release = recording.releases?.[0];
      const durationMs = recording.length || 0;
      const duration = durationMs
        ? `${Math.floor(durationMs / 60000)}:${String(Math.floor(durationMs / 1000) % 60).padStart(2, "0")}`
        : "—";
      const releaseId = release?.id;
      return {
        id: recording.id || `recording-${index}`,
        title: recording.title || "Unknown title",
        artist: credits.join(""),
        album: release?.title || "Unknown album",
        duration,
        color: ["cover-red", "cover-sand", "cover-violet", "cover-blue", "cover-orange", "cover-night", "cover-pink", "cover-earth"][index % 8],
        image: releaseId ? `https://coverartarchive.org/release/${releaseId}/front-250` : null,
        releaseId
      };
    });
    return json({ tracks });
  } catch {
    return json({ error: "Unable to reach the music catalog right now." }, 502);
  }
}
