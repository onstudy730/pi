# Design

## Theme

light

## Color

### Light palette

```css
:root {
  --color-bg: oklch(1 0 0);
  --color-surface: oklch(0.97 0.008 260);
  --color-surface-hover: oklch(0.95 0.012 260);
  --color-border: oklch(0.91 0.01 260);
  --color-primary: oklch(0.56 0.17 5);
  --color-primary-hover: oklch(0.5 0.18 5);
  --color-primary-subtle: oklch(0.92 0.04 5);
  --color-accent: oklch(0.72 0.12 75);
  --color-accent-hover: oklch(0.66 0.14 75);
  --color-accent-subtle: oklch(0.94 0.04 75);
  --color-ink: oklch(0.13 0.012 260);
  --color-muted: oklch(0.52 0.015 260);
  --color-success: oklch(0.55 0.16 150);
  --color-success-subtle: oklch(0.92 0.04 150);
  --color-warning: oklch(0.7 0.14 85);
  --color-warning-subtle: oklch(0.94 0.04 85);
  --color-error: oklch(0.5 0.18 30);
  --color-error-subtle: oklch(0.93 0.04 30);
}
```

### Application

| Token | Usage |
|---|---|
| `--color-bg` | Page background |
| `--color-surface` | Cards, panels, dropdowns, modals |
| `--color-border` | Dividers, table rows, input borders |
| `--color-primary` | Primary buttons, active nav, links, key CTAs |
| `--color-accent` | Secondary badges, status pills, highlights |
| `--color-ink` | Body text |
| `--color-muted` | Secondary text, placeholders, captions |
| `--color-success` | "Present" badges, check-in confirmations |
| `--color-warning` | "Late" badges, warnings |
| `--color-error` | "Absent" badges, error states, destructive actions |

### Text-on-color fills

- **Primary** (oklch 0.56 / 0.17 / 5): white text (`--color-bg`)
- **Accent** (oklch 0.72 / 0.12 / 75): dark text (`--color-ink`) on filled bg
- **Success** (oklch 0.55 / 0.16 / 150): white text
- **Warning** (oklch 0.7 / 0.14 / 85): dark text
- **Error** (oklch 0.5 / 0.18 / 30): white text

## Typography

| Scale | Weight | Size | Line Height |
|---|---|---|---|
| Display | 700 | clamp(2rem, 3.5vw, 3.25rem) | 1.1 |
| Heading 1 | 700 | clamp(1.5rem, 2.5vw, 2rem) | 1.2 |
| Heading 2 | 600 | clamp(1.25rem, 2vw, 1.5rem) | 1.25 |
| Heading 3 | 600 | clamp(1.1rem, 1.5vw, 1.25rem) | 1.3 |
| Body | 400 | 1rem / 0.9375rem | 1.5 |
| Small | 400 | 0.875rem | 1.4 |
| Caption | 400 | 0.75rem | 1.3 |

- **Font family**: `Inter`, system-ui, -apple-system, sans-serif
- Body max-width: 65–75ch
- `text-wrap: balance` on h1–h3
- `text-wrap: pretty` on body paragraphs

## Shadows

```css
--shadow-sm: 0 1px 2px oklch(0 0 0 / 0.04), 0 1px 3px oklch(0 0 0 / 0.02);
--shadow-md: 0 2px 8px oklch(0 0 0 / 0.06), 0 1px 3px oklch(0 0 0 / 0.04);
--shadow-lg: 0 8px 24px oklch(0 0 0 / 0.08), 0 2px 8px oklch(0 0 0 / 0.04);
```

## Radii

- Inputs, badges: 6px
- Cards, modals, buttons: 10px
- Avatars, status dots: 9999px (fully round)

## Spacing

Base unit: 4px. Scale: 4, 8, 12, 16, 20, 24, 32, 40, 48, 64, 80.

- Section spacing: 40–48px (desktop), 24–32px (mobile)
- Card padding: 24px (desktop), 16px (mobile)
- Form spacing: 20px between fields, 12px between label and input

## Motion

- Duration: 150ms for micro-interactions, 250ms for page transitions, 300ms for modals/drawers
- Easing: cubic-bezier(0.16, 1, 0.3, 1) — ease-out-quart approximation
- `@media (prefers-reduced-motion: reduce)`: zero duration on all transitions
- No decorative animations. Motion only serves interaction feedback and navigation.

## Z-index scale

```
--z-dropdown: 100
--z-sticky: 200
--z-modal-backdrop: 300
--z-modal: 400
--z-toast: 500
--z-tooltip: 600
```

## Role surfaces

### Admin
- Dashboard with KPI cards
- Users table with search/pagination
- Attendance history with filters
- Reports with monthly breakdown
- User detail/edit views

### Teacher
- Class selection screen
- Face recognition check-in
- Student roster with presence toggle

### Student
- Minimal one-tap "Present" button
- Confirmation state
- No navigation chrome — full-screen focused experience
