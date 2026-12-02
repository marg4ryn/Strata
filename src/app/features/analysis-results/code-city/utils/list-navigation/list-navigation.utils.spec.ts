import { navigateList } from './list-navigation.utils';

/**
 * A field, another button and a list of items in one container, which handles the keys as the
 * search bar and the explorer do.
 */
describe('navigateList', () => {
  let container: HTMLDivElement;
  let field: HTMLInputElement;
  let other: HTMLButtonElement;
  let handled: ReturnType<typeof navigateList>[];
  let clicked: string[];

  beforeEach(() => {
    container = document.createElement('div');
    container.innerHTML = `
      <input />
      <button class="other">Clear</button>
      <ul>
        <li><button class="item">a</button></li>
        <li><button class="item">b</button></li>
        <li><button class="item">c</button></li>
      </ul>
    `;
    document.body.appendChild(container);
    field = container.querySelector('input')!;
    other = container.querySelector('.other')!;
    handled = [];
    clicked = [];
    container.addEventListener('keydown', (event) => handled.push(navigateList(event, '.item')));
    for (const item of items()) {
      item.addEventListener('click', () => clicked.push(item.textContent!));
    }
  });

  afterEach(() => {
    container.remove();
  });

  function items(): HTMLButtonElement[] {
    return Array.from(container.querySelectorAll('.item'));
  }

  function key(target: HTMLElement, name: string): KeyboardEvent {
    const event = new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true });
    target.dispatchEvent(event);
    return event;
  }

  function focused(): string | null {
    return document.activeElement?.textContent ?? null;
  }

  describe('arrows', () => {
    it('go from the field to the first item down, and to the last item up', () => {
      key(field, 'ArrowDown');
      expect(focused()).toBe('a');

      key(field, 'ArrowUp');
      expect(focused()).toBe('c');
    });

    it('move through the items, wrapping around', () => {
      key(items()[0], 'ArrowDown');
      expect(focused()).toBe('b');

      key(items()[2], 'ArrowDown');
      expect(focused()).toBe('a');

      key(items()[0], 'ArrowUp');
      expect(focused()).toBe('c');
    });

    it('are handled instead of scrolling', () => {
      const event = key(field, 'ArrowDown');

      expect(handled).toEqual(['arrow']);
      expect(event.defaultPrevented).toBe(true);
    });
  });

  describe('Enter', () => {
    it('activates the first item from the field', () => {
      const event = key(field, 'Enter');

      expect(clicked).toEqual(['a']);
      expect(handled).toEqual(['enter']);
      expect(event.defaultPrevented).toBe(true);
    });

    it('activates the item it is pressed on', () => {
      key(items()[1], 'Enter');

      expect(clicked).toEqual(['b']);
    });

    it('is left to other buttons', () => {
      const event = key(other, 'Enter');

      expect(clicked).toEqual([]);
      expect(handled).toEqual([null]);
      expect(event.defaultPrevented).toBe(false);
    });
  });

  it('ignores other keys', () => {
    const event = key(field, 'a');

    expect(handled).toEqual([null]);
    expect(event.defaultPrevented).toBe(false);
  });

  it('handles no key while the list is empty', () => {
    container.querySelector('ul')!.remove();

    const arrow = key(field, 'ArrowDown');
    const enter = key(field, 'Enter');

    expect(handled).toEqual([null, null]);
    expect(arrow.defaultPrevented).toBe(false);
    expect(enter.defaultPrevented).toBe(false);
  });
});
