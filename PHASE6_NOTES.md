# Phase 6: UX fixes

- **Header:**
  - Shows the first name on one line, truncated with an ellipsis.
  - The red **Out** button is gone from the header. Sign out is under Profile → Account, with a confirm dialog.
- **New users:**
  - The upgrade nudge is hidden for the first 3 days, unless the free daily limit is reached.
  - Home starts with today's goal, practice and streak.
- **Streak freeze:** 1 missed day per ISO week is forgiven automatically, with a toast.
- **Panda:** a "Show study buddy" toggle in Profile hides the panda card.
- **Bug fix:** `feedPanda` was called twice per answer.
- **Accessibility:**
  - 23 `aria-label`s on icon buttons (from titles or the handler name).
  - Every `<img>` has `alt`; decorative images use `alt=""`.
- Removed the leftover Google Fonts `@import` from `styles.css`.
- **Not done:** the 223 inline `onclick` handlers remain (they work with screen readers as buttons). A full a11y audit with TalkBack is recommended.
