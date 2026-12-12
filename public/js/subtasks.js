/**
 * Checklist items (sub-tasks) of a task: pure helpers, without DOM access.
 * A task's `subtasks` is an array of `{ id, name, done }`, in display order.
 */

/** Same limits as the server (src/domain/validation.js). */
export const MAX_SUBTASKS = 30;
export const SUBTASK_NAME_MAX_LENGTH = 120;

/**
 * @typedef {{ id: string, name: string, done: boolean }} Subtask
 */

/**
 * Sub-tasks of a task, whatever it carries (older tasks have none).
 * @param {{ subtasks?: unknown }} task
 * @returns {Subtask[]}
 */
export const subtasksOf = task => (Array.isArray(task?.subtasks) ? task.subtasks : []);

/**
 * Appends an item unless its name is blank or the checklist is full.
 * @param {Subtask[]} subtasks
 * @param {string} name
 * @param {() => string} createId
 * @returns {Subtask[]} A new array, or the same one when nothing was added.
 */
export function addSubtask(subtasks, name, createId) {
  const clean = String(name ?? '').trim().slice(0, SUBTASK_NAME_MAX_LENGTH);
  if (!clean || subtasks.length >= MAX_SUBTASKS) return subtasks;
  return [...subtasks, { id: createId(), name: clean, done: false }];
}

/**
 * Trims the names and drops blank items, as before saving the form.
 * @param {Subtask[]} subtasks
 * @returns {Subtask[]}
 */
export const cleanSubtasks = subtasks => subtasks
  .map(item => ({ ...item, name: String(item.name ?? '').trim().slice(0, SUBTASK_NAME_MAX_LENGTH) }))
  .filter(item => item.name)
  .slice(0, MAX_SUBTASKS);

/**
 * Checks or unchecks one item of a task.
 * @returns {boolean} `false` when the task has no such item.
 */
export function toggleSubtask(task, subtaskId) {
  const item = subtasksOf(task).find(s => s.id === subtaskId);
  if (!item) return false;
  item.done = !item.done;
  return true;
}

/**
 * Number of checked items and total, for the "2/5" badge.
 * @param {Subtask[]} subtasks
 */
export function subtaskProgress(subtasks) {
  return { done: subtasks.filter(s => s.done).length, total: subtasks.length };
}
