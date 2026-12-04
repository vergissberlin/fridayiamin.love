# Daily maintenance — 2026-12-04

## Pull request description

Add missing behavior coverage for the existing Era Contrast Board. Nine tests
protect its comparison calculations, explanatory summaries, and independent era
selections, including synchronization with the live timeline and snapshot tabs.

The working tree was clean and no failed CI diagnostics were supplied. Recent
maintenance summaries were reviewed. Official news remains unchanged and no
upcoming shows are listed. Existing live-snapshot tests cover static tab/panel
accessibility but not the contrast board's interactions or calculations. Closing
that gap is a focused improvement to an existing feature. This is test-only work;
no UI skill was needed.

## Changed areas and tests

- `src/app/tour-contrast-board.test.ts`: exercise the real section handlers and
  comparison builders using retained mock hook state and explicit renders.
- Verify the default selections, labeled comparison controls, metric order,
  displayed values, proportional bars, signed deltas, and direction markers.
- Verify swapping eras reverses values and directions; summaries select the
  largest absolute shift, break ties consistently, and use singular/plural wording.
- Cover all four same-era, zero-difference baselines and their explanations.
- Verify timeline selection updates the snapshot tabs and comparison output,
  while changing the current era preserves the independently selected comparison.

These tests protect existing behavior, rather than reproduce a bug. They inspect
React elements and invoke handlers; they do not exercise browser events, focus,
effects, animation, or screen-reader output. Expected scores are existing editorial
fan-commentary values, not externally verified measurements of live performances.

## Sources

All sources checked on **2026-12-04**. No news or tour claims were added.

| Source URL | What it supports / access result | Publication / event date |
| --- | --- | --- |
| https://www.thecure.com/news/ | Accessible official index; latest entry remains “HEART RESEARCH AUCTION”; supplies official social links. | Index undated; latest entry published 2026-11-02. |
| https://www.thecure.com/shows/ | Accessible official page states “No shows currently announced!” | Undated; no upcoming event dates listed. |
| https://www.youtube.com/thecure | Followed the band's official social link; identifies The Cure but returns navigation/footer without readable posts or videos. | No publication/event dates verified. |
| https://www.setlist.fm/stats/songs/the-cure-6bd6b266.html?songid=13d6b9a5 | Verified existing fan-resource URL in the live-snapshot section of `src/app/page.tsx`; fetch returned no readable content. No fan statistics or commentary used as research evidence. | No publication/event dates verified. |

## Validation

- `pnpm exec vitest run src/app/tour-contrast-board.test.ts` — **9 passed**.
- `pnpm check` — passed ESLint, TypeScript, **243 application tests**, **23
  feature automation tests**, **27 maintenance tests**, and the Next.js **16.4.5**
  static production build.
- `pnpm audit --prod --audit-level=high` — exit **0**, **No known vulnerabilities found**.
- `git diff --check` — passed.

No unresolved check failures or required repairs remain.
