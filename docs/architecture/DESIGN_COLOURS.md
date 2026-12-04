# Colour guide (60-30-10)

| Share | Name | Hex | Use for |
|---|---|---|---|
| 60% | Polar White | `#F4F9FC` (cards `#FFFFFF`) | Page and card surfaces |
| 30% | Glacier Blue | `#7CC4E2` (soft tint `#E3F2FA`) | Header accents, card title bands, borders, selected and focus-friendly surfaces |
| 10% | Ocean Blue | `#1565A8` (hover `#0F4C81`) | Primary buttons, logo mark, active nav links, XP banner |
| Status | Leaf Green / Warm Amber / Crimson | `#2A7F52` / `#C98A12` / `#B42318` | Passed / pending cues / errors and destructive actions only |
| Text | Deep Ink | `#102A3A` (secondary `#355469`) | High-contrast body text |

The hex values are defined in `apps/web/src/styles/index.css` (and `theme-color` in `apps/web/index.html`).

- 60-30-10 keeps screens calm and predictable for young learners.
- Interactive buttons, inputs, select controls, and navigation rows meet a minimum `48px` touch target (`min-h-12`).
- Crimson (`#B42318`) is reserved strictly for errors and destructive confirmations, always paired with clear plain-language copy and warning icons.
