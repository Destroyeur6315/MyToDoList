/**
 * HTML builders for the dynamic parts of the page. Every function is pure:
 * it returns a string and never touches the DOM. User text is always passed
 * through `escapeHtml`.
 *
 * Interactive elements carry `data-action` (+ `data-id`) attributes; clicks
 * are handled by a single delegated listener in actions.js.
 */

import { criticalityOf, durationOf, TAB_NAME_MAX_LENGTH } from '../constants.js';
import {
  findList, findTab, isListMasked, isManuallyOrdered, isQuickWin, listsOfTab, listStats, state, tasksOf, visibleTasks
} from '../state.js';
import { subtaskProgress, subtasksOf } from '../subtasks.js';
import { escapeHtml, formatDate, plural } from '../utils.js';
import { ICONS, svgIcon } from './icons.js';

/**
 * Scrollable box around the tasks of a list: long lists scroll inside their
 * card instead of stretching the page (styles: `.task-scroll` in
 * styles/main.css). `data-task-scroll` lets the renderer keep the scroll
 * position when the card is re-rendered.
 * @param {string} listId
 * @param {string} rows `<li>` elements.
 * @param {string} [extraClasses]
 */
const taskScroller = (listId, rows, extraClasses = '') =>
  `<div class="task-scroll -mx-2 ${extraClasses}" data-task-scroll="${escapeHtml(listId)}">`
  + `<ul class="divide-y divide-line/60">${rows}</ul></div>`;

/** Extra class that blurs the text of a masked list. */
const maskClass = listId => (isListMasked(listId) ? ' masked-text' : '');

/**
 * Small square icon button used in list and task headers.
 * @param {{ action: string, id: string, label: string, icon: string,
 *   danger?: boolean, pressed?: boolean }} options
 */
function iconButton({ action, id, label, icon, danger = false, pressed }) {
  const hover = danger ? 'hover:bg-rose-500/10 hover:text-rose-600' : 'hover:bg-surface2 hover:text-ink';
  const color = pressed ? 'text-ink' : 'text-muted';
  const pressedAttr = pressed === undefined ? '' : ` aria-pressed="${pressed}"`;
  return `<button type="button" data-action="${action}" data-id="${escapeHtml(id)}" aria-label="${label}" title="${label}"${pressedAttr}`
    + ` class="grid h-7 w-7 place-items-center rounded-lg ${color} transition ${hover}">${svgIcon(icon, 14)}</button>`;
}

/* ───────── Tabs ───────── */

/**
 * Tab of the header. The selected tab gets a grey background that touches
 * the header's bottom border.
 * @param {import('../state.js').Tab} tab
 * @param {boolean} selected
 */
export function tabButton(tab, selected) {
  const tone = selected ? 'bg-surface2 text-ink' : 'text-muted hover:bg-surface2/60 hover:text-ink';
  const name = escapeHtml(tab.name);
  return `<button type="button" data-action="tab" data-id="${escapeHtml(tab.id)}" title="${name}"`
    + ` aria-current="${selected ? 'page' : 'false'}"`
    + ` class="h-9 max-w-[9.5rem] shrink-0 truncate rounded-t-lg px-3 text-[13px] font-medium transition sm:max-w-[14rem] ${tone}">`
    + `${name}</button>`;
}

/** Square button of the tab manager (move / delete), disabled when the action is impossible. */
function managerButton({ action, id, label, icon, offset, disabled, danger = false }) {
  const hover = danger ? 'hover:bg-rose-500/10 hover:text-rose-600' : 'hover:bg-surface2 hover:text-ink';
  const offsetAttr = offset === undefined ? '' : ` data-offset="${offset}"`;
  return `<button type="button" data-action="${action}" data-id="${escapeHtml(id)}"${offsetAttr}`
    + ` aria-label="${label}" title="${label}"${disabled ? ' disabled' : ''}`
    + ` class="grid h-9 w-9 shrink-0 place-items-center rounded-lg text-muted transition ${hover} disabled:pointer-events-none disabled:opacity-30">`
    + `${svgIcon(icon, 16)}</button>`;
}

/**
 * Row of the tab manager: editable name, list count, move and delete buttons.
 * @param {import('../state.js').Tab} tab
 * @param {number} index Position from the left (0-based).
 */
export function tabManagerRow(tab, index) {
  const count = state.tabs.length;
  const lists = listsOfTab(tab.id).length;
  const id = escapeHtml(tab.id);
  return '<li class="flex items-center gap-1 rounded-xl border border-line bg-canvas p-1 pl-2">'
    + `<span class="w-5 shrink-0 text-center tabular text-[12px] font-medium text-muted">${index + 1}</span>`
    + '<div class="min-w-0 flex-1">'
    + `<input data-action="rename-tab" data-id="${id}" value="${escapeHtml(tab.name)}" maxlength="${TAB_NAME_MAX_LENGTH}"`
    + ` aria-label="Nom de l’onglet ${index + 1}" autocomplete="off"`
    + ' class="h-8 w-full rounded-lg border border-transparent bg-transparent px-2 text-[14px] font-medium transition hover:border-line focus:border-accent focus:bg-surface">'
    + `<p class="px-2 text-[11.5px] text-muted">${plural(lists, 'liste')}</p>`
    + '</div>'
    + managerButton({ action: 'move-tab', id: tab.id, offset: -1, label: 'Déplacer vers la gauche', icon: ICONS.chevronUp, disabled: index === 0 })
    + managerButton({ action: 'move-tab', id: tab.id, offset: 1, label: 'Déplacer vers la droite', icon: ICONS.chevronDown, disabled: index === count - 1 })
    + managerButton({
      action: 'del-tab', id: tab.id, icon: ICONS.trash, danger: true, disabled: count === 1,
      label: count === 1 ? 'Impossible de supprimer le dernier onglet' : 'Supprimer l’onglet'
    })
    + '</li>';
}

/* ───────── Task pieces ───────── */

/** Criticality and duration badges. */
function taskChips(task) {
  const criticality = criticalityOf(task.criticality);
  return `<span class="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] font-medium ring-1 ring-inset ${criticality.chip}">`
    + `<span class="h-1.5 w-1.5 rounded-full ${criticality.dot}"></span>${criticality.label}</span>`
    + '<span class="inline-flex items-center rounded-md bg-surface2 px-1.5 py-0.5 text-[11px] font-medium text-muted">'
    + `${durationOf(task.duration).short}</span>`;
}

/** "2/5" badge: checked sub-tasks out of all of them. */
function subtaskChip(task) {
  const { done, total } = subtaskProgress(subtasksOf(task));
  if (!total) return '';
  const tone = done === total ? 'bg-ok/15 text-ink' : 'bg-surface2 text-muted';
  return `<span class="inline-flex items-center gap-0.5 rounded-md px-1.5 py-0.5 text-[11px] font-medium tabular ${tone}"`
    + ` title="Sous-tâches terminées">${svgIcon(ICONS.check, 10)}${done}/${total}</span>`;
}

/**
 * Bullet list of the sub-tasks under a task. Each bullet is a small checkbox,
 * except on finished or archived tasks, which only show the items.
 * @param {import('../state.js').Task} task
 * @param {boolean} interactive
 */
function subtaskList(task, interactive) {
  const items = subtasksOf(task);
  if (!items.length) return '';
  const taskId = escapeHtml(task.id);
  const rows = items.map(item => {
    const name = escapeHtml(item.name);
    const text = `<span class="min-w-0 break-words${item.done ? ' text-muted line-through' : ''}">${name}</span>`;
    const box = `subtask-box${item.done ? ' subtask-box-done' : ''}`;
    if (!interactive) {
      return `<li class="flex items-start gap-1.5"><span class="${box}" aria-hidden="true">`
        + `${item.done ? svgIcon(ICONS.check, 9) : ''}</span>${text}</li>`;
    }
    const label = item.done ? `Décocher « ${name} »` : `Cocher « ${name} »`;
    return '<li class="flex items-start gap-1.5">'
      + `<button type="button" data-action="toggle-subtask" data-id="${taskId}" data-subtask-id="${escapeHtml(item.id)}"`
      + ` role="checkbox" aria-checked="${item.done}" aria-label="${label}" class="${box}">`
      + `${item.done ? svgIcon(ICONS.check, 9) : ''}</button>${text}</li>`;
  }).join('');
  return `<ul class="mt-1 space-y-0.5 text-[12.5px] leading-snug${maskClass(task.listId)}" data-subtasks="${taskId}">${rows}</ul>`;
}

/** Round checkbox that toggles a task between done and not done. */
function doneToggle(task) {
  const id = escapeHtml(task.id);
  if (task.status === 'done') {
    return `<button type="button" data-action="toggle-done" data-id="${id}" aria-label="Rouvrir la tâche"`
      + ' class="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full bg-ok text-white transition">'
      + `${svgIcon(ICONS.check, 12)}</button>`;
  }
  const border = task.status === 'doing' ? 'border-accent' : 'border-line';
  return `<button type="button" data-action="toggle-done" data-id="${id}" aria-label="Marquer comme terminée"`
    + ` class="mt-0.5 h-5 w-5 shrink-0 rounded-full border-2 transition hover:border-ok ${border}"></button>`;
}

/** "Démarrer / En cours" pill. */
function progressToggle(task) {
  const active = task.status === 'doing';
  const label = active ? 'Retirer le statut en cours' : 'Mettre en cours';
  return `<button type="button" data-action="toggle-progress" data-id="${escapeHtml(task.id)}" aria-pressed="${active}"`
    + ` aria-label="${label}" class="progress-toggle"><span class="progress-dot"></span>${active ? 'En cours' : 'Démarrer'}</button>`;
}

const quickWinBadge = () =>
  '<span class="inline-flex items-center gap-0.5 rounded-md bg-accent/20 px-1.5 py-0.5 text-[11px] font-semibold text-ink">'
  + `${svgIcon(ICONS.bolt, 10)}quick win</span>`;

/** Grip that drags a task, or moves it with the arrow keys once focused (see drag.js and actions.js). */
const dragHandle = task =>
  `<button type="button" data-drag-handle data-id="${escapeHtml(task.id)}" class="drag-handle"`
  + ' aria-label="Déplacer la tâche : glisser, ou flèches du clavier" title="Déplacer la tâche">'
  + `${svgIcon(ICONS.grip, 14)}</button>`;

/**
 * One task line.
 * @param {import('../state.js').Task} task
 * @param {boolean} readOnly History mode: no actions, checked icon only.
 */
export function taskRow(task, readOnly = false) {
  const done = task.status === 'done';
  const open = !done && !readOnly;

  let tone;
  if (readOnly) tone = 'opacity-70';
  else if (done) tone = 'opacity-40';
  else if (task.status === 'doing') tone = 'task-in-progress';
  else tone = 'hover:bg-surface2/60';

  const checkbox = readOnly
    ? `<span class="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full bg-ok/80 text-white">${svgIcon(ICONS.check, 12)}</span>`
    : doneToggle(task);

  const description = task.description
    ? `<p data-action="toggle-desc" class="mt-0.5 line-clamp-2 cursor-pointer text-[12.5px] leading-snug text-muted${maskClass(task.listId)}">`
      + `${escapeHtml(task.description)}</p>`
    : '';

  const actions = readOnly ? '' :
    '<div class="flex shrink-0 items-start gap-0.5 opacity-60 transition group-hover:opacity-100">'
    + iconButton({ action: 'edit-task', id: task.id, label: 'Modifier la tâche', icon: ICONS.edit })
    + iconButton({ action: 'del-task', id: task.id, label: 'Supprimer la tâche', icon: ICONS.trash, danger: true })
    + '</div>';

  const draggable = readOnly ? '' : ` data-task-id="${escapeHtml(task.id)}" data-done="${done}"`;

  return `<li${draggable} class="group relative flex gap-2.5 rounded-xl px-2 py-2 transition ${tone}">`
    + (readOnly ? '' : dragHandle(task))
    + checkbox
    + '<div class="min-w-0 flex-1">'
    + `<p class="text-[14px] font-medium leading-snug${done ? ' line-through' : ''}${maskClass(task.listId)}">${escapeHtml(task.name)}</p>`
    + description
    + subtaskList(task, open)
    + '<div class="mt-1.5 flex flex-wrap items-center gap-1">'
    + taskChips(task)
    + subtaskChip(task)
    + (open ? progressToggle(task) : '')
    + (open && isQuickWin(task) ? quickWinBadge() : '')
    + '</div>'
    + '</div>'
    + actions
    + '</li>';
}

/* ───────── Board ───────── */

/** Card of the "À faire maintenant" banner. */
export function quickWinCard({ task, score }) {
  const list = findList(task.listId);
  const background = task.status === 'doing' ? 'task-in-progress' : 'bg-surface hover:bg-surface2';
  return `<div class="group flex w-full items-start gap-3 rounded-xl p-3 text-left shadow-xs transition ${background}">`
    + `<button type="button" data-action="toggle-done" data-id="${escapeHtml(task.id)}" aria-label="Terminer la tâche" title="Terminer la tâche"`
    + ' class="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full border-2 border-accent/40 transition hover:border-ok hover:bg-ok/15"></button>'
    + '<div class="min-w-0 flex-1">'
    + `<p class="text-[14px] font-semibold leading-snug text-ink${maskClass(task.listId)}">${escapeHtml(task.name)}</p>`
    + '<div class="mt-1.5 flex flex-wrap items-center gap-1">'
    + taskChips(task)
    + `<span class="inline-flex items-center rounded-md bg-surface2 px-1.5 py-0.5 text-[11px] font-medium text-muted${maskClass(task.listId)}">`
    + `${escapeHtml(list ? list.name : '')}</span>`
    + progressToggle(task)
    + '</div>'
    + '</div>'
    + `<span class="tabular shrink-0 rounded-md bg-accent/10 px-1.5 py-0.5 font-display text-[12px] font-semibold text-accent">${score}</span>`
    + '</div>';
}

/**
 * Card of an active list with its filtered tasks.
 * @param {import('../state.js').List} list
 * @param {boolean} [animate=true] Fade in (disabled for in-place refreshes).
 */
export function listCard(list, animate = true) {
  const stats = listStats(list.id);
  const visible = visibleTasks(list.id);
  const filteredOut = stats.total - visible.length;
  const masked = isListMasked(list.id);

  let body;
  if (!stats.total) {
    body = '<p class="px-2 py-4 text-[13px] text-muted">Liste vide. Ajoutez la première tâche pour lancer le mouvement.</p>';
  } else if (!visible.length) {
    body = '<p class="px-2 py-4 text-[13px] text-muted">Aucune tâche ne correspond au filtre.</p>';
  } else {
    body = taskScroller(list.id, visible.map(t => taskRow(t)).join(''));
  }

  let summary = `${stats.done}/${stats.total} terminées`;
  if (stats.doing) summary += ` · ${stats.doing} en cours`;
  if (filteredOut > 0) summary += ` · ${filteredOut} masquée${filteredOut > 1 ? 's' : ''}`;

  const footer = stats.complete
    ? '<label class="mt-3 flex cursor-pointer items-center gap-2.5 rounded-xl border border-ok/30 bg-ok/10 px-3 py-2.5 text-[13px] font-medium">'
      + `<input type="checkbox" data-action="archive" data-id="${escapeHtml(list.id)}" class="h-4 w-4 shrink-0" style="accent-color:rgb(var(--ok))">`
      + '<span>Liste terminée — la ranger dans l\'historique</span></label>'
    : `<button type="button" data-action="new-task" data-id="${escapeHtml(list.id)}"`
      + ' class="mt-3 inline-flex h-9 items-center justify-center gap-1.5 rounded-xl border border-dashed border-line text-[13px] font-medium text-muted transition hover:border-accent hover:text-ink">'
      + `${svgIcon(ICONS.plus, 14)}Ajouter une tâche</button>`;

  const skin = stats.complete ? 'bg-surface2 border-line' : 'bg-surface border-line';
  return `<article id="list-${escapeHtml(list.id)}" data-list-card="${escapeHtml(list.id)}" class="${animate ? 'fade-in ' : ''}flex flex-col rounded-xl2 border p-4 transition ${skin}">`
    + '<div class="flex items-start gap-2">'
    + `<button type="button" data-list-drag-handle data-id="${escapeHtml(list.id)}" class="drag-handle"`
    + ` aria-label="Déplacer la liste « ${escapeHtml(list.name)} » avec les flèches du clavier" title="Déplacer la liste">`
    + `${svgIcon(ICONS.grip, 16)}</button>`
    + '<div class="min-w-0 flex-1">'
    + `<h3 class="font-display text-[15px] font-semibold leading-snug${stats.complete ? ' text-muted' : ''}${maskClass(list.id)}">${escapeHtml(list.name)}</h3>`
    + `<p class="mt-0.5 tabular text-[12px] text-muted">${summary}</p>`
    + '</div>'
    + (isManuallyOrdered(list.id)
      ? iconButton({ action: 'auto-sort', id: list.id, label: 'Rétablir le tri automatique', icon: ICONS.sort })
      : '')
    + iconButton({
      action: 'mask-list', id: list.id, pressed: masked,
      label: masked ? 'Afficher le texte de la liste' : 'Masquer le texte de la liste',
      icon: masked ? ICONS.eyeOff : ICONS.eye
    })
    + iconButton({ action: 'edit-list', id: list.id, label: 'Modifier la liste', icon: ICONS.edit })
    + iconButton({ action: 'del-list', id: list.id, label: 'Supprimer la liste', icon: ICONS.trash, danger: true })
    + '</div>'
    + '<div class="mt-3 h-1 w-full overflow-hidden rounded-full bg-line">'
    + `<div class="h-full rounded-full ${stats.complete ? 'bg-ok' : 'bg-accent'}" style="width:${stats.percent}%;transition:width .4s ease"></div></div>`
    + `<div class="mt-2 flex-1">${body}</div>`
    + footer
    + '</article>';
}

/* ───────── History ───────── */

/** "Perso · " prefix naming the list's tab, only useful with several tabs. */
function historyTabLabel(list) {
  const tab = state.tabs.length > 1 && findTab(list.tabId);
  return tab ? `<span class="font-medium text-ink/70">${escapeHtml(tab.name)}</span> · ` : '';
}

/** Card of an archived list. */
export function historyCard(list) {
  const tasks = tasksOf(list.id);
  return '<article class="fade-in flex flex-col rounded-xl2 border border-line bg-surface2 p-4">'
    + '<div class="flex items-start gap-2"><div class="min-w-0 flex-1">'
    + `<h3 class="font-display text-[15px] font-semibold leading-snug${maskClass(list.id)}">${escapeHtml(list.name)}</h3>`
    + `<p class="mt-0.5 text-[12px] text-muted">${historyTabLabel(list)}${plural(tasks.length, 'tâche')} · rangée le ${formatDate(list.archivedAt || Date.now())}</p>`
    + '</div></div>'
    + taskScroller(list.id, tasks.map(t => taskRow(t, true)).join(''), 'mt-2 flex-1')
    + '<div class="mt-3 flex gap-2">'
    + `<button type="button" data-action="restore" data-id="${escapeHtml(list.id)}"`
    + ' class="inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-xl border border-line bg-surface text-[13px] font-medium transition hover:border-accent">'
    + `${svgIcon(ICONS.undo, 14)}Restaurer</button>`
    + `<button type="button" data-action="purge" data-id="${escapeHtml(list.id)}" aria-label="Supprimer définitivement"`
    + ' class="grid h-9 w-9 place-items-center rounded-xl border border-line bg-surface text-muted transition hover:bg-rose-500/10 hover:text-rose-600">'
    + `${svgIcon(ICONS.trash, 14)}</button>`
    + '</div></article>';
}
