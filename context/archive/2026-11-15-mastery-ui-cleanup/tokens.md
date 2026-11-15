# Token values — mastery-ui-cleanup (Phase 2)

Source: existing repo literals. `--warning` is Tailwind amber-300, the amber already used for the "Medium" strength marker on
/mastery (`mastery.astro:16`). All other token values are unchanged and documented in
`context/archive/2026-11-14-dashboard-ui-cleanup/tokens.md` and `context/archive/2026-11-14-practice-ui-cleanup/tokens.md`.

## New token

| Token       | Value (`:root, .dark`)                           | Published as                         | Role                               |
| ----------- | ------------------------------------------------ | ------------------------------------ | ---------------------------------- |
| `--warning` | `oklch(0.879 0.169 91.605)` (Tailwind amber-300) | `--color-warning` in `@theme inline` | feedback: medium / needs attention |

Usable as `text-warning`, `border-warning/40`, `bg-warning/20`. There is no `--warning-foreground`: the badge text is
`text-warning` on the `bg-warning/20` fill. `Badge` lives in `src/components/ui/badge.tsx` (variants `success`, `warning`,
`destructive`, `muted`).

## Literal → role mapping used for /mastery

| Literal (before)                              | Role (after)                                                     | Note                                                                                                                                 |
| --------------------------------------------- | ---------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| `green-400/40 bg-green-500/20 text-green-200` | `Badge success` (`border-success/40 bg-success/20 text-success`) | text shifts green-200 -> green-300 (`--success`)                                                                                     |
| `amber-*` (same border/fill/text pattern)     | `Badge warning` (`border-warning/40 bg-warning/20 text-warning`) | text and border shift to amber-300 (`--warning`)                                                                                     |
| `red-*` (same border/fill/text pattern)       | `Badge destructive`                                              | text is `text-foreground`, border and fill stay `destructive`: `text-destructive` (L 0.704) was dimmer than red-200 on the dark tile |
| `white/20 bg-white/10 text-blue-100/80`       | `Badge muted`                                                    | text token is 70%; `/80` becomes slightly dimmer                                                                                     |
| `border-white/10 bg-white/10`                 | `Card`                                                           | `--card` is the same value (`oklch(1 0 0 / 10%)`)                                                                                    |
| `border-white/10 bg-white/5`                  | `border-border bg-secondary`                                     | fill 5% -> 10%                                                                                                                       |
| `text-blue-100/80`                            | `text-muted-foreground`                                          | token is 70%                                                                                                                         |
| `text-purple-300` link                        | `text-muted-foreground hover:text-foreground`                    | links lose the purple tint                                                                                                           |
| gradient `h1` (`from-blue-200 to-purple-200`) | `text-foreground`                                                | as on the dashboard                                                                                                                  |
| `text-green-200`                              | `text-success`                                                   | green-200 -> green-300                                                                                                               |

Accepted shade shifts: green-200 text -> green-300 (`--success`), amber text/border -> amber-300 (`--warning`), red-200/300
-> `--destructive` border/fill with `text-foreground` text, `/80` muted text -> 70%, `bg-white/5` -> 10%. They are judged against the baseline screenshots in
`screens/`, not assumed equal.
