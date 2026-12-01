// Rubik's Cube solver entry v2 for the make.fun bounty "Build the best Rubik's Cube solver, 29 November 2026".
//
//   node /bot/main.ts   (MAKEFUN_INPUT_DIR=/input, MAKEFUN_OUTPUT_DIR=/output by default)
//
// Approach: Kociemba two-phase search (see twophase.mjs), run in three orientations of the cube (one per choice of
// which face pair is U/D), with an EQUAL node budget per orientation and the shortest solution kept.
//
// v2 change vs v1 (see REPORT-v2.md): v1 probed each orientation at 3M nodes and then spent 21M on the orientation
// with the shortest probe solution (two-stage, 30M nodes/cube). That concentration is wasted: the probe's ranking
// does not predict which orientation hides the shortest solution, and the 21M "best" stage finds nothing shorter on
// 9 of 10 practice cubes. v2 instead spends the budget evenly — 15M nodes per orientation, 45M nodes/cube — and
// keeps the shortest solution found in any orientation. Measured on the official kit scorer:
//   practice set: 711,750 (v1: 706,888); fresh sets (10 x 10 cubes, independently drawn): mean 716,842 (v1: 707,948).
// Every budget is a node count, never wall-clock time, so two runs write the same bytes.
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { Cube, moveName } from './cube.mjs';
import { initTables, solve } from './twophase.mjs';
import { rotations, buildRelabel, relabelString, unmapMove } from './rot.mjs';

const I = process.env.MAKEFUN_INPUT_DIR ?? '/input';
const O = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// Node budget per orientation. Total per cube: 3 * PER_ORI_NODES = 45,000,000 nodes;
// ten cubes = 450,000,000 nodes, about 28 seconds here (well inside the 60 second wall).
const PER_ORI_NODES = 15000000;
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

  // Equal budget per orientation; keep the shortest solution found in any orientation.
  let best = null;
  for (const rel of AXIS) {
    const moves = solveIn(cube, facelets, PER_ORI_NODES, 22, rel);
    if (moves && (best === null || moves.length < best.length)) best = moves;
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
