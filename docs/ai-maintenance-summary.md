# Daily maintenance — 2026-12-01

## Pull request description

Keep the News Reel's focused “Read source” link available. Previously, its
five-second autoplay timer could replace the headline and remove the focused
link while a keyboard visitor was reading or preparing to open it. Focusing the
source link now pauses rotation through the existing manual-pause state. Manual
headline navigation remains available, and rotation restarts only with Resume.

The working tree was clean and no failed CI diagnostics were supplied. Recent
maintenance summaries were reviewed; official news and shows listings remain
unchanged. This reproducible accessibility fix improves an existing interaction
with a one-line behavior change. The project-local Friday UI skill was loaded.

## Changed areas and tests

- `src/app/page.tsx`: pause the News Reel when its source link receives focus.
- `src/app/news-reel-playback.test.ts`: six behavior tests exercise real handlers
  and fake timers with retained hook state and committed effect cleanup. Cover
  focus-triggered pause, stable source URLs, timer cancellation, explicit resume
  with a fresh five-second interval, repeated focus, manual navigation and
  headline selection while paused, autoplay wrapping, manual Pause/Resume,
  reduced motion, and timer cleanup on unmount.

## Sources

All sources checked on **2026-12-01**. No news or tour claims were added.

| Source URL | What it supports / access result | Publication / event date |
| --- | --- | --- |
| https://www.thecure.com/news/ | Accessible official index; latest entry remains “HEART RESEARCH AUCTION”; supplies official social links. | Index undated; latest entry published 2026-11-02. |
| https://www.thecure.com/shows/ | Accessible official page states “No shows currently announced!” | Undated; no upcoming event dates listed. |
| https://www.youtube.com/thecure | Followed the band's official social link; identifies The Cure but returns navigation/footer without readable posts or videos. | No publication/event dates verified. |
| https://www.setlist.fm/stats/songs/the-cure-6bd6b266.html?songid=13d6b9a5 | Verified existing fan-resource URL in `src/app/page.tsx`; fetch returned no readable content. No fan statistics or commentary used. | No publication/event dates verified. |
| https://www.w3.org/WAI/ARIA/apg/patterns/carousel/ | Supports stopping automatic rotation when content receives keyboard focus and requiring an explicit request to restart. | Undated; no event date. |

## Validation

- `pnpm exec vitest run src/app/news-reel-playback.test.ts` before the fix —
  **3 failed, 3 passed**, reproducing rotation continuing after source focus.
  After the fix — **6 passed**.
- `pnpm check` — passed ESLint, TypeScript, **203 application tests**, **23
  feature automation tests**, **27 maintenance tests**, and the Next.js **16.4.5**
  static production build.
- `pnpm audit --prod --audit-level=high` — exit **0**, **No known vulnerabilities found**.
- Headless Chromium against the production export, driven through its DevTools
  protocol using an inline Node harness — passed at **1280px** and **390px**:
  focusing the source retained both its URL and actual DOM focus beyond one
  rotation interval; Tab reached Resume and Space restarted rotation; the reel
  stayed within the viewport. Emulated reduced motion kept Motion Off disabled.
  The initial browser probe lacked focus emulation and failed; enabling browser
  focus emulation resolved the harness issue. No screen-reader or visual review
  is claimed.
- `git diff --check` — passed.

No unresolved check failures or required repairs remain.
