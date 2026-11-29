# Daily maintenance — 2026-11-29

## Pull request description

Fix keyboard access to the existing Release Glow Trail. Its four milestone tabs
used a single Tab stop but had no arrow-key handler, leaving the other milestones
unreachable by ordinary keyboard navigation. Reuse the existing vertical-tab
helper for Up/Down wrapping and Home/End selection, with focus following selection.
Declare the vertical orientation and connect every tab to one stable, labelled,
focusable panel with the site's existing neon focus outline.

The working tree was clean, no failed CI diagnostics were supplied, and recent
maintenance summaries were reviewed. Official news and shows listings are
unchanged. This reproducible accessibility gap was a useful small fix to an
existing section. The project-local Friday UI skill was loaded.

## Changed areas and tests

- `src/app/page.tsx`: milestone keyboard handlers and stable panel semantics;
  keep the animated content inside the focusable panel.
- `src/app/page.module.css`: reuse the yellow focus outline and preserve panel
  height and rounded corners.
- `src/app/release-milestone-tabs.test.ts`: 14 regression cases cover all four
  selections, changing panel content, a shared panel target, one selected tab stop,
  focus requests, wrapping, Home/End, and leaving Tab, horizontal arrows, and
  modified shortcuts to the browser. Tests invoke real handlers with retained mock
  hook state and inspect React elements; they do not exercise browser DOM events.

## Sources

All sources checked on **2026-11-29**. No news or tour claims were added.

| Source URL | What it supports / access result | Publication / event date |
| --- | --- | --- |
| https://www.thecure.com/news/ | Accessible official index; latest entry remains “HEART RESEARCH AUCTION”; provides official social links. | Index undated; latest entry published 2026-11-02. |
| https://www.thecure.com/shows/ | Accessible official page states “No shows currently announced!” | Undated; no upcoming event dates listed. |
| https://www.youtube.com/thecure | Followed the band's official social link; identifies The Cure but returns navigation/footer without readable posts or videos. | No publication/event dates verified. |
| https://www.setlist.fm/stats/songs/the-cure-6bd6b266.html?songid=13d6b9a5 | Verified existing fan-resource URL in `src/app/page.tsx`; fetch returned no readable content. No fan statistics or commentary used. | No publication/event dates verified. |
| https://www.w3.org/WAI/ARIA/apg/patterns/tabs/ | Supports vertical arrow navigation, wrapping, Home/End, tab/panel associations, and a focusable panel when content starts with non-focusable text. | Undated; no event date. |

## Validation

- `pnpm exec vitest run src/app/release-milestone-tabs.test.ts` before the fix,
  after correcting the test harness — **14 failed**, reproducing missing keyboard
  handlers and vertical orientation. Initial harness and default-selection
  assumptions were corrected during development.
- `pnpm check` — passed ESLint, TypeScript, **189 application tests** (including
  all 14 new cases), **23 feature automation tests**, **27 maintenance tests**,
  and the Next.js **16.4.5** static production build.
- `pnpm audit --prod --audit-level=high` — exit **0**, **No known vulnerabilities found**.
- `git diff --check` — passed.
- Browser verification unavailable: Chromium is installed, but no
  Playwright/Puppeteer package is available and filesystem permissions denied
  creating the temporary native browser harness under `/tmp/opencode`. No visual,
  mobile, real-browser keyboard, or screen-reader review is claimed.

No unresolved check failures or required repairs remain.
