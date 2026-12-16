import { musicBrainz, json, normalizeRecording, CACHE_LONG } from "../_shared/music.js";

// Curated starting points for the home screen. The whole response is cached at the edge,
// so only the first visitor after a cold cache waits for the MusicBrainz lookups.
const SEEDS = [
  ["Blinding Lights", "The Weeknd"],
  ["Nights", "Frank Ocean"],
  ["Bohemian Rhapsody", "Queen"],
  ["Hotel California", "Eagles"],
  ["Get Lucky", "Daft Punk"],
  ["Redbone", "Childish Gambino"],
  ["Midnight City", "M83"],
  ["Lose Yourself", "Eminem"],
  ["Smells Like Teen Spirit", "Nirvana"],
  ["Rolling in the Deep", "Adele"]
];

const pause = ms => new Promise(resolve => setTimeout(resolve, ms));

export async function onRequestGet({ request }) {
  const cache = caches.default;
  const cacheKey = new Request(new URL("/api/home", request.url).toString());
  const cached = await cache.match(cacheKey);
  if (cached) return cached;

  const results = [];
  for (let i = 0; i < SEEDS.length; i++) {
    const [title, artist] = SEEDS[i];
    try {
      const data = await musicBrainz("/recording/", {
        query: `recording:"${title}" AND artist:"${artist}"`,
        limit: "1"
      });
      const recording = data.recordings?.[0];
      if (recording) results.push(normalizeRecording(recording, i));
    } catch {
      // Skip a seed that fails rather than failing the whole home screen.
    }
    if (i < SEEDS.length - 1) await pause(1100); // MusicBrainz: about one request per second
  }

  const response = json({ results }, 200, CACHE_LONG);
  if (results.length) await cache.put(cacheKey, response.clone());
  return response;
}
