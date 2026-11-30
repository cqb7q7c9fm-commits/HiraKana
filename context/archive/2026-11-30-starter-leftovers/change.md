---
change_id: starter-leftovers
title: Usunąć pozostałości startera i naprawić ucinany Topbar na telefonie
status: archived
created: 2026-11-30
updated: 2026-11-30
archived_at: 2026-11-30T20:01:59Z
---

## Notes

Wydzielone z przeglądu `landing-description` (reviews/impl-review.md, F6):

- `README.md:1` — tytuł „10x Astro Starter” i zrzut `public/template.png` (widoczne na GitHubie).
- `package.json:2` / `package-lock.json` — nazwa pakietu `10x-astro-starter` (niewidoczna dla użytkownika).
- `public/favicon.png` — prawdopodobnie ikona startera (niesprawdzone).
- `src/components/Topbar.astro` — po zalogowaniu przy 390 px „Sign out” wychodzi poza krawędź (widać w `context/changes/landing-description/screens/landing-before-signedin-mobile.png`, więc było tak przed zmianą landingu).
