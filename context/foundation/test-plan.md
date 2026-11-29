# Test Plan

> Phased test rollout for this project. Strategy is frozen at the top
> (§1–§5); cookbook patterns at the bottom (§6) fill in as phases ship.
> Read before writing any new test.
>
> Refresh: re-run `/10x-test-plan --refresh` when stale (see §8).
>
> Last updated: 2026-11-29

## 1. Strategy

Testy w tym projekcie stosują trzy zasady, od których nie ma odstępstw:

1. **Cost × signal.** Wygrywa najtańszy test, który daje realny sygnał dla
   danego ryzyka. Nie promuj testu do e2e tylko dlatego, że e2e „wydaje się
   bezpieczniejsze”. Nie nakładaj modelu wizji na deterministyczny diff,
   który już wykrywa regresję.
2. **User concerns are first-class evidence.** Ryzyka zakotwiczone w „boję
   się X, a awaria ujawniłaby się w obszarze <obszar>” mają tę samą wagę co
   linie PRD czy dane hot-spotów.
3. **Risks are scenarios, not code locations.** Ten plan opisuje, _co może
   się zepsuć_ i _dlaczego uważamy to za prawdopodobne_ — na podstawie
   dokumentów, wywiadu i _sygnału_ z kodu (zmienność, struktura, baza
   testów). NIE twierdzi, że wie, która linia odpowiada za awarię. Tę wiedzę
   wytwarza `/10x-research` w każdym etapie wdrożenia. Jeśli plan i research
   nie zgadzają się co do miejsca awarii, prawdą jest research.

Hot-spot scope used for likelihood weighting: `src/`, `supabase/`, `scripts/` (wykluczone: `context/`, `dist/`, `node_modules/`, `.wrangler/`, `.claude/`).

## 2. Risk Map

Najważniejsze scenariusze awarii, uporządkowane według ryzyko = wpływ ×
prawdopodobieństwo. Ryzyka to scenariusze w języku użytkownika i biznesu,
nie nazwy testów. Kolumna Source cytuje _dowód, który podniósł ryzyko_ —
nigdy konkretny plik jako „miejsce awarii” (zob. §1 zasada #3).

| #   | Risk (failure scenario)                                                                                                     | Impact | Likelihood | Source (evidence — not anchor)                                                                                                                                        |
| --- | --------------------------------------------------------------------------------------------------------------------------- | ------ | ---------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Użytkownik kończy sesję, a wynik lub odpowiedzi nie zapisują się na koncie albo nie pojawiają się w wynikach                | High   | Medium     | interview Q1; PRD Guardrails („Wyniki użytkownika nie giną”), FR-007; hot-spot dir `src/components/practice/` (24 zmiany/30d), `src/components/hooks/` (12 zmian/30d) |
| 2   | Skład sesji łamie regułę: rozmiar poza 10–15, znak więcej niż 3 razy, błędne znaki nie wracają częściej niż opanowane       | High   | High       | interview Q3; PRD FR-005, FR-006, Business Logic; roadmap S-03; hot-spot dir `src/lib/` (11 zmian/30d)                                                                |
| 3   | Nadużycie (IDOR): zalogowany użytkownik A czyta lub zapisuje sesję albo wynik użytkownika B, znając jego identyfikator      | High   | Low        | PRD Access Control („każdy widzi tylko swoje wyniki”); hot-spot dir `src/pages/` (15 zmian/30d)                                                                       |
| 4   | Produkcja na Cloudflare zachowuje się inaczej niż lokalnie (brak sekretów, KV sesji, limit CPU) i strony zwracają 500       | High   | Medium     | interview Q2; `infrastructure.md` (ryzyka workerd, KV `SESSION`, sekrety tylko w GitHubie); incydent deployu 2026-11-28 (worker bez sekretów)                         |
| 5   | Statystyki źle przypisane: odpowiedź nie liczy się do znaku i jego grupy, więc siła znajomości lub Hot-5 pokazują nieprawdę | Medium | Medium     | PRD FR-011, FR-012, FR-013; roadmap S-05, S-06; hot-spot dir `src/lib/` (11 zmian/30d)                                                                                |
| 6   | Regresja ochrony tras: niezalogowany wchodzi na chronioną stronę albo zalogowany zostaje wyrzucony z aplikacji              | High   | Medium     | `CLAUDE.md` (PROTECTED_ROUTES, AUTH_ROUTES); hot-spot dir `src/` (middleware — 9 zmian/30d)                                                                           |

### Risk Response Guidance

| Risk | What would prove protection                                                                                                                                      | Must challenge                                                                                               | Context `/10x-research` must ground                                                                                          | Likely cheapest layer                      | Anti-pattern to avoid                                                  |
| ---- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------ | ---------------------------------------------------------------------- |
| #1   | Po ukończeniu sesji w przeglądarce wynik z poprawną liczbą dobrych i złych odpowiedzi jest widoczny w historii wyników także po przeładowaniu strony             | „Ekran podsumowania pokazuje wynik, więc wynik jest zapisany” — podsumowanie może pochodzić ze stanu klienta | Moment zapisu odpowiedzi i zamknięcia sesji; zachowanie przy nieudanym zapisie; źródło danych w widoku wyników               | e2e (Playwright) na lokalnym Supabase      | Asercja tylko na ekranie podsumowania, bez odczytu z serwera           |
| #2   | Dla dowolnej historii błędów skład sesji ma 10–15 pozycji, każdy znak najwyżej 3 razy, a znak z błędami pojawia się średnio częściej niż opanowany               | „Jedna sesja z ustalonym seedem dowodzi reguły”                                                              | Czy dobór jest czystą funkcją; źródło losowości; definicja znaku „opanowanego”; zachowanie dla grup mniejszych niż 10 znaków | unit (Vitest), wiele losowań / właściwości | Problem wyroczni: przepisanie wag z implementacji zamiast reguły z PRD |
| #3   | Żądanie użytkownika B do sesji użytkownika A (odczyt, zapis odpowiedzi, zamknięcie, widok wyniku) kończy się odmową, a dane A pozostają nietknięte               | „RLS jest włączony, więc API jest bezpieczne”                                                                | Które endpointy i strony przyjmują identyfikator; co już sprawdza istniejący smoke z dwoma kontami                           | integracja HTTP z dwoma kontami            | Test tylko odczytu, bez prób zapisu i zamknięcia                       |
| #4   | Po deployu kluczowe ścieżki na URL produkcji (strona główna, logowanie, przekierowanie z chronionej strony) odpowiadają poprawnie                                | „Zielony build w CI oznacza działającą produkcję”                                                            | Obecny przebieg deployu (ręczny, poza CI); gdzie podpiąć sprawdzenie po deployu                                              | smoke po deployu, bez zapisu danych        | Pełny smoke z rejestracją kont na produkcyjnej bazie                   |
| #5   | Odpowiedź na znak z grupy podnosi statystykę tego znaku i grupy niezależnie od trybu (grupa albo cały alfabet), a Hot-5 wybiera znaki z największą liczbą błędów | „Statystyka znaku jest poprawna, więc grupa też”                                                             | Gdzie liczona jest agregacja (SQL czy TS); progi siły znajomości; liczenie obu kierunków                                     | unit na funkcjach agregujących             | Fixtury dopasowane do obecnego wyniku zamiast reguły z PRD             |
| #6   | Niezalogowany dostaje przekierowanie z każdej chronionej trasy, a zalogowany — z ekranów logowania i rejestracji                                                 | „Jedna sprawdzona trasa oznacza, że wszystkie działają”                                                      | Co już pokrywa istniejący smoke; pełna lista tras chronionych                                                                | istniejący smoke, ewentualnie rozszerzony  | Duplikowanie w e2e tego, co pokrywa smoke                              |

Poza mapą: awaria dostawcy (Supabase, Cloudflare) — wysoki wpływ, niskie prawdopodobieństwo; należy do monitoringu, nie do testów.

## 3. Phased Rollout

Każdy wiersz to osobny etap wdrożenia, który otwiera własny folder zmiany
przez `/10x-new`. Status przechodzi od lewej do prawej przez wartości
poniżej; orkiestrator aktualizuje go, gdy na dysku pojawiają się artefakty.

| #   | Phase name                             | Goal (one line)                                                                                                         | Risks covered | Test types                          | Status       | Change folder                                                    |
| --- | -------------------------------------- | ----------------------------------------------------------------------------------------------------------------------- | ------------- | ----------------------------------- | ------------ | ---------------------------------------------------------------- |
| 1   | Zapis wyniku z perspektywy użytkownika | Udowodnić, że ukończona sesja jest trwale widoczna na koncie użytkownika                                                | #1            | e2e (Playwright)                    | complete     | `context/archive/2026-11-29-testing-session-result-persistence/` |
| 2   | Reguła doboru znaków                   | Udowodnić regułę 10–15 pozycji, maks. 3 powtórzenia, błędne częściej niż opanowane, oraz poprawne przypisanie statystyk | #2, #5        | unit (Vitest)                       | complete     | `context/archive/2026-11-29-testing-session-selection-rule/`     |
| 3   | Izolacja danych i ochrona tras         | Udowodnić, że nikt nie widzi ani nie zmienia cudzych danych, a trasy chronione są zamknięte                             | #3, #6        | integracja HTTP, rozszerzenie smoke | complete     | `context/changes/testing-data-isolation-and-routes/`             |
| 4   | Bramki jakości i produkcja             | Uruchamiać testy z etapów 1–3 w CI i sprawdzać produkcję po deployu                                                     | #4            | bramka CI, smoke po deployu         | implementing | `context/changes/testing-quality-gates-and-production/`          |

**Status vocabulary** (fixed — parser literals): `not started` → `change opened` → `researched` → `planned` → `implementing` → `complete`.

## 4. Stack

Klasyczna baza testów projektu. Rekomendacje opierają się na lokalnych
manifestach i konfiguracji oraz na narzędziach dostępnych w bieżącej sesji.

| Layer                    | Tool                                       | Version | Notes                                                                           |
| ------------------------ | ------------------------------------------ | ------- | ------------------------------------------------------------------------------- |
| unit + integration       | none yet — see Phase 2                     | —       | Kandydat: Vitest (natywny dla Vite/Astro); decyzja w research etapu 2           |
| e2e                      | none yet — see Phase 1                     | —       | Kandydat: Playwright przez `/10x-e2e-setup` (build + preview, lokalny Supabase) |
| smoke (auth flow)        | `scripts/smoke.mjs` (Node, bez zależności) | —       | Istnieje, uruchamiany w CI na production preview z lokalnym Supabase            |
| reguły sesji (statyczne) | `scripts/check-session.mjs`                | —       | Istnieje, uruchamiany w CI; zakres do ustalenia w research etapu 2              |
| UI (statyczne)           | `scripts/check-hardcoded-ui.mjs`           | —       | Istnieje; pilnuje tokenów w oczyszczonych widokach (zob. §7)                    |

Profil bazy testów: `none` — brak konfiguracji runnera testów i plików testowych aplikacji; istnieją tylko skrypty smoke i statyczne kontrole w `scripts/`.

**Stack grounding tools (current session):**

- Docs: none — brak MCP dokumentacji (Context7 not available in current session); checked: 2026-11-29
- Search: none jako MCP (Exa.ai not available in current session); dostępne ogólne WebSearch/WebFetch, nieużyte; checked: 2026-11-29
- Runtime/browser: none — brak Playwright MCP; e2e przez Playwright jako zależność projektu; checked: 2026-11-29
- Provider/platform: Cloudflare MCP (wymaga uwierzytelnienia, nieużyty), GitHub przez `gh` CLI — przydatne dla bramek CI w etapie 4; checked: 2026-11-29

## 5. Quality Gates

Pełny zestaw bramek, które muszą przejść, zanim zmiana trafi na produkcję.
„Required after §3 Phase N” oznacza, że bramka obowiązuje po wylądowaniu
tego etapu; wcześniej jest planowana.

| Gate                              | Where                                   | Required?                             | Catches                              |
| --------------------------------- | --------------------------------------- | ------------------------------------- | ------------------------------------ |
| lint + typecheck (`astro check`)  | local + CI                              | required                              | dryf składni i typów                 |
| `check:session`, `check:ui`       | local (lint-staged) + CI                | required (oba w jobie `ci`)           | naruszenia reguł sesji i tokenów UI  |
| smoke auth flow                   | CI (production preview)                 | required                              | zepsuty build, adapter lub flow auth |
| e2e on critical flows             | local, CI on PR                         | required (CI: job `smoke`, push i PR) | utrata wyniku sesji                  |
| unit                              | local + CI                              | required (CI: job `ci`)               | regresje reguły doboru i statystyk   |
| integracja HTTP (izolacja danych) | local + CI                              | required (CI: job `smoke`)            | IDOR, regresje ochrony tras          |
| post-deploy smoke                 | `npm run deploy` / `npm run smoke:prod` | required, doradcza (deploy poza CI)   | różnice środowiska produkcyjnego     |

## 6. Cookbook Patterns

Jak dodawać nowe testy w tym projekcie. Każda podsekcja zostaje wypełniona,
gdy odpowiedni etap wdrożenia się zakończy; wcześniej brzmi „TBD — see §3
Phase N”.

### 6.1 Adding a unit test

- TBD — see §3 Phase 2 (wzorzec: reguła składu sesji sprawdzana na wielu losowaniach, z wyrocznią z PRD, nie z implementacji).

### 6.2 Adding an integration test

- Wzorzec: kroki w `scripts/smoke.mjs` (`npm run smoke`, czyta `SUPABASE_URL` / `SUPABASE_KEY` z `.env`; brak zmiennych to porażka, nie pominięcie). Dwa konta, A i B, każde z własnym słoikiem ciasteczek.
- Atakuj zasób **otwarty** (sesja niezakończona, pozycja w zakresie), inaczej odpowiada strażnik „completed" lub „out of range" i ukrywa to, co testujesz. Po ataku **właściciel czyta zasób ponownie** (wynik, `completedAt`, brak odpowiedzi, statystyki bez zmian); samo „B dostał odmowę" nie dowodzi, że nic się nie zmieniło.
- Warstwę RLS sprawdź osobno, bezpośrednio przez PostgREST tokenem atakującego (hasło → `/auth/v1/token`), bez filtra aplikacji. Najpierw **kontrola dodatnia**: B czyta własny wiersz tym samym tokenem i kluczem, dopiero potem asercje „pusta tablica", bo zły token też daje `[]`.
- Każdą asercję sprawdź celowym uszkodzeniem (np. `using (true)` w polityce select albo nieprawidłowy token; lokalny Supabase nie waliduje samego `SUPABASE_KEY`, gdy nagłówek Authorization niesie poprawny JWT), potem cofnij (`npx supabase db reset`).

### 6.3 Adding an e2e test

- Wzorzec: `tests/e2e/seed.spec.ts` i `tests/e2e/session-result-persistence.spec.ts` (pomocnik `tests/e2e/practice-helpers.ts`). Uruchomienie: `npx playwright test` (build + preview na `E2E_PORT`, konfiguracja w `context/foundation/test-stack.md`).
- Dowód zapisu to odpowiedź serwera (`/complete`) i odczyt po przeładowaniu `/results`, nie ekran podsumowania ani baner „Saved” (pokazuje się przed zamknięciem sesji).
- Własny wiersz znajdź po id sesji z odpowiedzi aplikacji, nie jako „najnowszy” — testy współdzielą jedno konto.
- Każdą asercję sprawdź celowym uszkodzeniem kodu produkcyjnego, potem je cofnij.

### 6.4 Adding a test for a new API endpoint

- Każdy endpoint z identyfikatorem w ścieżce dostaje w `scripts/smoke.mjs` krok „cudzy zasób → 404" (B na zasobie A, na każdą metodę) oraz krok anonimowy → 401.
- Każda nowa strona trafia do `PROTECTED_ROUTES` w `src/lib/routes.ts`; `src/lib/routes.test.ts` wyliczy strony z dysku i zawiedzie, jeśli któraś jest niechroniona. Smoke generuje z tej listy kroki anonimowego przekierowania.

### 6.5 Per-rollout-phase notes

(Po wylądowaniu każdego etapu `/10x-implement` dopisuje tu 2–3 linie o tym, czego etap nauczył.)

- Phase 3: wyzwalacz `enforce_session_answer_rules` działa z RLS wywołującego, więc bezpośredni insert do cudzej sesji kończy się 409 `session not found` (23503) przed polityką insert (403 `42501`); asercje przyjmują oba kody i sprawdzają brak wiersza odczytem właściciela.
- Phase 3: RLS na update i delete filtruje wiersze (200 `[]`), a nie zwraca błędu, więc dowodem jest ponowny odczyt przez właściciela, nie status odpowiedzi.
- Phase 3: przed asercją pustej tablicy potrzebna jest kontrola dodatnia (własny wiersz czytany tym samym tokenem), inaczej zły token przechodzi jako „brak danych".
- Phase 4: zielony build w CI nic nie mówi o sekretach Workera (CI podaje je tylko do builda), a aplikacja bez nich nie zwraca 500 — strona główna, logowanie i przekierowania odpowiadają 200/302. Zdrowie produkcji potwierdzają baner „nie jest skonfigurowany” i kod `?error=` z jednego nieudanego logowania (`invalid_credentials` = ok, `not_configured` = brak sekretów, `unknown` = zły klucz lub Supabase niedostępny), nie statusy HTTP.
- Phase 4: `smoke:prod` nic nie zapisuje; pełnego `smoke.mjs` (rejestracja kont) nie wolno kierować na produkcję. Dowód „czerwony” robi się lokalnie na preview, ale `astro preview` czyta `dist/server/.dev.vars` (kopia z buildu), więc sekrety podmienia się tam, nie w `.env`. Lokalny Supabase nie waliduje `SUPABASE_KEY`, więc zły klucz symuluje niedostępny `SUPABASE_URL` (`unknown`).
- Phase 4: `ci.yml` uruchamia się tylko na push do `main` i PR do `main`; zmianę workflow sprawdza się tymczasowym draft PR, a dowód awarii e2e wymaga złamania warstwy, której nie łapie wcześniejszy krok smoke (klient, nie endpoint). Bramka po deployu jest doradcza: kto woła `wrangler deploy` wprost, omija ją; egzekwowanie wymagałoby joba deployu w CI (poza zakresem).

## 7. What We Deliberately Don't Test

Wykluczenia uzgodnione w wywiadzie (Phase 2, Q5). Kolejne osoby powinny je
respektować, dopóki nie zmieni się założenie.

- **Strony `/dev/kitchen-sink*`** — bramka wizualna tylko dla dev, 404 na produkcji. Re-evaluate, jeśli trafią na produkcję. (Source: Phase 2 interview Q5.)
- **Wygląd UI (kolory, tokeny, układ)** — pokrywają go `check:ui` i zrzuty ekranu w `context/changes/<change-id>/screens/`. Re-evaluate, jeśli regresje wizualne zaczną docierać do użytkownika. (Source: Phase 2 interview Q5.)

## 8. Freshness Ledger

- Strategy (§1–§5) last reviewed: 2026-11-29
- Stack versions last verified: 2026-11-29
- AI-native tool references last verified: 2026-11-29

Refresh (`/10x-test-plan --refresh`) when:

- a new top-3 risk surfaces from the roadmap or archive,
- a recommended tool's `checked:` date is older than three months,
- the project's tech stack changes (new framework, new test runner),
- §7 negative-space no longer matches what the team believes.
