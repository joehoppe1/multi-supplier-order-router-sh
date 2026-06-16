# AI Prompts

These are the significant prompts I used with Claude (Claude Code), in the order I
used them. They reflect my actual working style: plan before coding, treat the
provided spec and sample data as the source of truth, keep scope tight, and drive
implementation with TDD.

---

## 1. Planning — turn the brief into a plan, not code

> Given `Take Home Instructions.pdf` as a project for an interview, I need to
> implement the spec and submit to the hiring company. Where would you begin?

I deliberately did **not** ask for code first. I wanted Claude to read the brief,
reason about the problem (messy data, multi-concern routing priorities, the
`POST /api/route` contract), and propose a sequence of work before anything was
written.

Outcome: a breakdown into four self-contained implementation plans —
ingestion/normalization, the pure routing engine, the API/validation layer, and
containerization/deliverables — committed under `specs/` so each step had a
written, reviewable target.

---

## 2. Set guardrails — scope discipline up front

> Establish project rules: implement only what the spec asks, write the minimal
> code that satisfies each requirement, no speculative abstractions or
> "just in case" validation, and ask a clarifying question before expanding scope.

I encoded this as `CLAUDE.md` (and a `minimal-scope` skill) so every later prompt
inherited the constraint. This is the single highest-leverage prompt in the
project — it kept a 4-hour exercise from sprawling.

---

## 3–6. Per-plan implementation loop (repeated for Plans 01–04)

For **each** plan I ran the same gated sequence. The point of the gate is to catch
spec/data mismatches *before* writing code, not after.

> 1. Read `./specs/Take Home Instructions.pdf` for context.
> 2. Read `specs/01-data-ingestion-and-normalization.md`.
> 3. Does the implementation plan contradict the Instructions PDF at all?
> 4. Does the implementation plan conflict with the sample data provided in `./data`?
> 5. Do you have any questions about the implementation plan?
> 6. Implement the plan using test-driven development.

I only gave the "implement" instruction after the contradiction / data-conflict /
open-questions checks came back clean. Repeated verbatim for
`02-routing-engine.md`, `03-api-and-validation.md`, and
`04-containerization-and-deliverables.md`.

Notable design instruction inside Plan 02:

> Build the routing decision as a **pure function** —
> `route(order, { suppliers, productsByCode, config })` — with no Express, no file
> I/O, and no globals, so the highest-value logic is unit-testable in isolation.
> Optimize strictly in the spec's priority order: feasibility → fewer shipments →
> higher satisfaction → local-over-mail-order as a tiebreak.

Notable contract instruction inside Plan 03:

> `POST /api/route` must **always return HTTP 200**, even on validation failure or
> infeasible routing. `feasible` is the success signal — never the HTTP status.
> Return `{ feasible: false, errors: [...] }` on bad input.

---

## 7. Handle the "messy data" the brief warned about

These came out of the data-conflict check, where the real CSV didn't match my
assumptions:

> - ZIP codes in the sample data appear shorter than 5 digits. Pad short ZIP codes
>   to 5 digits during ingestion so range and explicit-list matching are consistent.
> - A supplier's `service_zips` can contain more than one range
>   (e.g. `"10001-10100, 10200-10250"`). Fix the parser to handle multiple ranges
>   and mixed range/explicit entries in a single field.

I let the provided data drive the fixes rather than guessing the format from the
prose in the PDF.

---

## 8. Deliverables

> Package the service so it runs with one command: a Dockerfile and a README with
> build/run/test instructions. Add a small harness that routes the three provided
> `sample_orders.json` orders so the result is reproducible without manual curl.

---

## What this demonstrates

- **Plan-first**: the brief became written specs before a line of code.
- **Spec + sample data as source of truth**: every plan was checked against the
  PDF and the real CSVs, and clarifying questions were resolved before coding.
- **Scope control**: explicit "minimal, no scope creep" rules carried through every
  prompt.
- **Testability by design**: routing isolated as a pure, unit-tested function;
  TDD used throughout.
