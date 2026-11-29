# Rubik's Cube solver — entry for make.fun "Build the best Rubik's Cube solver, 29 November 2026"

Repo: `~/workspace/makefun/rubiks-solver/` (the parent creates the GitHub repo and submits; nothing here is submitted yet).

## Approach

Kociemba two-phase search (the kit's house baseline, two-phase 1.0.0 / cubejs 1.3.2, MIT — see LICENSE/NOTICE), run harder and in more than one orientation:

1. **Continued search.** The baseline stops at its first solution (≤22 moves). This solver keeps searching after the first solution for shorter ones until a fixed node budget is spent.
2. **Three orientations.** The two-phase subgroup treats U/D specially, so the search tree depends on which face pair is U/D. Each cube is relabeled into three orientations (one per U/D pair — `rot.mjs`, verified: all 24 rotations relabel → solve → map back → original solved) and searched in each.
3. **Two-stage budget per cube (30,000,000 nodes total).** Stage 1 probes the three orientations at 3M nodes each; stage 2 spends 21M nodes on the orientation with the shortest probe solution, looking only for solutions strictly shorter than the probe's best. A first-solution fallback (5M nodes) guarantees a valid answer if the probe finds nothing.
4. **Deterministic by construction.** Every budget is a node count, never wall-clock time; no randomness, no `Date`. Two runs write byte-identical outputs (verified).

`main.ts` is the entry (`node /bot/main.ts`, reads `MAKEFUN_INPUT_DIR`, writes `MAKEFUN_OUTPUT_DIR`); `twophase.mjs` is the search (baseline code + continued search + hot-loop tweaks); `cube.mjs` is the kit's cube model; `rot.mjs` is the rotation relabeling. Zero dependencies, no vendored tables (all pruning tables are built at runtime in ~1.7 s).

## Results (official kit scorer, `program/scorer/score.ts`)

| Set | Baseline (two-phase 1.0.0) | This solver | Margin |
|---|---|---|---|
| Practice set (i001–i010) | **564,967** | **706,888** | +141,921 (+25.1%) |
| Fresh set, new seed `19d64b82…` (unseen scrambles) | **589,053** | **723,103** | +134,050 (+22.8%) |

Practice-set per-cube lengths (mine vs baseline): i001 16 vs 21, i002 19 vs 22, i003 16 vs 22, i004 20 vs 22, i005 17 vs 22, i006 20 vs 22, i007 20 vs 22, i008 19 vs 22, i009 20 vs 22, i010 20 vs 21. Scorer: `passed: 1, answered: 10/10` on both sets.

## Experiments that decided the design

- Baseline first solution: 564,967 (lengths 21–22).
- One orientation, continued search: 5M nodes/cube → 637,656; 50M → 670,078; 150M → 686,310. Strongly diminishing returns; the search saturates around 19–20 moves.
- Three orientations, equal split: 15M total → 684,838; 30M → 684,838; 60M → 711,750. The orientation trick alone beats 150M nodes in one orientation.
- Six orientations at 60M total: 706,888 (budget thinning hurts). Two move orders: 689,073 (splitting the best axis across orders hurts).
- Two-stage (probe 3×3M + best 21M) at 30M total: **706,888** — matches the 60M equal split at half the nodes. Chosen. Variants (probe 3×5M + best 15M; best 27M; best + second axis) all gave the same 706,888 — the search plateaus at these lengths.
- Hot-loop micro-optimisations (hoisted table locals, precomputed slice-move table, flat parity table): no speedup (0.99–1.08×); kept, results verified identical to the kit search.

## Checks

- **Wall time:** ~19 s for all 10 cubes here (init ~1.7 s + search), well inside the 60 s wall.
- **Determinism:** two full runs on the practice set → `diff -r` clean, byte-identical.
- **Repo size:** 32,399 bytes total (main.ts, cube.mjs, twophase.mjs, rot.mjs, LICENSE, NOTICE) — 3% of the 1 MiB cap.
- **Generalization:** fresh independently drawn set (seed above) scores 723,103 vs baseline 589,053 — the margin is not practice-set overfitting.
- **Validity:** every solution replays to solved (checked by the kit checker via the scorer; the rotation mapping is verified by construction in `/tmp/rubiks/testrot.mjs`).

## Known risks

- **Grader CPU speed is unknown.** 19 s here leaves ~3× headroom to the 60 s wall at this machine's speed (~15–20M nodes/s); the sandbox itself showed throttled stretches (~5M nodes/s), at which 300M nodes would take the full wall. The node budget is fixed, so a slow grader cannot change the answers — it can only run long. This is the accepted trade-off for the +142k margin; dropping to 15M nodes/cube would halve the wall but give up ~22k points (684,838).
- **Plateau at 19–20 moves.** Five of the ten practice cubes stop at 20 moves; reaching near-optimal (16–18) would need a fundamentally stronger search (better pruning tables or IDA*), not more nodes — 150M nodes in one orientation only reached 686,310.
- **Node 22 vs Node 24.** Built and tested on Node v24.22.1 here; the grader runs Node 22.23.4. `main.ts` carries no type annotations and the `.mjs` files are plain JavaScript, so there is no type-stripping or syntax risk.
- **Derivation.** `cube.mjs` and the table/search core of `twophase.mjs` derive from the kit's MIT-licensed baseline (cubejs 1.3.2); LICENSE and NOTICE are kept in the repo. The entry's own work is the continued search, the multi-orientation two-stage strategy, and the rotation machinery.
