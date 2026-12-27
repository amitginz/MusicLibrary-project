# MusicTube

[![Live Demo](https://img.shields.io/badge/Live%20Demo-Visit%20App-6d28d9?style=for-the-badge&logo=vercel)](https://client-nu-ashen.vercel.app)
[![ci](https://github.com/amitginz/MusicLibrary-project/actions/workflows/ci.yml/badge.svg)](https://github.com/amitginz/MusicLibrary-project/actions/workflows/ci.yml)

A full-stack music management and streaming platform. Search songs via YouTube, manage personal playlists, and upload local MP3 files — all from one interface.

## Engineering highlights

- **YouTube quota-aware search cache.** Every YouTube search costs 100 units of a 10,000-unit daily quota, so an uncached app is limited to ~100 searches a day. Results are kept in an LRU cache with a TTL ([`ttlCache.ts`](server/src/lib/ttlCache.ts)): queries are normalized (`"  Bohemian RHAPSODY"` = `"bohemian rhapsody"`), concurrent identical searches share one upstream call, failures are never cached, and responses carry `X-Cache: HIT|MISS`.
- **Tested API.** Integration tests run every endpoint against a real in-memory MongoDB (Vitest + Supertest + mongodb-memory-server): auth, per-user isolation of playlists, validation, uploads and the search cache with a mocked YouTube API.
- **Browser tests.** Playwright drives the real app in Chromium: register, sign in, log out, a wrong password, a duplicate username, protected routes, creating and deleting playlists, and adding a search result to a playlist (the YouTube API is mocked in the browser).
- **CI on every push.** GitHub Actions typechecks and tests the server, lints and builds the client, runs the Playwright suite, and boots the full Docker stack for an end-to-end smoke test through nginx.
- **One-command local stack.** `docker compose up` runs MongoDB, the API and the client behind nginx.
- **Hardening.** Upload filenames are sanitized as a second layer of defense: multer already strips directory paths, and [`safeFilename`](server/src/controllers/upload.controller.ts) also keeps only safe characters, so a crafted name like `../../server.js` stays inside the uploads folder even if that multer setting changes. Malformed ids return `400` instead of `500`, YouTube quota or key errors surface as `502` instead of silently returning no results, and rate limiting sees real client IPs behind a proxy.

## Architecture

```mermaid
flowchart LR
  UI["React + TypeScript<br/>(Vite, Zustand, React Query)"] -->|"/api/v1 (JWT)"| API["Express + TypeScript"]
  API --> DB[("MongoDB")]
  API --> Cache["LRU + TTL cache"] -->|miss| YT["YouTube Data API v3"]
  API --> Files["Cloudinary<br/>(local disk fallback)"]
```

## Screenshots

| Home | Login |
|------|-------|
| ![Home](docs/screenshots/home.png) | ![Login](docs/screenshots/login.png) |

| Search | Playlists |
|--------|-----------|
| ![Search](docs/screenshots/search.png) | ![Playlists](docs/screenshots/playlists.png) |

## Features

- **Authentication** — JWT-based register/login with password hashing (bcryptjs)
- **YouTube Search** — Real-time song search via YouTube Data API v3
- **Playlist Management** — Create, rename, and delete personal playlists per user
- **MP3 Upload** — Upload local audio files; stored via Cloudinary
- **Media Player** — Unified player supporting YouTube IFrame and HTML5 Audio, with autoplay and clean teardown on close
- **Responsive UI** — Mobile-friendly design built with Tailwind CSS

## Tech Stack

### Frontend
| Tool | Purpose |
|---|---|
| React 19 + TypeScript | UI framework |
| Vite | Build tool & dev server |
| Tailwind CSS | Styling |
| Zustand | Global state management |
| TanStack React Query | Server state & caching |
| React Router v6 | Client-side routing |
| Axios | HTTP client |

### Backend
| Tool | Purpose |
|---|---|
| Node.js + Express | REST API server |
| TypeScript | Type safety |
| MongoDB + Mongoose | Database |
| JWT | Authentication |
| Multer + Cloudinary | File uploads |
| Zod | Request validation |
| Helmet + Rate Limiting | Security |

## Project Structure

```
MusicLibrary-project/
├── e2e/             # Playwright browser tests
├── client/          # React + Vite frontend
│   └── src/
│       ├── pages/       # HomePage, LoginPage, RegisterPage, SearchPage, PlaylistsPage
│       ├── components/  # Navbar, MediaPlayer, SearchCard, SongRow, ...
│       ├── api/         # Axios API calls
│       ├── store/       # Zustand stores
│       └── types/       # Shared TypeScript types
└── server/          # Express backend
    └── src/
        ├── controllers/
        ├── routes/
        ├── models/
        ├── middleware/
        ├── services/
        ├── lib/         # TTL cache, HttpError
        └── config/
    └── tests/       # Vitest + Supertest integration and unit tests
```

## API Reference

All endpoints are prefixed with `/api/v1`. Protected routes require a `Bearer` JWT token in the `Authorization` header.

### Auth — `/api/v1/auth`
| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| POST | `/register` | No | Create a new account |
| POST | `/login` | No | Sign in, returns JWT |
| GET | `/me` | Yes | Get current user info |

### Search — `/api/v1/search`
| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| GET | `/?q=<query>` | Yes | Search YouTube for songs (cached; `X-Cache` header) |

### Playlists — `/api/v1/playlists`
| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| GET | `/` | Yes | Get all playlists for the user |
| POST | `/` | Yes | Create a new playlist |
| DELETE | `/:playlistId` | Yes | Delete a playlist |
| POST | `/:playlistId/songs` | Yes | Add a song to a playlist |
| PATCH | `/:playlistId/songs/:songId` | Yes | Update song rating |
| DELETE | `/:playlistId/songs/:songId` | Yes | Remove a song from a playlist |

### Upload — `/api/v1/upload`
| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| POST | `/mp3` | Yes | Upload an MP3 file (max 50MB) |

## Getting Started

### Prerequisites

- Node.js 22+
- A MongoDB instance (local or Atlas), or Docker
- A YouTube Data API v3 key
- Cloudinary account (optional: without it, MP3s are stored on local disk)

### Run with Docker

```bash
echo "JWT_SECRET=$(openssl rand -hex 32)" > .env
echo "YOUTUBE_API_KEY=your-youtube-api-key" >> .env
docker compose up --build        # http://localhost:8080
```

### Run for development

```bash
git clone https://github.com/amitginz/MusicLibrary-project.git
cd MusicLibrary-project
npm install
cp server/.env.example server/.env   # then fill in MONGODB_URI, JWT_SECRET, YOUTUBE_API_KEY
npm run dev                          # client on :5173, API on :5000
```

### Test

```bash
npm test                             # server tests (downloads a MongoDB binary on first run)
npm run lint -w client

npx -w e2e playwright install chromium   # once
npm run test:e2e                         # browser tests; starts the API and the client for you
```

Set `TEST_MONGODB_URI` to run the server tests, or `E2E_MONGODB_URI` to run the browser tests, against an existing MongoDB instead.

## Deployment

- **Client** — Vercel (configured via `vercel.json`)
- **Server** — Render (or any Node.js host)

Make sure to set environment variables in your hosting provider's dashboard.

## License

MIT
