# v6.6 — UI fixes (dark mode, panda removed)

## Changed
- **Panda companion removed**: HTML card, Profile toggle, all JS (render/feed/pat/rename), CSS block, image `img/20e557076604.png`, sw.js precache entry.
- **Dark-mode nav icons fixed**: `<button>` does not inherit `color`, so SVG `currentColor` drew black on the dark nav. `.nav-btn` now uses `--text3`, active uses `--accent`.
- **Eye-comfort dark palette**: neutral blue-grey, off-white text (no pure white), all text tiers ≥4.5:1 on cards, softer accent; bright gradient tiles dimmed; streak card + glass cards use solid muted fills.
- **Night reading (warm)**: Profile → Settings toggle. Amber, low-blue palette (`body.dark.warm`). Turning it on also turns on dark.
- Theme now defaults to the phone's light/dark setting when the user has never chosen; status-bar `theme-color` follows theme.
- `appVersion` 6.6, sw.js regenerated.

## Test
1. Profile → Dark Mode on → bottom nav icons visible.
2. Profile → Night reading on → warm amber theme.
3. Home: no panda card.
