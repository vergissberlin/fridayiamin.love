# Daily maintenance — 2026-12-05

## Pull request description

Respect reduced motion in the homepage hero. Visitors requesting reduced motion
now get static, fully opaque hero content, immediate title/subtitle/band text,
and no looping floating lyrics. The normal neon collage animations remain
available for visitors without that preference.

The working tree was clean and no failed CI diagnostics were supplied. Reviewed
the last three maintenance summaries; official news and shows listings remain
unchanged. This accessibility fix addresses an existing gap: the global CSS
motion rules do not stop Framer Motion's JavaScript-driven hero parallax,
entrances, or repeating lyric animation. Loaded the project-local Friday UI skill.

## Changed areas and tests

- `src/app/page.tsx`: apply the existing `useReducedMotion` pattern to the hero;
  detach its content from scroll-linked motion values, skip entrance animations
  and delays, and omit decorative floating lyrics when reduced motion is enabled.
- `src/app/hero-motion.test.ts`: four regression cases cover reduced motion,
  normal and initially unknown preferences, and preference changes. Verify the
  title, forecast, countdown, day progress, and reading-mode control remain present.
- Reproduced the failure before implementation: the focused command reported
  **2 failed, 2 passed**, with reduced-motion renders still using scroll-driven
  values. After the fix, **4 passed**.

Tests inspect the real Home component's React elements using mocked hooks and
motion values. They verify motion configuration and conditional rendering, not
actual animation frames or browser media-query delivery. Desktop/mobile visual
and keyboard checks were not performed; no browser tool was available in this
session. Existing dimensions, styling, and controls are preserved.

## Sources

All sources checked on **2026-12-05**. No news or tour claims were added.

| Source URL | What it supports / access result | Publication / event date |
| --- | --- | --- |
| https://www.thecure.com/news/ | Accessible official index; latest entry remains “HEART RESEARCH AUCTION”; supplies official social links. | Index undated; latest entry published 2026-11-02. |
| https://www.thecure.com/shows/ | Accessible official page states “No shows currently announced!” | Undated; no upcoming event dates listed. |
| https://www.youtube.com/thecure | Followed the band's official social link; identifies The Cure but returns navigation/footer without readable posts or videos. | No publication/event dates verified. |
| https://www.setlist.fm/stats/songs/the-cure-6bd6b266.html?songid=13d6b9a5 | Verified existing fan-resource URL in `src/app/page.tsx`; fetch returned no readable content. No fan statistics or commentary used as research evidence. | No publication/event dates verified. |

## Validation

- `pnpm exec vitest run src/app/hero-motion.test.ts` — **4 passed** after the fix.
- `pnpm check` — passed ESLint, TypeScript, **247 application tests**, **23
  feature automation tests**, **27 maintenance tests**, and the Next.js **16.4.5**
  static production build.
- `pnpm audit --prod --audit-level=high` — exit **0**, **No known vulnerabilities found**.
- `git diff --check` — passed.

No unresolved check failures or required repairs remain.
