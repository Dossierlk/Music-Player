# MUSIC

A music discovery and playback web app with a clean, premium interface.

## Product direction

- Metadata and discovery: MusicBrainz
- Release artwork: Cover Art Archive
- Canonical identity: MusicBrainz Recording ID (MBID) and ISRC
- Playback: visible YouTube IFrame Player API integration
- Backend: Cloudflare Workers
- Database: Cloudflare D1
- Frontend: React + Vite

## Playback and rights

MUSIC does not host, extract, proxy, or re-stream third-party audio. Playback is provided through the official, visible YouTube embedded player. The interface must preserve YouTube branding and required player behavior. Mobile background playback is not guaranteed.

Only confidently matched provider results should be offered for playback. Covers, remixes, live versions, and alternate edits should not be silently substituted for studio recordings.

## Initial architecture

```text
frontend/   React application
worker/     Cloudflare Worker API
database/   D1 schema and migrations
```

## Development status

The repository is initialized. The first milestone is a working search experience backed by MusicBrainz, followed by provider matching, cached source IDs, and the visible YouTube player.

## Required configuration

YouTube Data API credentials will be configured as a Cloudflare Worker secret. Never commit API keys or other credentials.
