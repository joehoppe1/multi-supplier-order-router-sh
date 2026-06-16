# multi-supplier-order-router

1. Create implementation plan
1. When the requirements are unclear, make decisions to get to an MVP.
1. For larger decisions, throw an uncaught exception. In the real world, I would seek out stakeholders to get clarity. If clarity could not be reached within a reasonable timeframe, I may make an interim decision to unblock the project. Document the interim decision on the User Story or elsewhere as a work item that needs to be addressed in a future iteration.

## Configuration

The service reads two environment variables at boot (defaults documented here):

- `PORT` — HTTP port to listen on. Default: `3000`.
- `RATING_SIMILARITY_THRESHOLD` — two ratings within this many points are "similar," so a local supplier wins the tiebreak over a mail-order one. Default: `1`.

## Deferred Questions

- Exact category-matching rules (fuzzy/synonym matching) need to be clarified for the next iteration. Implemented lowercase and trim to unblock the current iteration
- Final deterministic tiebreaker → input/file order
- Discuss if it is intended that fewer shipments may force a much lower-rated supplier
= What value should the "Ratings are similar" threshold be configured as (e.g. RATING_SIMILARITY_THRESHOLD, default to a documented value). Two ratings within the threshold are "similar," and local wins the tiebreak. Unrated suppliers participate using their assumed score of 5 (see the unrated decision below).
- How unrated suppliers are handled may unfairly favor or disfavor new suppliers; the assumed value must be revisited with stakeholders. To unblock for now, setting UNRATED_ASSUMED_SCORE = 5

## Future State

1. Implement an LLM
1. Set configureable confidence thresholds
1. If the order processing confidence level exceeds the threshold, process the order
1. Else, send for further review
