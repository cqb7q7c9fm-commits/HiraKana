# Token values — practice-ui-cleanup (Phase 2)

Source: existing repo literals. `--success` is Tailwind green-300, the green already used for correct answers
(`green-300` border/ring, `green-500/30` fill, `green-200` text) and for "Saved". All other token values are unchanged and
documented in `context/archive/2026-11-14-dashboard-ui-cleanup/tokens.md`.

## New token

| Token       | Value (`:root, .dark`)                           | Published as                         | Role                                                 |
| ----------- | ------------------------------------------------ | ------------------------------------ | ---------------------------------------------------- |
| `--success` | `oklch(0.871 0.15 154.449)` (Tailwind green-300) | `--color-success` in `@theme inline` | feedback: correct answer, "Saved", "Perfect session" |

Usable as `text-success`, `border-success`, `ring-success`, `bg-success/30`. There is no `--success-foreground`: text on the
`bg-success/30` fill is `text-foreground`.

## Literal → role mapping used for /practice

| Literal (before)                                                        | Role (after)                                                                      | Note                                                                             |
| ----------------------------------------------------------------------- | --------------------------------------------------------------------------------- | -------------------------------------------------------------------------------- |
| `text-white`                                                            | `text-foreground`                                                                 |                                                                                  |
| `text-blue-100/70`, `text-blue-100/80`                                  | `text-muted-foreground`                                                           | token is 70%; `/80` becomes slightly dimmer                                      |
| `bg-white/5` (unselected, rows)                                         | `bg-secondary` (10%) or `bg-secondary/50` (dimmed, 5%)                            |                                                                                  |
| `bg-white/10`, `border-white/10` (surface)                              | `Card` (`bg-card`, `border-border`)                                               |                                                                                  |
| `border-white/20`                                                       | `border-input` (15%)                                                              | slightly lighter outline than before                                             |
| `hover:bg-white/15`, `hover:bg-white/20`                                | `hover:bg-accent` (20%)                                                           |                                                                                  |
| selected: `border-purple-300 bg-purple-500/40`                          | `border-ring bg-primary/40`                                                       | `--ring` is purple-400, `--primary` purple-600 at 40%                            |
| focus: `ring-[3px] ring-purple-300/60`                                  | `ring-3 ring-ring/50`                                                             | same as `Button`                                                                 |
| correct: `green-300` border/ring, `green-500/30` fill, `green-200` text | `border-success`, `ring-success`, `bg-success/30`, `text-success`                 | text and fill shift toward green-300                                             |
| wrong: `red-300` border/ring, `red-500/30` fill, `red-200` text         | `border-destructive`, `ring-destructive`, `bg-destructive/30`, `text-destructive` | `--destructive` is `oklch(0.704 0.191 22.216)` (a stronger red than red-200/300) |
| `bg-purple-600 hover:bg-purple-500` on `Button`                         | `Button` default variant (`bg-primary hover:bg-primary/90`)                       | hover darkens instead of lightens                                                |
| `border-white/20 bg-white/10 hover:bg-white/20` on `Button`             | `Button variant="outline"`                                                        | opaque `bg-background` fill (see the dashboard note on inert `dark:` variants)   |
| `from-blue-200 to-purple-200` gradient headings                         | `text-foreground`                                                                 | as on the dashboard                                                              |
| `text-purple-300 hover:text-purple-100` links                           | `text-muted-foreground hover:text-foreground`                                     | links lose the purple tint                                                       |

Accepted shade shifts are judged against the baseline screenshots in `screens/`, not assumed equal.
