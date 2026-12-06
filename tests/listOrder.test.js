'use strict';

/**
 * Unit tests for list ordering and grid drop targets.
 */

const { test } = require('node:test');
const assert = require('node:assert/strict');

const helpers = import('../public/js/listOrder.js');
const list = (id, tabId = 'home', archived = false) => ({ id, tabId, archived });
const idsOf = lists => lists.map(item => item.id);

test('moving an active list shifts the other active lists and keeps all other slots', async () => {
  const { reorderLists } = await helpers;
  const lists = [list('a'), list('away', 'work'), list('b'), list('old', 'home', true), list('c')];
  const middle = reorderLists(lists, 'home', 'a', 1);
  const last = reorderLists(middle, 'home', 'a', 2);

  assert.deepEqual(idsOf(middle), ['b', 'away', 'a', 'old', 'c']);
  assert.deepEqual(idsOf(last), ['b', 'away', 'c', 'old', 'a']);
  assert.deepEqual(reorderLists(last, 'home', 'a', 0), lists);
  assert.deepEqual(idsOf(lists), ['a', 'away', 'b', 'old', 'c']);
});

test('impossible list moves return the original order', async () => {
  const { reorderLists } = await helpers;
  const lists = [list('a'), list('away', 'work'), list('b'), list('old', 'home', true)];
  for (const [id, index] of [
    ['missing', 0], ['away', 0], ['old', 0], ['a', 0], ['a', -1], ['a', 2], ['a', 0.5]
  ]) {
    assert.equal(reorderLists(lists, 'home', id, index), lists);
  }
});

const rect = (left, top) => ({ left, top, width: 100, height: 100 });

test('drop targets follow the horizontal halves of a grid, including gaps and wrapped rows', async () => {
  const { listDropTarget } = await helpers;
  const grid = [rect(0, 0), rect(120, 0), rect(240, 0), rect(0, 120)];
  assert.deepEqual(listDropTarget(grid, 0, 180, 50), { anchor: 1, index: 1, side: 'right' });
  assert.deepEqual(listDropTarget(grid, 0, 232, 50), { anchor: 2, index: 1, side: 'left' });
  assert.deepEqual(listDropTarget(grid, 0, 339, 50), { anchor: 2, index: 2, side: 'right' });
  assert.deepEqual(listDropTarget(grid, 0, 75, 170), { anchor: 3, index: 3, side: 'right' });
  assert.deepEqual(listDropTarget(grid, 3, 10, 50), { anchor: 0, index: 0, side: 'left' });
  assert.equal(listDropTarget(grid, 0, 25, 50), null, 'the source card');
  assert.equal(listDropTarget(grid, 0, 125, 50), null, 'the same insertion position');
});

test('drop targets use vertical halves when lists are stacked', async () => {
  const { listDropTarget } = await helpers;
  const stack = [rect(0, 0), rect(0, 120), rect(0, 240)];
  assert.deepEqual(listDropTarget(stack, 0, 50, 180), { anchor: 1, index: 1, side: 'bottom' });
  assert.deepEqual(listDropTarget(stack, 2, 50, 20), { anchor: 0, index: 0, side: 'top' });
  assert.equal(listDropTarget([stack[0]], 0, 50, 50), null);
  assert.equal(listDropTarget(stack, -1, 50, 50), null);
  assert.equal(listDropTarget(stack, stack.length, 50, 50), null);
});
