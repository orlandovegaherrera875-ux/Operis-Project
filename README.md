# Operis

Operis is a full-stack local and global service marketplace built with **Node.js (ESM)**, **Express**, **PostgreSQL**, **Prisma**, **Socket.IO**, **Zod**, and **Vanilla JavaScript**.

Providers, specialists, and companies can publish services and promotions, share community posts, follow profiles, manage role-enforced service contracts, exchange real-time messages, and query a domain-focused AI Copilot.

---

## Project Status

**Version:** `1.3.0-beta` · **API:** 14 REST endpoints + Socket.IO · **Tests:** 16 unit tests across 4 suites

Operis is an active portfolio project with a working local backend, PostgreSQL/Prisma persistence, browser SPA, real-time WebSocket chat, role-enforced contract state machine, unit tests, and GitHub Actions CI.

It is **not yet deployed to production** and does **not yet integrate** a live external LLM, cloud image storage, payment provider, email service, or push notification provider.

---

## Key Features

### Authentication & Access Control
- Register as an **Independent Provider**, **Specialist**, or **Company**, sign in with email/password (`bcryptjs` 12 rounds + timing-equalized login), or launch a 1-click demo session (toggleable via `ENABLE_DEMO_LOGIN`).
- `HS256`-pinned JWT authentication protecting REST endpoints (`Authorization: Bearer`) and Socket.IO handshakes.
- Bounded in-memory rate limiting across authentication, general API, AI Copilot, and WebSocket `send_message` traffic.

### Profiles, Services, Promotions & Community Posts
- **Profiles**: Create and update name, role, account type, headquarters, and bio; auto-generate and refresh avatar initials; follow/unfollow providers with live follower counts.
- **Services**: Publish `LOCAL` or `REMOTE` services with category, location, optional distance (preserving `0 km` locally and normalizing `REMOTE` distance to `null`), rate, billing unit, and description.
- **Promotions**: Publish time-limited discount codes with strict expiration validation (accepting today's date-only strings through end-of-day UTC, rejecting past dates, invalid calendar dates, and expirations >5 years out).
- **Community Posts**: Publish updates requiring at least one of text, an inline base64 photo (`jpeg`/`png`/`gif`/`webp`, up to 1 MB), or an `http://`/`https://` external link (all other URL schemes are blocked). Recommendations use a composite-key `PostLike` table with transactionally derived counts so likes never drift.

### Weighted Discovery & Ranking
- Unified marketplace feed combining services, promotions, and community posts with filters (`All`, `Promotions`, `Local`, `Remote`, `Following`) and client-side search.
- Dynamic `0–100` relevance scoring driven by interactive **Proximity**, **Follow Affinity**, and **Exponential Recency** weight sliders, backed by bounded `/api/bootstrap` queries.

### Role-Enforced Contract Lifecycle
- Server-validated finite state machine: `PENDING` → `IN_PROGRESS` (provider only), `IN_PROGRESS` → `COMPLETED` (client only), and `PENDING`/`IN_PROGRESS` → `CANCELLED` (either party).
- Rejects non-parties with `403`, invalid/terminal transitions with `409`, and guards against concurrent updates using conditional database writes (`TOCTOU` protection).

### Real-Time Messaging
- JWT-authenticated Socket.IO connections isolated in private `user:<id>` rooms, persisting messages in PostgreSQL and emitting real-time `new_message` events with delivery acknowledgements.
- Trimmed Zod payload validation, per-user message rate limiting (30 messages/min), and bounded recent history loaded during workspace bootstrap.

### AI Copilot Foundation
- Slide-over assistant backed by server-side domain tools (`searchCatalog`, `getActivePromos`, `draftMessage`) behind auth and dedicated rate limiting.
- Uses natural-language keyword extraction and intent routing for deterministic local responses without mutating domain state.

> The Copilot is not yet connected to an external LLM provider; it currently runs a deterministic local intent router over Prisma tools.

### User Interface
- Semantic HTML5, native `<dialog>` modals, responsive three-column layout, and Postman-inspired light/dark themes in Vanilla JavaScript and CSS.
- Dedicated Feed, Promotions, Explore, Contracts, Messages, and Profile views with toast notifications, inline validation feedback, and empty states.

---

## Architecture

```mermaid
flowchart LR
    Browser["Vanilla JS SPA (HTML, CSS, JS)"]
    REST["Express REST API"]
    Socket["Socket.IO Server"]
    Auth["JWT & bcrypt"]
    Validation["Zod 4 Validation"]
    Rules["Contract State Rules"]
    Ranking["Discovery Ranking"]
    Copilot["AI Tool Router"]
    Prisma["Prisma ORM"]
    Database[("PostgreSQL")]

    Browser -->|"Bearer JWT"| REST
    Browser <-->|"JWT-authenticated WebSocket"| Socket
    REST --> Auth
    REST --> Validation
    REST --> Rules
    REST --> Ranking
    REST --> Copilot
    REST --> Prisma
    Socket --> Auth
    Socket --> Validation
    Socket --> Prisma
    Copilot --> Prisma
    Prisma --> Database
```

Express REST endpoints and Socket.IO share a single Node.js HTTP server (`src/server.js`), with Prisma managing all PostgreSQL models (`Provider`, `Service`, `Promotion`, `Post`, `PostLike`, `Follow`, `Contract`, and `Message`).

---

## Tech Stack

| Area | Technology |
| --- | --- |
| Runtime | Node.js (ESM) |
| API & Real-Time | Express 4, Socket.IO 4 |
| Database & ORM | PostgreSQL, Prisma 6 |
| Auth & Security | `bcryptjs`, `jsonwebtoken` (`HS256`), Helmet, CORS |
| Validation | Zod 4 |
| Frontend | Semantic HTML5, Modern CSS (Light/Dark themes), Vanilla JS |
| Testing & CI | Built-in `node:test`, GitHub Actions |

---

## Repository Structure

```text
.
├── .github/workflows/ci.yml
├── Next Tasks/
│   └── Operis_Beta.md
├── prisma/
│   ├── schema.prisma
│   └── seed.js
├── public/
│   ├── index.html
│   ├── styles.css
│   └── app.js
├── src/
│   ├── aiAgent.js
│   ├── auth.js
│   ├── contractRules.js
│   ├── ranking.js
│   ├── server.js
│   └── validation.js
├── tests/
│   └── core.test.js
├── .env.example
└── package.json
```

---

## Local Setup

### Prerequisites
- Node.js 22 (or compatible LTS release) and npm
- PostgreSQL (local instance or hosted provider such as Neon)

### 1. Install dependencies

```bash
npm install
```

### 2. Configure environment variables

Copy `.env.example` to `.env`:

```bash
cp .env.example .env
```

Update `.env`:

```dotenv
DATABASE_URL="postgresql://user:password@localhost:5432/operis?schema=public"
JWT_SECRET="replace-with-a-random-string-at-least-32-characters-long"
CLIENT_ORIGIN="http://localhost:4000"
PORT=4000
SEED_PASSWORD="OperisDemo2026!"
ENABLE_DEMO_LOGIN="true"
```

- `JWT_SECRET` is **required at startup in both development and production** and must be at least 32 characters (use a unique random value in production).
- Optional: `TRUST_PROXY` configures Express proxy trust for reverse proxies such as Render or Railway (defaults to `1` hop when `NODE_ENV=production` and `false` locally).

### 3. Generate Prisma client, push schema, and seed demo data

```bash
npm run db:generate
npm run db:push
npm run db:seed
```

`db:push` is intended for local development; committed Prisma migrations (`prisma migrate deploy`) should be used for production deployments.

### 4. Start the development server

```bash
npm run dev
```

Open `http://localhost:4000` in your browser.

---

## Two-User Chat & Contract Walkthrough

After seeding (all demo accounts share `SEED_PASSWORD`, default `OperisDemo2026!`):

1. Open one browser window and click the **1-Click Demo** login (`orlando@operis.dev`).
2. Open a private/incognito window and sign in as `contact@aethelgard.example.com`.
3. Send messages in real time between the two accounts.
4. Request a service contract from the client account (`PENDING`).
5. Move the contract to `IN_PROGRESS` as the provider, then mark it `COMPLETED` as the client.

---

## REST API & WebSocket Summary

| Method | Endpoint | Auth | Purpose |
| --- | --- | --- | --- |
| `GET` | `/api/health` | Public | Health check (excluded from API rate limit) |
| `POST` | `/api/auth/register` | Public | Register a provider account |
| `POST` | `/api/auth/login` | Public | Sign in and receive a JWT |
| `POST` | `/api/auth/demo` | Public | Sign in as the seeded demo account |
| `GET` | `/api/bootstrap` | Bearer JWT | Load bounded authenticated workspace data |
| `PATCH` | `/api/providers/me` | Bearer JWT | Update current provider profile and initials |
| `POST` | `/api/services` | Bearer JWT | Publish a service |
| `POST` | `/api/promotions` | Bearer JWT | Publish a promotion |
| `POST` | `/api/posts` | Bearer JWT | Publish a community post |
| `POST` | `/api/posts/:id/like` | Bearer JWT | Toggle post recommendation atomically |
| `POST` | `/api/providers/:targetId/follow` | Bearer JWT | Toggle provider follow state |
| `POST` | `/api/contracts` | Bearer JWT | Create a `PENDING` service contract |
| `PATCH` | `/api/contracts/:id/status` | Bearer JWT | Advance or cancel a contract with role & concurrency guards |
| `POST` | `/api/ai/copilot` | Bearer JWT | Query the AI Copilot tool router |

Socket.IO authenticates connections via `handshake.auth.token` and handles direct messaging through the `send_message` / `new_message` events.

---

## Tests & Continuous Integration

Run the unit test suite (**16 tests across 4 suites**):

```bash
npm test
```

Current test coverage includes:
- Role-aware contract transitions (`403`/`409` guards, terminal states, and allowed next statuses)
- Discovery ranking proximity (`0 km` preservation), follow affinity, and exponential recency decay
- Zod 4 validation: email normalization, whitespace and >72-byte bcrypt password guards, empty profile/post rejections, date-only/bounded promotion expirations, unsafe URL blocking, ID trimming, and distance normalization
- AI Copilot keyword extraction and tool routing (`searchCatalog`, `getActivePromos`, `draftMessage`)

GitHub Actions (`.github/workflows/ci.yml`) runs on pushes to `main` and pull requests using Ubuntu + Node.js 22 (`npm ci`, `prisma validate`, `prisma generate`, and `npm test`).

---

## Security & Engineering Notes

- **Auth & Password Hygiene**: `bcryptjs` (cost 12) with a 72-byte UTF-8 ceiling, timing-equalized login (`DUMMY_HASH`), fail-fast `JWT_SECRET` check, and `HS256`-pinned verification.
- **Input & Output Safety**: Strict Zod 4 schemas strip unknown fields and reject non-HTTP(S) URLs; dynamic user content is rendered as escaped text via `escapeHTML()` and `textContent`; Helmet enforces CSP (`scriptSrc: 'self'`, `objectSrc: 'none'`, `frameAncestors: 'none'`) and security headers.
- **Abuse & Concurrency Controls**: Exact `CLIENT_ORIGIN` CORS/Socket.IO allowlist, bounded in-memory rate limiters (including WebSocket messages), centralized JSON error handling (`400`/`403`/`404`/`413`/`500`), conditional contract status updates, transactional `PostLike` counts, and graceful `SIGINT`/`SIGTERM` shutdown.
- **Known Beta Trade-offs**: JWTs are currently stored in `localStorage` for simplicity (migrating to `httpOnly` secure cookies + CSRF protection is planned); post photos are inline base64 data URLs and profile photo previews stay client-side until cloud uploads are integrated.

---

## Current Limitations

The following features are intentionally documented as not yet implemented:
- Production deployment and committed Prisma migration history
- Live external LLM function-calling integration for the AI Copilot
- Cloud image uploads (Cloudinary / S3) for profile and post photos
- Editing and deleting services, promotions, and posts
- Server-side search, pagination, and async loading indicators
- `httpOnly` secure cookie sessions, password reset, and email verification
- Provider ratings/reviews, notifications, and payments/webhooks
- API integration, Socket.IO, and Playwright end-to-end test suites

---

## Roadmap

1. Deploy managed PostgreSQL and the Operis web service over HTTPS
2. Commit Prisma migrations and switch deployment from `db:push` to `prisma migrate deploy`
3. Add `httpOnly` secure cookie sessions (or finalize beta auth trade-offs)
4. Add edit/delete CRUD flows for services, promotions, and posts
5. Add server-side search, pagination, and loading indicators
6. Add API integration, Socket.IO, and Playwright end-to-end tests
7. Wire the AI Copilot to a live LLM function-calling loop with deterministic fallback
8. Integrate signed cloud image uploads
9. Polish mobile responsiveness and keyboard/screen-reader accessibility
10. Add live demo URL and UI screenshots/GIF to this README

See the complete beta plan in [Next Tasks/Operis_Beta.md](Next%20Tasks/Operis_Beta.md).

---

## License

This project is licensed under the MIT License. See [LICENSE](LICENSE).
