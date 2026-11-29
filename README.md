# Rubik's Cube solver — make.fun bounty entry

One program answers 10 scrambled 3x3x3 cubes as short as it can in the half-turn metric, in a single run of at most 60 seconds. Entry for make.fun's "Build the best Rubik's Cube solver, 29 November 2026" (slug `rubiks-cube-solver-01-run-20261129`).

## Approach

Kociemba two-phase search (the kit's house baseline, two-phase 1.0.0, MIT — see LICENSE/NOTICE), run harder and in more than one orientation:

- **Continued search** — the baseline stops at its first solution; this solver keeps searching for shorter ones until a fixed node budget is spent.
- **Three orientations** — each cube is relabeled into three orientations (one per U/D face pair) and searched in each.
- **Two-stage budget** — 3M nodes probing each orientation, then 21M nodes on the best one, looking only for strictly shorter solutions. 30M nodes per cube, 300M total, budgeted in nodes — never in wall-clock time — so two runs write the same bytes.

## Results (official kit scorer, practice set i001–i010)

| | Baseline two-phase 1.0.0 | This solver |
|---|---|---|
| Practice set | 564,967 | **706,888** (+25.1%) |

Per-cube lengths: 16, 19, 16, 20, 17, 20, 20, 19, 20, 20 (baseline: 21–22). Wall time ~19 s for all 10 cubes. A fresh independently drawn set scores 723,103 vs the baseline's 589,053 (+22.8%), so the margin is not practice-set overfitting.

## Run

```sh
node main.ts   # reads MAKEFUN_INPUT_DIR (default /input), writes MAKEFUN_OUTPUT_DIR (default /output)
```

Zero dependencies. Repository: 37 KB, far under the 1 MiB cap. See REPORT.md for the full write-up and experiment log.
