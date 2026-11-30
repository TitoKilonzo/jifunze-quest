# Colour guide (60-30-10)

| Share | Name | Hex | Use for |
|---|---|---|---|
| 60% | Polar White | `#F5F9FC` (cards `#FDFEFF`) | Page and card surfaces |
| 30% | Glacier Blue | `#8EC5DE` (soft tint `#DCEEF6`) | Header, card title bands, borders, selected and passed states |
| 10% | Racing Red | `#C8102E` (hover `#9E0C23`) | Primary buttons, logo mark, current menu item, XP panel, error outlines |
| Text | Ink | `#102A3A` | All body text and text on Glacier Blue |

The hex values are our chosen shades for these colour names. To change them, edit `apps/web/src/styles/index.css` (and `theme-color` in `apps/web/index.html`).

- 60-30-10 is a visual guide. The exact share varies from screen to screen.
- No white text on Glacier Blue (contrast too low). White is for Racing Red.
- Red is also used for errors, so errors always carry a warning symbol and a message, never colour alone.
- Do not add green or yellow. Show pass or not-yet with words and border style.
