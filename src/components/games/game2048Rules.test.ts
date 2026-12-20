import test from 'node:test';
import assert from 'node:assert/strict';
import { applyMove, canMoveAny, createEmptyGrid } from './game2048Rules';

test('2048 merges matching pairs left once per move and accumulates score', () => {
  const g = [
    [2, 2, 2, 2],
    [4, 0, 4, 0],
    [0, 0, 0, 0],
    [0, 0, 0, 0],
  ];
  const res = applyMove(g, 'left');
  assert.deepEqual(res.grid[0], [4, 4, 0, 0]);
  assert.deepEqual(res.grid[1], [8, 0, 0, 0]);
  assert.equal(res.scoreGained, 16);
  assert.equal(res.moved, true);
});

test('2048 vertical moves merge accurately and preserve orientation', () => {
  const g = [
    [2, 0, 0, 0],
    [2, 0, 0, 0],
    [4, 0, 0, 0],
    [0, 0, 0, 0],
  ];
  const up = applyMove(g, 'up');
  assert.equal(up.grid[0][0], 4);
  assert.equal(up.grid[1][0], 4);
  assert.equal(up.scoreGained, 4);

  const down = applyMove(g, 'down');
  assert.equal(down.grid[3][0], 4);
  assert.equal(down.grid[2][0], 4);
});

test('2048 detects locked board game-over accurately', () => {
  const locked = [
    [2, 4, 2, 4],
    [4, 2, 4, 2],
    [2, 4, 2, 4],
    [4, 2, 4, 2],
  ];
  assert.equal(canMoveAny(locked), false);
  const empty = createEmptyGrid();
  assert.equal(canMoveAny(empty), true);
});
