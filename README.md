# Muse — Music Player

A clean, iOS-inspired music player interface. The current phase focuses on the frontend experience; streaming and catalog providers will be connected later.

## Stack

- Frontend: React 18 + Vite
- Icons: lucide-react
- Styling: custom responsive CSS
- Planned hosting: Cloudflare Pages
- Planned API: Cloudflare Workers

## Current UI preview

- Listen Now home screen with a featured listening mix
- Browse, Search, and Library navigation
- Demo track list and album-art placeholders
- Favorite toggles
- Mini player and expanded now-playing screen
- Queue preview
- Light and dark appearance
- Responsive desktop and mobile navigation

The current player controls are interface demonstrations only. They do not stream audio yet.

## Local development

Requirements: Node.js 20+ and npm.

```bash
cd frontend
npm install
npm run dev
```

Open the local Vite URL shown in the terminal.

## Cloudflare Pages

When ready to deploy:

- Connect this GitHub repository to Cloudflare Pages.
- Root directory: `frontend`
- Build command: `npm run build`
- Build output directory: `dist`
- No API environment variable is required for the UI-only preview.

The planned public domain is `music.sasmithamedhan.com`; attach it after the Pages project is created.

## Future provider integration

The frontend will later connect to our own provider/API layer. Keep catalog lookup, source matching, and playback services separate from the UI so the design can evolve without depending on a specific provider.

## Status

UI preview implementation is committed. Run a local production build and visual test before the first Cloudflare Pages deployment.
