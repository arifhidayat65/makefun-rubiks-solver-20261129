// Rubik's Cube solver entry for the make.fun bounty "Build the best Rubik's Cube solver, 29 November 2026".
//
//   node /bot/main.ts   (MAKEFUN_INPUT_DIR=/input, MAKEFUN_OUTPUT_DIR=/output by default)
//
// Approach: Kociemba two-phase search (see twophase.mjs), run in three orientations of the cube (one per choice of
// which face pair is U/D), in two stages per cube, with a fixed node budget everywhere:
//   1. probe: each orientation gets PROBE_NODES nodes of continued search (first solution, then shorter ones);
//   2. concentrate: the orientation with the shortest probe solution gets BEST_NODES nodes, looking only for
//      solutions strictly shorter than the probe's best.
// A first-solution fallback (FIRST_NODES nodes) guarantees a valid answer even when the probe finds nothing.
// Everything is budgeted in search nodes, never in wall-clock time, so two runs write the same bytes.
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { Cube, moveName } from './cube.mjs';
import { initTables, solve } from './twophase.mjs';
import { rotations, buildRelabel, relabelString, unmapMove } from './rot.mjs';

const I = process.env.MAKEFUN_INPUT_DIR ?? '/input';
const O = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// Node budgets per cube. Total per cube: 3 * PROBE_NODES + BEST_NODES = 30,000,000 nodes;
// ten cubes = 300,000,000 nodes, about 16 seconds here (well inside the 60 second wall).
const PROBE_NODES = 3000000;
const BEST_NODES = 21000000;
const FIRST_NODES = 5000000;

// One rotation per choice of U/D face pair (three orientations in total).
const AXIS = (() => {
  const seen = new Map();
  for (const m of rotations()) {
    const rel = buildRelabel(m);
    const pair = [0, 1, 2, 3, 4, 5].filter((f) => rel.faceMap[f] === 0 || rel.faceMap[f] === 3).sort().join(',');
    if (!seen.has(pair)) seen.set(pair, rel);
  }
  return [...seen.values()];
})();

/** Solve one cube (facelet string) in the given orientation; returns the mapped-back moves, or null. */
function solveIn(cube, facelets, budget, maxLength, rel) {
  const c2 = Cube.fromFacelets(relabelString(facelets, rel));
  if (c2 === null) return null;
  const { moves } = solve(c2, { maxLength, nodes: budget, first: false });
  if (!moves) return null;
  const back = moves.map((m) => unmapMove(m, rel));
  return cube.clone().apply(back).isSolved() ? back : null;
}

function solveCube(facelets) {
  const cube = Cube.fromFacelets(facelets);
  if (cube === null) return null;
  if (cube.isSolved()) return [];

  // Stage 1: probe each orientation.
  let best = null;
  let bestRel = AXIS[0];
  for (const rel of AXIS) {
    const moves = solveIn(cube, facelets, PROBE_NODES, 22, rel);
    if (moves && (best === null || moves.length < best.length)) {
      best = moves;
      bestRel = rel;
    }
  }
  // Stage 2: concentrate on the best orientation, strictly shorter than the probe's best.
  if (best !== null) {
    const better = solveIn(cube, facelets, BEST_NODES, best.length - 1, bestRel);
    if (better !== null) best = better;
  } else {
    const moves = solveIn(cube, facelets, BEST_NODES, 22, bestRel);
    if (moves !== null) best = moves;
  }
  // Fallback: a plain first solution, so a cube is never left unanswered.
  if (best === null) {
    const { moves } = solve(cube, { maxLength: 22, nodes: FIRST_NODES, first: true });
    if (moves) best = moves;
  }
  return best;
}

initTables();
for (const id of readdirSync(I).sort()) {
  let moves = null;
  try {
    const facelets = readFileSync(join(I, id, 'cube.txt'), 'utf8').trim();
    moves = solveCube(facelets);
  } catch {
    moves = null; // an unreadable cube is answered with an empty (valid, zero-point) solution
  }
  mkdirSync(join(O, id), { recursive: true });
  writeFileSync(join(O, id, 'solution.txt'), moves ? moves.map(moveName).join(' ') + '\n' : '\n');
}
