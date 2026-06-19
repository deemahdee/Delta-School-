# Little Learners — Adaptive Learning Platform for Young Children

A hosted, web-based, mastery-based AI tutor for two (or more) young children
(ages ~3 and ~5), inspired by Alpha School's adaptive model. It personalises
difficulty per child per skill, advances only on demonstrated mastery, and uses
the **live Anthropic API** (Claude Opus 4.8) for patient, Socratic, scaffolded
hints — kept server-side and cost-aware.

---

## ✨ What it does

- **Multi-child profiles** — each stores name, age, per-skill skill level,
  progress history, and mastery status. Add/edit/remove from the home screen.
- **Adaptive mastery engine** — tracks a rolling window of attempts per
  `(child, skill)`. Advances on **≥80% over the last 5 attempts (min 4)**,
  re-teaches / drops a level when a child struggles (<50%), and steps back to a
  prerequisite when stuck at the floor. Gating is on **mastery, not time**.
  Each skill has a prerequisite chain.
- **Curriculum as data** — JSON files in [`/curriculum`](./curriculum). Ships
  two full skill ladders (**Math** and **Reading/Literacy**) aligned loosely to
  **Common Core K** and **NAEYC** guidance. Add a subject by dropping in a JSON
  file and registering it in [`lib/curriculum.ts`](./lib/curriculum.ts).
- **Pre-reader friendly UI** — huge tap targets, heavy visuals/emoji, one task
  per screen, **audio narration of every prompt** (browser Text-to-Speech,
  free), tap-to-answer, positive reinforcement, short ~6-question sessions.
  Touch-first and responsive — built for a tablet.
- **Live AI tutor** — Claude Opus 4.8 generates leveled hints/encouragement,
  streamed, with the child's context (age, skill, recent accuracy) in the
  prompt. The API key stays **server-side**; the browser never sees it. If the
  API errors or no key is set, a static hint is used so a session never breaks.
- **Parent dashboard** — per child: mastered skills, current focus, suggested
  next step, accuracy, level, and time on task.

## 🧱 Stack

| Layer | Choice |
|---|---|
| Framework | Next.js (App Router) — React frontend + API routes |
| Hosting | Vercel |
| Database | Postgres (Supabase / Neon) via Prisma |
| AI | Claude **Opus 4.8** (`claude-opus-4-8`) via `@anthropic-ai/sdk`, streamed |
| TTS | Browser Web Speech API (`speechSynthesis`) — free, on-device |
| Styling | Tailwind CSS |

All Claude calls go through `/app/api/tutor` (server). Static content
(curriculum, generated questions, canned praise) never hits the API — live
calls are reserved for dynamic hints/explanations to keep cost low.

## 🚀 Local setup

1. **Install**
   ```bash
   npm install
   ```
2. **Create a Postgres database** (Supabase or Neon free tier) and copy the
   connection string.
3. **Configure env** — copy `.env.example` to `.env` and fill in:
   ```bash
   cp .env.example .env
   ```
   - `ANTHROPIC_API_KEY` — from <https://console.anthropic.com> → API Keys.
     **Server-side only — never prefix with `NEXT_PUBLIC_`.**
   - `DATABASE_URL` — your Postgres connection string.
4. **Create tables & seed two starter profiles**
   ```bash
   npx prisma db push
   npm run db:seed
   ```
5. **Run**
   ```bash
   npm run dev
   ```
   Open <http://localhost:3000>. (On a tablet, open the same URL on your LAN.)

## ☁️ Deploy to Vercel (hosted)

1. Push this repo to GitHub.
2. In Vercel, **Import** the repo.
3. Add two **Environment Variables**: `ANTHROPIC_API_KEY` and `DATABASE_URL`.
4. Deploy. The build runs `prisma generate` automatically.
5. Apply the schema to your hosted DB once (locally, with the production
   `DATABASE_URL`): `npx prisma db push` and optionally `npm run db:seed`.

> Use a **pooled** connection string for serverless (Supabase "Transaction"
> pooler / Neon pooled endpoint) to avoid exhausting DB connections.

## 🗂️ Project map

```
app/
  page.tsx                      # home: pick / add / edit children
  learn/[profileId]/page.tsx    # subject picker
  learn/[profileId]/[subject]/  # the learning session (TTS, tap answers, hints)
  parent/page.tsx               # parent dashboard
  api/
    profiles/                   # CRUD child profiles
    session/                    # next focus skill + generated question
    attempt/                    # record answer → run mastery engine
    tutor/                      # streamed Claude hint (server-side key)
    dashboard/[profileId]/      # parent progress data
lib/
  curriculum.ts                 # load JSON subjects, prerequisites, helpers
  activities.ts                 # turn skill+difficulty → a tappable question
  engine.ts                     # mastery policy: advance / re-teach / step back
  anthropic.ts                  # server-side Claude tutor (streamed)
  db.ts                         # Prisma client
curriculum/
  math.json  reading.json       # the skill ladders (extensible)
prisma/
  schema.prisma  seed.ts        # Profile / SkillState / Attempt
```

## 🧠 How the adaptive engine works

For each `(child, skill)` we keep `status`, an in-skill `difficulty` (1–3), and
a rolling window of the last 5 results (see
[`lib/engine.ts`](./lib/engine.ts)):

- **≥80% over ≥4 of the last 5** → raise difficulty; at top difficulty → **mastered** (unlocks dependent skills).
- **<50%** → drop a difficulty level and trigger a fresh re-teach.
- **<50% at the easiest level** → re-open the prerequisite skill to rebuild the foundation.

Tune the thresholds via the constants at the top of `lib/engine.ts`.

## ➕ Extending the curriculum

1. Add a skill object (or a new `subject.json`) under `/curriculum` with an
   `activityType`, `prerequisites`, and per-difficulty `levels`.
2. If it's a **new activity type**, add a generator in
   [`lib/activities.ts`](./lib/activities.ts) keyed by that `activityType`.
3. Register a new subject file in `SUBJECTS` in `lib/curriculum.ts`.

Subjects beyond Math and Reading (science, tech/engineering, history/social
studies, social-emotional, fine-motor) fit the same schema — drop in JSON and,
where needed, an activity generator.

## 💸 Cost notes

- Questions, curriculum, and praise are static/generated → **zero** API cost.
- Live Claude calls happen only for **hints / explanations** (short,
  `max_tokens: 160`, streamed). TTS is free (browser).
- The tutor degrades gracefully to a static hint on any API error or when no
  key is configured.
