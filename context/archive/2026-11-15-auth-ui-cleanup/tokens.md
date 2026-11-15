# Auth UI cleanup — literal → role mapping

No token value changes in this change: every role below already exists in `src/styles/global.css` (`:root, .dark`, published by `@theme inline`). Values and sources: `context/archive/2026-11-14-dashboard-ui-cleanup/tokens.md` (cosmic palette), `--success`/`--warning` are not used here.

| Literal in the auth views | Role / component | Notes |
| --- | --- | --- |
| `rounded-2xl border border-white/10 bg-white/10 p-8 text-white backdrop-blur-xl` (card) | `Card` (`bg-card`, `border`, `text-card-foreground`) | `--card` = white 10%, `--border` = white 10%: same values |
| `bg-gradient-to-r from-blue-200 to-purple-200 bg-clip-text text-transparent` (h1) | `text-foreground` | Gradient dropped, as on the dashboard |
| `text-blue-100/60`, `text-blue-100/80`, `text-blue-100/50` | `text-muted-foreground` | `--muted-foreground` = blue-100 at 70% |
| `text-purple-300 hover:underline` (links) | `buttonVariants({ variant: "link" })` (`text-primary`) | Shade shift: purple-300 → `--primary` (purple-600); contrast checked in phase 2 |
| `bg-white/10 border-white/20 text-white placeholder-white/40 focus:ring-purple-400` (input) | `ui/input` (`border-input`, `placeholder:text-muted-foreground`, `focus-visible:ring-ring/50`) | `--input` = white 15%, `--ring` = purple-400 |
| `border-red-400/60 focus:ring-red-400` (field error) | `aria-invalid` (`border-destructive`, `ring-destructive/20`) | Set in phase 3 |
| `text-red-300` (field error text) | `text-destructive` | |
| `border-red-500/30 bg-red-900/30 text-red-300` (server error) | `border-destructive/30 bg-destructive/10 text-destructive` | |
| `text-white/40`, `hover:text-white/70` (icons, eye toggle) | `text-muted-foreground`; toggle becomes `Button variant="ghost" size="icon"` | |

## shadcn `input` post-install fixes

`npx shadcn@latest add input` generated `import { cn } from "cn"` and added a stray `cn` npm dependency (as warned in `CLAUDE.md`). The import was changed to `@/lib/utils`, the dependency was removed with `npm uninstall cn`, `focus-visible:ring-[3px]` became `ring-3`, and the inert `dark:` variants were dropped (the app is dark-only, `<html>` never gets `dark`).
