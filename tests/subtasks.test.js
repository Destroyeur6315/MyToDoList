'use strict';

/**
 * Unit tests for the front-end sub-task helpers (public/js/subtasks.js, an ES module).
 */

const { test, before } = require('node:test');
const assert = require('node:assert/strict');

/** @type {typeof import('../public/js/subtasks.js')} */
let subtasks;
before(async () => {
  subtasks = await import('../public/js/subtasks.js');
});

/** Predictable ids: s1, s2… */
const idMaker = () => {
  let next = 0;
  return () => `s${++next}`;
};

test('subtasksOf returns the sub-tasks of a task, or an empty list', () => {
  const items = [{ id: 's1', name: 'Un', done: false }];
  assert.equal(subtasks.subtasksOf({ subtasks: items }), items);
  assert.deepEqual(subtasks.subtasksOf({}), []);
  assert.deepEqual(subtasks.subtasksOf({ subtasks: 'texte' }), []);
  assert.deepEqual(subtasks.subtasksOf(null), []);
});

test('addSubtask appends a trimmed, unchecked item and ignores blank names', () => {
  const createId = idMaker();
  const empty = [];
  const one = subtasks.addSubtask(empty, '  Acheter la peinture ', createId);
  assert.deepEqual(one, [{ id: 's1', name: 'Acheter la peinture', done: false }]);
  assert.deepEqual(empty, [], 'the original array is left untouched');
  assert.equal(subtasks.addSubtask(one, '   ', createId), one);
  assert.equal(subtasks.addSubtask(one, undefined, createId), one);
  const long = subtasks.addSubtask([], 'x'.repeat(200), createId);
  assert.equal(long[0].name.length, subtasks.SUBTASK_NAME_MAX_LENGTH);
});

test('addSubtask stops at the maximum number of sub-tasks', () => {
  const createId = idMaker();
  let items = [];
  for (let i = 0; i < subtasks.MAX_SUBTASKS + 5; i += 1) items = subtasks.addSubtask(items, `Étape ${i}`, createId);
  assert.equal(items.length, subtasks.MAX_SUBTASKS);
});

test('cleanSubtasks trims names and drops blank items', () => {
  assert.deepEqual(
    subtasks.cleanSubtasks([
      { id: 'a', name: ' Un ', done: true }, { id: 'b', name: '   ', done: false }, { id: 'c', name: 'Deux', done: false }
    ]),
    [{ id: 'a', name: 'Un', done: true }, { id: 'c', name: 'Deux', done: false }]
  );
  const many = Array.from({ length: subtasks.MAX_SUBTASKS + 1 }, (_, i) => ({ id: `s${i}`, name: 'x', done: false }));
  assert.equal(subtasks.cleanSubtasks(many).length, subtasks.MAX_SUBTASKS);
});

test('toggleSubtask flips one item and reports unknown ones', () => {
  const task = { subtasks: [{ id: 'a', name: 'Un', done: false }, { id: 'b', name: 'Deux', done: false }] };
  assert.equal(subtasks.toggleSubtask(task, 'b'), true);
  assert.deepEqual(task.subtasks.map(s => s.done), [false, true]);
  assert.equal(subtasks.toggleSubtask(task, 'b'), true);
  assert.equal(task.subtasks[1].done, false);
  assert.equal(subtasks.toggleSubtask(task, 'absente'), false);
  assert.equal(subtasks.toggleSubtask({}, 'a'), false);
});

test('subtaskProgress counts the checked items', () => {
  assert.deepEqual(subtasks.subtaskProgress([]), { done: 0, total: 0 });
  assert.deepEqual(
    subtasks.subtaskProgress([{ done: true }, { done: false }, { done: true }]),
    { done: 2, total: 3 }
  );
});
