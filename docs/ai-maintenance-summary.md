# Daily maintenance — 2026-11-28

## Pull request description

Add missing behavior coverage for the existing Friday Field Guide route planner.
The planner combines five starting lanes, three durations, a resource filter, and
portable clipboard cards, but previously had no dedicated behavior tests. The new
tests protect route sizing, the selected starting destination, matching copied
links, filter synchronization, and accurate clipboard feedback after editing.

The working tree was clean, no failed CI diagnostics were supplied, and recent
maintenance summaries were reviewed. Official news and shows listings remain
unchanged. Protecting this existing multi-choice interaction was a useful small
maintenance improvement. This is test-only work; no UI skill was needed.

## Changed areas and tests

- `src/app/fan-resource-route.test.ts`: 13 cases exercise real section handlers
  using retained mock hook state, explicit renders, and a mocked clipboard.
- Cover the default three-stop official route and six visible resources; all 15
  lane/duration combinations have the requested length, selected lead destination,
  unique links, and a clipboard stop list matching the displayed destinations in
  order.
- Verify that syncing the live lane displays both live resources, and restoring
  all stops updates the selected filter and restores all six resources.
- Cover feedback reset after either planner choice changes, delayed success and
  failure after editing, rejected or unavailable clipboard access, usable route
  links after failure, and successful retries.

These are behavior tests of the existing implementation, not a bug reproduction.
They inspect React elements and invoke handlers; browser DOM events, animation,
and real clipboard permissions were not tested.

## Sources

All sources checked on **2026-11-28**. No news or tour claims were added.

| Source URL | What it supports / access result | Publication / event date |
| --- | --- | --- |
| https://www.thecure.com/news/ | Accessible official index; latest entry remains “HEART RESEARCH AUCTION”; supplies official social links. | Index undated; latest entry published 2026-11-02. |
| https://www.thecure.com/shows/ | Accessible official page states “No shows currently announced!” | Undated; no upcoming event dates listed. |
| https://www.youtube.com/thecure | Followed the official social link; identifies The Cure but returns navigation/footer without readable posts or videos. | No publication/event dates verified. |
| https://www.setlist.fm/stats/songs/the-cure-6bd6b266.html?songid=13d6b9a5 | Verified existing fan-resource URL in `src/app/page.tsx`; fetch returned no readable content. No fan statistics or commentary used. | No publication/event dates verified. |

Test expectations derive from the existing local route controls and portable-card
interaction, rather than external content claims.

## Validation

- `pnpm exec vitest run src/app/fan-resource-route.test.ts` — passed **13 tests**.
- `pnpm check` — passed ESLint, TypeScript, **175 application tests**, **23
  feature automation tests**, **27 maintenance tests**, and the Next.js **16.4.5**
  static production build.
- `pnpm audit --prod --audit-level=high` — exit **0**, **No known vulnerabilities found**.
- `git diff --check` — passed.

No unresolved check failures or required repairs remain.
