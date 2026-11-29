---
change_id: testing-quality-gates-and-production
title: Quality gates and production smoke after deploy
status: archived
created: 2026-11-29
updated: 2026-11-29
archived_at: 2026-11-29T19:26:02Z
---

## Notes

Open a change folder for rollout Phase 4 of context/foundation/test-plan.md: "Bramki jakości i produkcja".
Risks covered: #4. Test types planned: bramka CI, smoke po deployu.
Risk response intent: #4 — after a deploy, key paths on the production URL (home page, sign-in, redirect from a protected page) respond correctly; challenge "a green CI build means a working production"; use a post-deploy smoke with no data writes, and avoid running the full smoke with account registration against the production database.
After creating the folder, follow the downstream continuation rule.
