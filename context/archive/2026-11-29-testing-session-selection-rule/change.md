---
change_id: testing-session-selection-rule
title: Unit proof of the character selection rule and stat attribution
status: archived
created: 2026-11-29
updated: 2026-11-29
archived_at: 2026-11-29T11:01:54Z
---

## Notes

Open a change folder for rollout Phase 2 of context/foundation/test-plan.md: "Reguła doboru znaków". Risks covered: #2 (skład sesji łamie regułę: rozmiar poza 10–15, znak więcej niż 3 razy, błędne znaki nie wracają częściej niż opanowane) and #5 (statystyki źle przypisane: odpowiedź nie liczy się do znaku i jego grupy, więc siła znajomości lub Hot-5 pokazują nieprawdę). Test types planned: unit (Vitest). Risk response intent: #2 — dla dowolnej historii błędów skład sesji ma 10–15 pozycji, każdy znak najwyżej 3 razy, a znak z błędami pojawia się średnio częściej niż opanowany; nie akceptować jednej sesji z ustalonym seedem jako dowodu reguły. #5 — odpowiedź na znak z grupy podnosi statystykę tego znaku i grupy niezależnie od trybu, a Hot-5 wybiera znaki z największą liczbą błędów; nie używać fixtur dopasowanych do obecnego wyniku. After creating the folder, follow the downstream continuation rule.
