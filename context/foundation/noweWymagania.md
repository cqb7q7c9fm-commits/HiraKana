# Nowe wymagania: certyfikat 10xDevs 4.0 (3 odznaki)

> Stan na 2026-11-29. Cel: 10xBuilder + 10xArchitect + 10xChampion.

## Terminy i zasady zgłoszenia

- Terminy: 4 listopada 2026 (minął, jedyny z szansą na wyróżnienie), 6 grudnia 2026, **10 stycznia 2027 (ostateczny)**. Każdy do 23:59.
- Jedno podejście, jeden termin dla całego projektu. Nie można dosyłać odznak w kolejnym terminie.
- Dwa osobne formularze wysyłane w tym samym oknie: formularz 10xBuilder oraz formularz bloków dodatkowych (Architect/Champion): https://baserow.io/form/Nht4zggvrLgHUE1__yPugj6gLbob449ETNTe9kehLA8
- Po terminie prowadzący mają 2 tygodnie na sprawdzenie i feedback.
- **Decyzja: zgłoszenie na 10 stycznia 2027.** Wyróżnienie jest poza zasięgiem (projekt ruszył 7 listopada), a zgłoszenie jest jednorazowe, więc nie ma powodu spieszyć się z niepełnym zestawem.
- Oceniany jest rzeczywisty wysiłek i zrozumienie, nie samo odhaczenie checklisty.

## 10xBuilder (obowiązkowy)

| Kryterium | Stan | Co zrobić |
|---|---|---|
| Kontrola dostępu | ✅ Supabase auth, middleware, RLS | nic |
| Logika biznesowa | ✅ dobór sesji, mastery, Hot-5, powtórki ważone błędami | nic |
| Dokumenty kontekstowe | ✅ prd, roadmap, infrastructure, test-plan, lessons, archiwum zmian | nic |
| Testy wobec test-planu | ✅ Vitest + e2e `session-result-persistence` | nic (opcjonalnie dołożyć testy do nowego CRUD) |
| **CRUD** | ⚠️ API ma tylko POST i GET, jedno UPDATE (zakończenie sesji) | dodać **usuwanie** wyniku (`DELETE /api/practice/sessions/[id]` + przycisk w historii) oraz realną **edycję** (np. nazwa lub notatka sesji), z testem i sprawdzeniem RLS/IDOR |
| Publiczny URL (opcjonalny) | ❓ deploy jest, URL nie zapisany w repo | potwierdzić URL produkcji, rozważyć zmianę nazwy workera `10x-astro-starter`, podać URL w zgłoszeniu |

## 10xArchitect (moduł 4)

Dowód: zwięzły raport architektoniczny (two-pager) z czterech artefaktów. Raport generuje się promptem z lekcji M4L5 i musi być na tyle własny, żeby dało się go obronić.

| Artefakt | Lekcja | Stan | Co zrobić |
|---|---|---|---|
| Mapa repozytorium | L2 | ❌ brak | wygenerować i zweryfikować ręcznie |
| Research wybranego ficzera | L3 | ❌ brak jako artefakt modułu | wybrać ficzer, bazą mogą być `research.md` z `context/archive/` |
| Plan refaktoryzacji | L4 | ❌ brak | napisać na podstawie researchu, bazą mogą być stare `plan.md` |
| Notatki domenowe (DDD) | L5 | ❌ brak, katalog `context/domain/` nie istnieje | utworzyć `context/domain/` |
| Raport two-pager | L5 | ❌ brak | złożyć z czterech artefaktów promptem z M4L5 |

## 10xChampion (moduł 5)

Wystarczy jeden z dwóch projektów. Dowodem są zrzuty ekranu.

**Opcja A (rekomendowana): pipeline CI/CD do review kodu (M5L2-L3)**

- Obecny stan: `.github/workflows/ci.yml` to zwykły pipeline testowy (lint, check, vitest, build, smoke, e2e), bez agenta robiącego review.
- Do zrobienia: dodać do CI job z agentem, który robi code review na PR.
- Zrzuty ekranu do formularza:
  1. widok pipeline'u z co najmniej jednym widocznym jobem,
  2. logi pipeline'u lub joba podczas code review,
  3. PR z komentarzem code review od agenta.

**Opcja B: rejestr artefaktów zespołowych (M5L4)**

- Zrzut repozytorium lub rejestru, w którym działa przepływ.
- Definicja paczki (np. `package.json`).
- Lista wydanych wersji (UI rejestru lub komenda CLI).

## Plan prac (kolejność)

1. CRUD w Builderze: delete + edycja, testy, sprawdzenie IDOR, potwierdzenie URL produkcji.
2. Champion: job z review agenta w `ci.yml`, otwarty PR, zrzuty ekranu.
3. Architect: mapa repo, research, plan refaktoryzacji, `context/domain/`, raport two-pager.
4. Przegląd całości, wysłanie obu formularzy w jednym oknie, najlepiej blisko 10 stycznia.
