---
change_id: testing-data-isolation-and-routes
title: HTTP integration proof of data isolation, route protection and stat aggregation
status: archived
created: 2026-11-29
updated: 2026-11-30
archived_at: 2026-11-30T20:06:02Z
---

## Notes

Open a change folder for rollout Phase 3 of context/foundation/test-plan.md: "Izolacja danych i ochrona tras". Risks covered: #3 (IDOR: zalogowany użytkownik A czyta lub zapisuje sesję albo wynik użytkownika B, znając jego identyfikator) and #6 (regresja ochrony tras: niezalogowany wchodzi na chronioną stronę albo zalogowany zostaje wyrzucony z aplikacji). Test types planned: integracja HTTP, rozszerzenie smoke. Risk response intent: #3 — żądanie użytkownika B do sesji użytkownika A (odczyt, zapis odpowiedzi, zamknięcie, widok wyniku) kończy się odmową, a dane A pozostają nietknięte; nie uznawać, że włączony RLS wystarcza, i nie testować samego odczytu bez prób zapisu i zamknięcia. #6 — niezalogowany dostaje przekierowanie z każdej chronionej trasy, a zalogowany z ekranów logowania i rejestracji; nie uznawać jednej sprawdzonej trasy za dowód, i nie duplikować w e2e tego, co pokrywa smoke. Also carry over from Phase 2 research: the SQL aggregation recent_char_stats (per-romaji window of 5, independent of direction/mode, FR-013) has no test yet and needs a database, so it belongs here. After creating the folder, follow the downstream continuation rule.
