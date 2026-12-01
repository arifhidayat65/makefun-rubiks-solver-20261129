# Rubik's Cube solver v2 — entry for make.fun "Build the best Rubik's Cube solver, 29 November 2026"

Branch: `solver-v2-20261202` (from v1 `ed6703f`). Only `main.ts` changed; `twophase.mjs`, `cube.mjs`, `rot.mjs`, LICENSE, NOTICE unchanged.

## What changed

v1 (two-stage, 30M nodes/cube): probe each of the 3 orientations at 3M nodes, then spend 21M nodes on the
orientation with the shortest probe solution. v2 (equal split, 45M nodes/cube): spend 15M nodes on EACH
orientation and keep the shortest solution found in any orientation.

Why: the probe's ranking does not predict which orientation hides the shortest solution (on practice i004 the
shortest solution lives in the orientation the probe ranks second), and the 21M "best" stage finds nothing
shorter on 9 of 10 practice cubes — the concentration is wasted. Spreading the budget evenly is worth more
than concentrating it. The deep solutions (a 15-move solution exists for practice i004) need ~124M nodes in
one orientation and are out of reach at any safe budget; v2 does not chase them.

## Results (official kit scorer, `program/scorer/score.ts`)

| Set | v1 | v2 | Delta |
|---|---|---|---|
| Practice set (i001–i010) | 706,888 | **711,750** | +4,862 |
| Fresh sets, mean of 10 independently drawn sets (100 cubes) | 707,948 | **716,842** | +8,894 |

Practice per-cube lengths v2: 16, 19, 16, 20, 17, 20, 20, 19, 20, 19 (v1: i010 was 20). Fresh: v2 beats v1
on 7 of 10 sets, worse on 3 (set0 −1,296; set3 −5,183; set7 −12,010). The gain is small (~1%) and comes from
single-move improvements on individual cubes, not from a stronger search.

## Things tried that did NOT help (all measured on the practice set, same scorer)

- Bigger two-stage budgets (45M, 60M total): identical 706,888 — the "best" stage is saturated.
- Reallocating probe/best (5M+15M, 2M+24M): identical 706,888. Splitting "best" across top-2 orientations: 684,838 (worse).
- A different move order per orientation: 689,073 (worse); downhill-first ordering by phase-1 distance: identical 706,888.
- Searching only deep phase-1 depths (d1 = 12–13) with 30M nodes: no solution ≤19 on the hard cubes.
- A joint (twist, flip) pruning table (4.48M states, +1.3 s build): identical 706,888, slower wall time.
- Full-cube IDA* is infeasible here: every admissible heuristic that fits the 1 MiB cap (twist, flip, slice,
  partial permutations, full corner permutation) is 5–7, far below the ~12 needed to search depth 16–17.

## Checks

- **Wall time:** ~29.7 s for all 10 practice cubes here (v1: ~18.8 s), inside the 60 s wall. The node budget is
  1.5× v1's, so the timeout risk on a slower grader is higher than v1's — the +9k mean gain must be weighed
  against that. A run past the wall scores 0 and, under Force_Last, would replace v1's entry.
- **Determinism:** two full runs on the practice set → `diff -r` clean, byte-identical.
- **Repo size:** ~33 KB of tracked files (main.ts, cube.mjs, twophase.mjs, rot.mjs, LICENSE, NOTICE) — 3% of the 1 MiB cap.
- **Validity:** every solution replays to solved (checked by the kit scorer; `passed: 1, answered: 10/10`).

## Recommendation

v2 is a small, verified improvement (+4,862 practice, +8,894 fresh mean), NOT a fundamentally stronger solver.
Submit it only if the ~1% gain is judged worth the 1.5× node budget and the higher timeout risk on an unknown
grader. If safety is the priority, keep v1.
