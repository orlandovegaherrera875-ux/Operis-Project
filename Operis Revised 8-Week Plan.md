# Operis: Revised 8-Week Plan

Prepared December 1, 2026. Revised from the original improvement archive after checking each claim against the actual repository.

## 1. Goal and success criteria

Ship Operis as a deployed, tested, secure full-stack portfolio project with a real LLM feature, and start applying for remote junior roles while you finish it (do not wait until it is perfect). Job-search target: offers or a strong interview pipeline by mid-2027.

**Done means:**

- [ ] A live URL where a recruiter can log in with demo credentials in under a minute
- [ ] The frontend loads and saves all domain data through the API (`localStorage` only for the token and theme)
- [ ] Automated tests for contract rules, ranking, validation and key API routes, running in CI
- [ ] AI Copilot uses LLM function calling with guardrails and a rule-based fallback
- [ ] README with live link, screenshot, architecture diagram, security notes, limitations and engineering trade-offs

## 2. Current status (December 1, 2026)

| Area | Status |
| --- | --- |
| `schema.prisma` with `passwordHash` and `PostLike` | Done, in the repo |
| `auth.js`, `validation.js`, `contractRules.js` | Done, in `src/` |
| Profile and utility modals as native `<dialog>` | Done |
| Secured `server.js` (JWT, zod, authorization, rate limits, socket auth, restricted CORS) | Written, **not yet swapped in** (repo still has the original) |
| Patched `seed.js` (passwords, relative promo dates) | Written, **not yet swapped in** |
| Packages `bcryptjs`, `jsonwebtoken`, `zod@3`, `helmet`, `express-rate-limit` | **Not installed** |
| `.env`, `.gitignore`, database | **Missing** (`node_modules` is currently untracked, so a commit would include it) |
| Frontend | Fully standalone on `localStorage`; **never calls the backend** |
| Tests and CI | None |

## 3. Corrections to the original plan

- **There is no `/api/auth/demo` endpoint.** It does not exist in any file. Use a 'fill demo credentials' button on the normal login form instead. It adds no new attack surface.
- **Base64 images are not in PostgreSQL.** The schema has no photo columns, and photos exist only in the browser. Image uploads are a future feature, not a bug.
- **PostLike and restricted CORS are already written** in the new `server.js`. The environment variable is `CLIENT_ORIGIN` (the original plan called it `ALLOWED_ORIGIN`). Use one name everywhere.
- **The contract fix touches `validation.js` too**, and it must be role-aware (who may perform each transition), not just a longer state list.
- **Confirmed true:** the three CSS problems, the missing Socket.io script, the mixed modal markup, and the OneDrive risk.
- **Missing from the original:** the frontend migration itself, tests and CI, XSS and CSP, enums and money handling, AI safety, ranking bugs, Git hygiene, deployment details.

## 4. How to read the tasks

Priority: **Must** (blocks the goal), **Should** (clear value), **Could** (nice to have). Effort: **S** under 2 hours, **M** about half a day, **L** 1 to 2 days. Dates assume you start today; shift freely. Week 4 falls over the holidays, so it is lighter on purpose.

## 5. Sprint plan

### Week 1 (Dec 1 to 7): Foundation

Goal: the backend runs locally with real authentication and the repository is clean.

- [ ] **Must, S:** create `.gitignore` containing `.env` and `node_modules`; run `git rm -r --cached node_modules` if it was staged
- [ ] **Must, S:** move the repository out of OneDrive (for example `C:\Projects\Operis-Project`), delete `node_modules` and reinstall
- [ ] **Must, M:** create a Postgres database (Neon free tier or local); create `.env` with `DATABASE_URL`, `JWT_SECRET` (32+ random characters), `CLIENT_ORIGIN=http://localhost:4000`, `SEED_PASSWORD`; add a `.env.example` with blank values
- [ ] **Must, S:** replace `src/server.js` and `prisma/seed.js` with the secured versions; run `npm install bcryptjs jsonwebtoken zod@3 helmet express-rate-limit`
- [ ] **Must, S:** `npx prisma db push`, `npm run db:seed`, `npm run dev`
- [ ] **Must, S:** verify login returns a token, bootstrap works with the token, bootstrap without a token returns 401, a wrong password returns 401
- [ ] **Must, M:** write `public/api.js`: one `fetch` wrapper that attaches the token and sends the user to login on a 401
- [ ] **Must, M:** login and register `<dialog>`, a button that fills the demo credentials, and a logout button
- [ ] **Must, L:** replace `getInitialStore()` with `/api/bootstrap`; map the server's contract and message shapes to what the UI expects; replace all 24 hardcoded `'prov-self'` values with `currentUser.id`

**Acceptance:** log in as the demo user, see the seeded feed coming from the database, refresh and stay logged in, log out.

### Week 2 (Dec 8 to 14): Feature migration

Goal: every feature works through the API and real sockets.

- [ ] **Must, M:** align the contract flow in one place. Proposed: PENDING to ACCEPTED (provider), ACCEPTED to IN\_PROGRESS (provider), IN\_PROGRESS to COMPLETED (client), and CANCELLED from any non-final state by either party. Update `contractRules.js`, the zod enum in `validation.js` and the frontend `CONTRACT_FLOW`, and show only the buttons the current user may press
- [ ] **Must, M:** follow and like through the API (use `likedPostIds` from bootstrap so likes survive a refresh)
- [ ] **Must, M:** create post, service and promotion through the API; add a `unit` field and a real distance input to the service form (the server requires `unit`)
- [ ] **Must, M:** create contracts with `{ serviceId }` only; update status through the API and display server error messages
- [ ] **Must, L:** chat: add `<script src='/socket.io/socket.io.js'></script>` before `app.js`, connect with `io(url, { auth: { token } })`, send `{ receiverId, text }` with an acknowledgement callback, handle `new_message`, delete the fake `setTimeout` reply and the `join_user_room` emit
- [ ] **Must, S:** keep one ranking implementation. Recommendation: keep the client-side one (it powers the weight sliders), compute `hoursAgo` from `createdAt`, and delete the server copy and the `rankScore` fields
- [ ] **Should, S:** CSS fixes: change `var(--text-primary)` to `var(--text-main)` (line about 1062), replace the hardcoded `#000` borders on `.navbar-actions > button` with `var(--border-color)`, merge `.sr-only` and `.visually-hidden`
- [ ] **Should, M:** convert `#service-modal` and `#promo-modal` to `<dialog>` like the other two
- [ ] **Should, S:** loading and error states (a simple toast is enough)

**Acceptance:** two browser windows, two accounts (the seeded accounts share `SEED_PASSWORD`, so log into one as `contact@aethelgard.example.com`), chat in real time; a full contract lifecycle works with the correct roles; no domain data remains in `localStorage`.

### Week 3 (Dec 15 to 21): Hardening and tests

Goal: safe to show to strangers and protected against regressions.

- [ ] **Must, L:** XSS audit of all 11 `innerHTML` sites. Every dynamic value must be escaped. Test by saving `<img src=x onerror=alert(1)>` as a name, bio, post and service description; it must render as plain text
- [ ] **Should, M:** re-enable helmet's default Content-Security-Policy (there are no inline scripts or inline handlers today) and fix any console violations
- [ ] **Must, M:** unit tests with Node's built-in runner (`node --test`): every contract transition and role, `computeRankScore`, validation schemas
- [ ] **Should, L:** API tests with `supertest`: auth, 401 without token, 403 when editing someone else's profile, one like per user, contract flow
- [ ] **Must, S:** GitHub Actions workflow: `npm ci`, `npx prisma generate`, `npm test`
- [ ] **Should, M:** Prisma `enum`s for `scope` and contract status; store money as integer cents (or `Decimal`) instead of `Float`; switch from `db push` to `prisma migrate` and commit the migrations
- [ ] **Should, S:** ranking fixes: use `??` instead of `||` for distance, replace the linear recency drop (flat after about 14 hours) with exponential decay
- [ ] **Could, S:** validate environment variables at startup

**Acceptance:** CI is green; hostile input renders as text; no CSP violations in the console.

### Week 4 (Dec 22 to 28): Deploy and package v1

Goal: a live URL, then start applying. Lighter week because of the holidays.

- [ ] **Must, M:** production database on Neon (use the direct, non-pooled connection string for migrations) and a web service on Render or Railway
- [ ] **Must, S:** production environment variables: a **new** `JWT_SECRET`, `CLIENT_ORIGIN` set to the live URL, `DATABASE_URL`, `SEED_PASSWORD`
- [ ] **Must, S:** build and start: install, `npx prisma generate`, `npx prisma migrate deploy`, then `npm start`; run the seed once
- [ ] **Must, M:** verify on the live URL: login, feed, contract transitions, real-time chat between two browsers
- [ ] **Must, M:** README v1: live link at the top, what it does, screenshot, stack, local setup, `.env.example` reference, known limitations
- [ ] **Should, S:** note in the README that the free tier may sleep and take a moment to wake
- [ ] **Must, S:** add the project to your CV, LinkedIn and GitHub pinned repositories, and **start applying**

**Acceptance:** a friend who has never seen Operis can open the link, log in and send a message.

### Weeks 5 and 6 (Dec 29 to Jan 11): AI Copilot with real function calling

Goal: replace keyword matching with an LLM that calls your tools safely. This is the feature that shows your AI skills, so build it carefully rather than quickly.

- [ ] **Must, M:** define three tool schemas: `searchCatalog(query, scope?)`, `getActivePromos()`, `draftMessage(providerId)`
- [ ] **Must, M:** integrate the Gemini SDK (`@google/genai`) on the server only, with `GEMINI_API_KEY` in `.env` and never in the frontend; read the current SDK documentation and free-tier limits first
- [ ] **Must, M:** agent loop with a maximum of 3 tool rounds, a timeout, zod validation of every tool argument, and read-only tools (`draftMessage` drafts but never sends)
- [ ] **Must, S:** improve `searchCatalog` to split the query into keywords instead of matching the whole prompt as one substring
- [ ] **Must, M:** treat tool results as untrusted data (service descriptions are written by users, so they can contain prompt injection) and say so in the system prompt
- [ ] **Must, S:** fall back to the rule-based router when the LLM is unavailable or over quota
- [ ] **Should, S:** keep the 20 requests per minute limit and add a daily per-user cap
- [ ] **Should, M:** tests with a mocked LLM client, plus a list of about 10 evaluation prompts with the tool each should trigger
- [ ] **Must, M:** frontend calls `/api/ai/copilot`; delete the local copy of the AI tools; show loading and error states

**Acceptance:** 'any promos for databases?' triggers `getActivePromos`; an injection attempt hidden in a service description does not change behavior; the feature still answers (more simply) with the LLM turned off.

### Week 7 (Jan 12 to 18): Polish and recruiter packaging

- [ ] **Should, M:** pagination or limits for bootstrap lists and message history
- [ ] **Should, M:** expired-token handling, socket reconnect, empty states
- [ ] **Should, M:** accessibility and mobile pass (keyboard use, focus, Lighthouse)
- [ ] **Must, M:** screenshots or a short demo GIF
- [ ] **Must, M:** README v2: Mermaid architecture diagram, security section, **Engineering Decisions and Trade-Offs**, known limitations, roadmap
- [ ] **Must, M:** interview notes: one paragraph per major decision (why JWT, why Prisma, how ranking works, how contract roles are enforced, how the AI guardrails work)

### Week 8 (Jan 19 to 25): Buffer

Catch up on anything that slipped. If you are on schedule, pick one stretch goal: Cloudinary image uploads (signed uploads, store only the HTTPS URL), a first Operis feature request from a friend, or the start of your second project.

## 6. Decisions to settle early

| Decision | Recommendation |
| --- | --- |
| Contract states | Add ACCEPTED as proposed in Week 2; enforce roles on the server |
| Where ranking lives | Client-side, because of the sliders; delete the server copy |
| Profile and post photos | Defer; keep initials avatars; revisit in Week 8 |
| Demo access | Credentials button on the normal login; no special endpoint |
| Origin variable name | `CLIENT_ORIGIN` everywhere |
| Money storage | Integer cents (or `Decimal`) |
| Token storage | `localStorage` for now; document the XSS trade-off; httpOnly cookie is the production alternative |

## 7. Risks

| Risk | Mitigation |
| --- | --- |
| Frontend migration takes longer than planned | Migrate one feature at a time and commit after each; protect Weeks 1 and 2 |
| Prisma file-lock errors on Windows | Move out of OneDrive first |
| Free hosting cold starts | Mention in the README; optional uptime ping |
| LLM quota or API failure | Rule-based fallback and a daily cap |
| Holiday week slows progress | Week 4 is light; Week 8 is buffer |
| Perfectionism delays applications | Apply from Week 4, improve in parallel |

## 8. Job search in parallel

- Start applying in Week 4 with the live link and README. Send a few tailored applications per week rather than many generic ones.
- Remote junior roles are very competitive. A deployed, tested, well-explained project beats a certificate; plan a second project of a different kind (small, tested, with CI) after Week 8.
- Be ready to explain every line. If you used AI tools to help, say so, and show that you directed and verified the result.

## 9. Parking lot (not in the 8 weeks)

pgvector semantic search, email verification, password reset, payments, notifications, image uploads (unless stretch time allows), internationalization.
