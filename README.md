# Division 2 Build Builder

A phone-friendly Division 2 build planner.

- Pick a role: Glass Cannon, DPS, Skills, Healer, Tank, Team Support
- Top 10 builds for each role (gaps filled with auto-made builds)
- Build around my item: type a gun or gear piece, get one build per role
- See each build as a game-style loadout grid
- "What you're aiming for": cores, set bonuses, target stats, talents
- Tap any tile or talent to see what it does
- Tick off pieces you've got

## Files

- `index.html` – the app (one file)
- `classic.html` – the old version, with the build editor
- `icon.png`, `thumb.png` – icon and preview image

## Tests

`node tests/test.js` (uses Playwright + Chromium)

## Saving

Builds and ticks are saved in your browser (localStorage).
Each device keeps its own copy.

Originally built as a Claude artifact.
