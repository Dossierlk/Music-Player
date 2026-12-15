# MUSIC

A music discovery and playback web app with a clean, premium interface.

## Stack

- Frontend: React + Vite
- Metadata: MusicBrainz
- Artwork: Cover Art Archive
- Playback discovery: YouTube Data API
- Playback surface: visible YouTube IFrame Player
- API: Cloudflare Workers
- Database schema: Cloudflare D1 (optional binding for the next persistence step)

## Current MVP features

- Search MusicBrainz recordings by title, artist, or free-text query.
- Show recording title, credited artist, duration, and available release artwork.
- Search YouTube for candidate sources and compare title, artist, duration, and official-channel/title signals.
- Exclude common alternate versions such as covers, karaoke, remixes, live performances, and sped-up/slowed edits.
- Only automatically accept a high-confidence candidate. Lower-confidence candidates require the user to review and select one.
- Play through the official, visible YouTube embedded player.

Matching is heuristic, not proof of rights or authenticity. A “Topic” channel or “Official” title is only a signal. The user should review uncertain matches.

## Local development

Requirements: Node.js 20 or newer and npm.

Terminal 1:

```bash
cd worker
npm install
cp .dev.vars.example .dev.vars
# Add your YouTube Data API key to .dev.vars
npm run dev
```

Terminal 2:

```bash
cd frontend
npm install
cp .env.example .env
npm run dev
```

Open the Vite URL shown in the terminal (normally http://localhost:5173).

The frontend Vite dev server proxies `/api` to the local Worker at `http://127.0.0.1:8787`.

## YouTube API configuration

Create a YouTube Data API v3 key in Google Cloud Console and enable the YouTube Data API v3 for the project. Restrict the key to the YouTube Data API where possible.

For local development, put the key in `worker/.dev.vars`:

```text
YOUTUBE_API_KEY=your_key_here
```

For the deployed Worker, set it as a secret:

```bash
cd worker
npx wrangler secret put YOUTUBE_API_KEY
```

Do not put API keys in frontend code or commit them to GitHub.

## Cloudflare deployment outline

1. Deploy the Worker from the `worker` directory with `npx wrangler deploy`.
2. Set `YOUTUBE_API_KEY` with `npx wrangler secret put YOUTUBE_API_KEY`.
3. Create a Cloudflare Pages project connected to this GitHub repository.
4. Set the Pages root directory to `frontend`, build command to `npm run build`, and output directory to `dist`.
5. Add the Pages environment variable `VITE_API_BASE_URL` with the deployed Worker URL, then redeploy the Pages site.
6. Attach `music.sasmithamedhan.com` to the Pages project when ready.

## Playback and rights

MUSIC does not host, extract, proxy, or re-stream third-party audio. Playback is provided through the official, visible YouTube embedded player. Preserve YouTube branding and required player behavior. Mobile background playback is not guaranteed.

## Database

The initial D1 schema is in `database/schema.sql`. The current MVP uses Cloudflare's Cache API for short-lived edge caching of searches and match results. Persistent D1 source caching and user libraries are future steps.

## Project status

MVP implementation is in progress. Local and production testing is still required before public launch.
