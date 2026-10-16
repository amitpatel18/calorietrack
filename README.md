# CalorieTrack — Smart Nutrition & Fitness Tracker

Next.js 14 (App Router) · TypeScript · Tailwind CSS · MongoDB (Mongoose) · Zod · Recharts · ZXing

## Features
- **Auth**: email + password sign-up/sign-in/out, bcrypt hashing, signed HTTP-only JWT session cookie, protected pages (middleware) and server-side authorization on every API route.
- **Foods**: search, serving-size calculator (live preview), custom foods, shared seed database.
- **Meal log**: add / edit quantity / delete, per-meal and daily totals, nutrition *snapshots* stored on each entry.
- **Goals**, **weight tracking + charts**, **7-day calorie chart**, **rule-based meal ideas**, **grocery list**.
- **Water**: quick-add (150/250/500/750 ml), custom amount, undo/delete, progress ring, 14-day history, editable goal.
- **Barcode**: camera scan (ZXing, camera requested only after you press *Start camera*), manual entry, Open Food Facts lookup with cache + refresh after 30 days, missing-data warnings, create custom food fallback.
- **AI photo recognition**: server-side vision-provider abstraction (Anthropic by default), schema-validated output, editable review screen, estimates clearly labelled, **nothing is saved until you confirm**.

## Quick start
```bash
npm install
cp .env.example .env.local     # fill in values (see below)
npm run seed                   # loads ~38 shared foods (needs MONGODB_URI)
npm run dev                    # http://localhost:3000
```

## Environment variables (`.env.example`)
| Variable | Required | Notes |
|---|---|---|
| `MONGODB_URI` | yes | MongoDB Atlas connection string (or any MongoDB). |
| `AUTH_SECRET` | yes | ≥32 random chars: `openssl rand -base64 48`. Signs session cookies. |
| `OFF_USER_AGENT` | recommended | Open Food Facts asks for an identifying User-Agent, e.g. `CalorieTrack/1.0 (you@example.com)`. No API key needed. |
| `ANTHROPIC_API_KEY` | for AI photos | Server-side only. Without it `/api/ai/recognize` returns an honest 503 and the UI says so. |
| `AI_PROVIDER` / `AI_MODEL` | optional | Defaults `anthropic` / `claude-sonnet-5-5`. Add another provider by implementing `VisionProvider` in `src/lib/ai.ts`. |

## MongoDB Atlas setup
1. Create a cluster, a database user, and allow your host's IPs (for Vercel: `0.0.0.0/0` or Atlas' Vercel integration).
2. Put the connection string in `MONGODB_URI` (include the db name, e.g. `/calorietrack`).
3. Indexes are created automatically by Mongoose on first connection (unique email, unique weigh-in per day, text index on foods, partial unique index on barcode per owner).
4. Run `npm run seed` once.

## Deploying to Vercel
1. Push to GitHub → *Import Project* in Vercel (framework: Next.js, no config needed).
2. Add the environment variables above (Production + Preview).
3. Deploy. There are no OAuth callback URLs because auth is credentials-based. `/api/ai/recognize` sets `maxDuration = 60`.
4. HTTPS is required for camera access on phones (Vercel provides it).

## Architecture
```
src/lib/nutrition.ts   single calculation engine (per-100 basis, null = unknown, unit conversion rules)
src/lib/dates.ts       timezone-aware day boundaries (logs store YYYY-MM-DD in the user's timezone)
src/lib/api.ts         authed()/handle() route wrappers: session → user, rate limit, Zod/ApiError → safe JSON
src/lib/ai.ts          VisionProvider abstraction, prompt, Zod validation, magic-byte image sniffing, timeout
src/lib/barcode.ts     Open Food Facts → Food normalisation
src/models/index.ts    User, Food, MealLog, NutritionGoal, WeightLog, WaterLog, GroceryItem
src/app/api/**         REST endpoints (see below)
src/app/(app)/**       dashboard, foods, barcode, photo, water, weight, planner, settings
```
All responses are `{ data }` or `{ error: { code, message } }`.

| Area | Endpoints |
|---|---|
| Auth | `POST /api/auth/signup · login · logout`, `GET /api/auth/session` |
| Foods | `GET/POST /api/foods`, `GET/DELETE /api/foods/:id`, `GET /api/foods/barcode/:code` |
| Meals | `GET/POST /api/meals`, `PATCH/DELETE /api/meals/:id`, `GET /api/meals/totals`, `GET /api/meals/range` |
| Goals / Settings | `GET/PUT /api/goals`, `GET/PUT /api/settings` |
| Weight | `GET/POST /api/weight`, `PATCH/DELETE /api/weight/:id` |
| Water | `GET/POST /api/water`, `DELETE /api/water/:id`, `GET /api/water/history` |
| AI | `POST /api/ai/recognize` (multipart `image`) — returns candidates only, never writes the log |
| Planner | `GET /api/recommendations`, `GET/POST /api/grocery`, `PATCH/DELETE /api/grocery/:id` |

### Security notes
- User identity always comes from the verified session cookie; any `userId` in a request body is ignored. All private queries are scoped by `userId`; other users' records return 404.
- Passwords: bcrypt (cost 12). Login errors don't reveal whether an email exists. Rate limits on login, signup, writes, barcode lookups, and AI (10/hour/user).
- Uploaded photos are validated (type, 5 MB, magic bytes), sent to the provider with a 30 s timeout, and never stored. Camera frames never leave the browser.
- Security headers set in `next.config.mjs`. No secrets are exposed to client code; logs never include request bodies.

## Tests
```bash
npm run typecheck && npm run lint && npm test
```
66 tests: nutrition math/units/nulls, date/timezone boundaries, validators, barcode normalisation & missing data, AI validation/uncertainty/timeouts, password+JWT handling, rate limiter, recommendations, middleware route protection, and route-level tests (add/edit/delete meals, snapshots, daily totals, custom AI estimates, water totals/undo, 401s, cross-user access) using an in-memory fake of the models and mocked external services — no paid APIs or network.

## Known limitations
- **Rate limiting is in-memory** (per server instance). On serverless, use a shared store (e.g. Upstash Redis) before relying on it.
- Not verified here: behaviour against a real MongoDB, live Open Food Facts, a real vision model, or real device cameras. Component/E2E/mobile-layout tests are not included (would need Playwright + a test database).
- Barcode and AI nutrition data are approximate; the UI says so. AI items are saved as labelled estimates (not linked to a Food record).
- Seed values are approximate generic references, not an authoritative dataset.
- No email verification / password reset yet.
