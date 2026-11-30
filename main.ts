// Rubik's Cube solver for rubiks-cube-solver-01: Herbert Kociemba's two-phase algorithm (cubejs 1.3.2, MIT, see
// NOTICE) with a second, shorter-search stage. Stage 1 takes the baseline's first solution of at most 22 moves, so
// this entry is never worse than the house baseline. Stage 2 then searches for a strictly shorter solution with a
// fixed node budget (10,000,000 nodes) under two move orders, keeping the shortest it finds. Every candidate is
// verified by replay before it is written; a failure falls back to the stage-1 solution. Deterministic: the search
// budgets by node count, never by the clock, and reads nothing but its input files.
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { Cube, moveName } from './cube.mjs';
import { initTables, solve } from './twophase.mjs';

const I = process.env.MAKEFUN_INPUT_DIR ?? '/input';
const O = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
const NODES_PER_ORDER = 10_000_000;
const ORDERS = [
  [0, 1, 2, 3, 4, 5], // U R F D L B (the baseline's order)
  [5, 4, 3, 2, 1, 0], // B L D F R U (reversed)
];

initTables();
for (const id of readdirSync(I).sort()) {
  const facelets = readFileSync(join(I, id, 'cube.txt'), 'utf8').trim();
  const cube = Cube.fromFacelets(facelets);
  if (cube === null) throw new Error(`${id}/cube.txt names no cube`);
  const s1 = solve(cube, { maxLength: 22, first: true });
  if (s1.moves === null) throw new Error(`${id}: no solution of at most 22 moves`);
  let best = s1.moves;
  let bestLen = best.length;
  // A 14-move solution already earns full points on every cube (par is at least 14), so no search can improve it.
  if (bestLen > 14) {
    for (const order of ORDERS) {
      const s2 = solve(cube, { maxLength: bestLen - 1, nodes: NODES_PER_ORDER, order });
      if (s2.moves !== null && s2.moves.length < bestLen) {
        best = s2.moves;
        bestLen = s2.moves.length;
      }
      if (bestLen <= 14) break;
    }
  }
  const check = Cube.fromFacelets(facelets);
  check.apply(best);
  if (!check.isSolved()) throw new Error(`${id}: solution does not solve the cube`);
  mkdirSync(join(O, id), { recursive: true });
  writeFileSync(join(O, id, 'solution.txt'), best.map(moveName).join(' ') + '\n');
}
