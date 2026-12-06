/**
 * Pure helpers for moving active lists within their tab's display order.
 */

/**
 * Moves a list to index `to` among the active lists of the tab. Lists in
 * other tabs and archived lists keep their slots in the board snapshot.
 */
export function reorderLists(lists, tabId, id, to) {
  const isActive = list => list.tabId === tabId && !list.archived;
  const active = lists.filter(isActive);
  const from = active.findIndex(list => list.id === id);
  if (!Number.isInteger(to) || !active[to] || from < 0 || from === to) return lists;

  const [list] = active.splice(from, 1);
  active.splice(to, 0, list);
  let index = 0;
  return lists.map(item => isActive(item) ? active[index++] : item);
}

/**
 * Uses the nearest card, including when the pointer is in the grid gap.
 * The first two cards share a top edge when the grid has multiple columns.
 */
export function listDropTarget(rects, from, x, y) {
  if (rects.length < 2 || from < 0 || from >= rects.length) return null;

  const horizontal = rects[0].top === rects[1].top;
  let anchor = 0;
  let nearest = Infinity;
  rects.forEach(({ left, top, width, height }, index) => {
    const distance = Math.hypot(
      Math.max(left - x, x - left - width, 0),
      Math.max(top - y, y - top - height, 0)
    );
    if (distance < nearest) {
      anchor = index;
      nearest = distance;
    }
  });
  if (anchor === from) return null;

  const { left, top, width, height } = rects[anchor];
  const after = horizontal ? x >= left + width / 2 : y >= top + height / 2;
  const index = anchor + Number(after) - Number(from < anchor);
  if (index === from) return null;

  const side = horizontal ? (after ? 'right' : 'left') : (after ? 'bottom' : 'top');
  return { anchor, index, side };
}
