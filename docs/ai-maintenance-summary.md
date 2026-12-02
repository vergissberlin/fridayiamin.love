# Daily maintenance — 2026-12-02

## Pull request description

Add missing clipboard behavior coverage for the existing Friday Postcard Builder.
Its copy payload and selection-specific feedback had no dedicated tests. Eighteen
new tests protect copying the selected postcard, handling clipboard failures,
retrying, and keeping delayed results from labeling a different selection.

The working tree was clean and no failed CI diagnostics were supplied. Recent
maintenance summaries were reviewed; official news and shows listings remain
unchanged. This closes a useful gap in an existing sharing interaction alongside
the flyer and resource-route clipboard tests. This is test-only work; no UI skill
was needed.

## Changed areas and tests

- `src/app/lyric-postcard-copy.test.ts`: drive the real section handlers and
  builder through retained mock hook state and explicit renders.
- Verify all three postcard formats copy the selected language, weekday moment,
  mood words, and route label; invitations also include the route anchor.
- Verify success is announced only after clipboard completion, through the
  existing polite status message.
- Cover an unavailable clipboard and rejected writes, retained preview and route,
  and successful retries.
- For each selection dimension (language, weekday moment, style), verify previous
  success/failure feedback resets, a new copy uses updated text, and pending
  success/failure for the old selection does not label the new postcard.

These tests cover existing behavior, rather than reproducing a bug. They inspect
React elements and control clipboard promises; they do not exercise browser
permissions, real clipboard contents, animation, focus, or screen-reader output.

## Sources

All sources checked on **2026-12-02**. No news or tour claims were added.

| Source URL | What it supports / access result | Publication / event date |
| --- | --- | --- |
| https://www.thecure.com/news/ | Initial fetch timed out; retry succeeded. Latest entry remains “HEART RESEARCH AUCTION”; supplies official social links. | Index undated; latest entry published 2026-11-02. |
| https://www.thecure.com/shows/ | Accessible official page states “No shows currently announced!” | Undated; no upcoming event dates listed. |
| https://www.youtube.com/thecure | Followed the band's official social link; identifies The Cure but returns navigation/footer without readable posts or videos. | No publication/event dates verified. |
| https://www.setlist.fm/stats/songs/the-cure-6bd6b266.html?songid=13d6b9a5 | Verified existing fan-resource URL in `src/app/page.tsx`; fetch returned no readable content. No fan statistics or commentary used. | No publication/event dates verified. |

Test expectations derive from the existing local postcard controls and copy
contract, rather than external content claims.

## Validation

- `pnpm exec vitest run src/app/lyric-postcard-copy.test.ts` — **18 passed**.
- `pnpm check` — passed ESLint, TypeScript, **221 application tests**, **23
  feature automation tests**, **27 maintenance tests**, and the Next.js **16.4.5**
  static production build.
- `pnpm audit --prod --audit-level=high` — exit **0**, **No known vulnerabilities found**.
- `git diff --check` — passed.

No unresolved check failures or required repairs remain.
