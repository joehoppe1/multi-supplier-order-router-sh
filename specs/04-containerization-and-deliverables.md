# Plan 04 — Containerization & Deliverables

> Part 4 of 4 implementation plans for the Multi-Supplier Order Router.
> Stack: Node + TypeScript + Express. Depends on Plans 01–03.

## Goal

Package the service so the hiring company can run it with one command, and produce the three
required submission artifacts. The spec's deliverables are explicit:

1. Code, **containerized** so they can run it.
2. `README.md` explaining how to build and test the service.
3. `AI_PROMPTS.md` containing significant prompts, in the order used.

## Scope (in spec)

- Dockerfile (+ optional `.dockerignore`, `docker-compose.yml` for convenience).
- README with build/run/test instructions.
- AI_PROMPTS.md prompt log.
- A test harness that exercises the three provided sample orders.

No CI pipeline, no cloud deploy, no Makefile beyond convenience — not in spec, ask before adding.

## Dockerfile

- Base `node:24-slim`.
- Copy `package.json` / lockfile, `npm ci`, copy source + `data/`, then `npm run build` (tsc) to
  compile `src/` → `dist/`.
- `EXPOSE 3000` (or documented `PORT`).
- `CMD ["node", "dist/server.js"]`.
- `.dockerignore` excludes `node_modules`, tests output, specs, git.

Ensure the CSV data files ship inside the image (copied into `data/`) so the container is
self-contained.

## README.md

- One-paragraph overview of what the service does.
- Build: `docker build -t order-router .`
- Run: `docker run -p 3000:3000 order-router`
- Test: how to run unit/integration tests, and a `curl` example hitting `POST /api/route` with a
  sample order.
- **Decisions & open questions section** — the most important part for a reviewer. State the
  consistent convention used throughout: *implement a defensible interim behavior, surface it loudly
  (comment / log / error), and document a dated 5-hour fallback.* Then list each open item:
  - Mail-order scope — interim reading chosen, flagged open.
  - Partial fulfillment — all-or-nothing; error message asks for correct behavior; 5h → route-what's-possible.
  - **Unrated suppliers — scored as `5` and routed normally (`feasible:true`), with a warning logged
    (pending discussion).** Call this out prominently so it is not mistaken for a bug. State the
    concern explicitly: how unrated suppliers are handled **may unfairly favor or disfavor new
    suppliers**, and the policy should be decided with stakeholders.
  - Priority strictness — strict; open question on quality being forced down.
  - Quantity — pass-through, capacity not modeled, warning logged.
  - Category matching — normalized; exact rules to be clarified.
  - Rating-similarity threshold — env-configurable.
  - Final tiebreaker — input/file order; to be revisited.
  - Error strings — spec verbatim where shown.
- Env vars table (`PORT`, `RATING_SIMILARITY_THRESHOLD`, etc.) with defaults.

## AI_PROMPTS.md

- Maintained **as you build**, not reconstructed afterward — reviewers can tell.
- Significant prompts in chronological order, lightly annotated with what each produced.

## Test harness

- A script (npm script, e.g. `npm run sample`) that POSTs all three `sample_orders.json` orders to a
  running instance and prints the routing decisions.
- Because the unrated-supplier path scores as `5` and logs a warning by design, document expected
  behavior for any sample order that hits it, so the warning reads as intentional rather than broken.

## Definition of done

- `docker build` + `docker run` brings the service up; a `curl` to `/api/route` returns a valid
  response.
- README lets a fresh reader build, run, and test without prior context.
- AI_PROMPTS.md present and ordered.
- Sample-order harness runs and its output (including any intentional unrated-supplier warning) is documented.
