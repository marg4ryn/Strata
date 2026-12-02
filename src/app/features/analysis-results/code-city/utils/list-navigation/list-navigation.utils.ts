/**
 * Keyboard navigation in a list of buttons under a search field, handled on the element that
 * holds both:
 *
 * - the arrows move the focus through the items, wrapping around; from the field, down goes to
 *   the first item and up to the last;
 * - Enter in the field activates the first item, and on an item activates that item.
 *
 * Returns which key was handled, and prevents its default action, or null for any other key or
 * when the list is empty.
 */
export function navigateList(event: KeyboardEvent, itemSelector: string): 'arrow' | 'enter' | null {
  const container = event.currentTarget as HTMLElement;
  const target = event.target as HTMLElement;
  const items = Array.from(container.querySelectorAll<HTMLElement>(itemSelector));
  if (items.length === 0) return null;

  const focusedItem = target.closest<HTMLElement>(itemSelector);

  if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
    event.preventDefault();
    const step = event.key === 'ArrowDown' ? 1 : -1;
    const index = focusedItem ? items.indexOf(focusedItem) : -1;
    const next =
      index < 0 ? (step > 0 ? 0 : items.length - 1) : (index + step + items.length) % items.length;
    items[next].focus();
    return 'arrow';
  }

  if (event.key === 'Enter') {
    const item = focusedItem ?? (target instanceof HTMLInputElement ? items[0] : null);
    if (item) {
      event.preventDefault();
      item.click();
      return 'enter';
    }
  }

  return null;
}
