import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { listHover } from './list-hover.utils';

describe('listHover', () => {
  const hovered = signal<string | null>(null);
  const shown = signal<readonly string[]>(['/a', '/b']);

  beforeEach(() => {
    hovered.set(null);
    shown.set(['/a', '/b']);
  });

  function create() {
    const hover = TestBed.runInInjectionContext(() => listHover(hovered, shown));
    TestBed.tick();
    return hover;
  }

  /** Changes the items the list shows and lets the effect react. */
  function show(paths: string[]): void {
    shown.set(paths);
    TestBed.tick();
  }

  it('hovers the item the pointer or the focus enters', () => {
    const hover = create();

    hover.enter('/a');

    expect(hovered()).toBe('/a');
  });

  it('stops hovering the item the pointer or the focus leaves', () => {
    const hover = create();
    hover.enter('/a');

    hover.leave('/a');

    expect(hovered()).toBeNull();
  });

  it('ignores leaving an item it does not hover', () => {
    const hover = create();
    hover.enter('/b');

    hover.leave('/a');

    expect(hovered()).toBe('/b');
  });

  it('keeps a hover set elsewhere, such as in the city, when an item is left', () => {
    const hover = create();
    hover.enter('/a');
    hovered.set('/elsewhere');

    hover.leave('/a');

    expect(hovered()).toBe('/elsewhere');
  });

  it('stops hovering an item that is no longer shown', () => {
    const hover = create();
    hover.enter('/a');

    show(['/b']);

    expect(hovered()).toBeNull();
  });

  it('keeps hovering an item that is still shown', () => {
    const hover = create();
    hover.enter('/a');

    show(['/a']);

    expect(hovered()).toBe('/a');
  });

  it('keeps a hover set elsewhere when its own item is no longer shown', () => {
    const hover = create();
    hover.enter('/a');
    hovered.set('/elsewhere');

    show([]);

    expect(hovered()).toBe('/elsewhere');
  });

  it('leaves the hover alone when the items change and it hovers none of them', () => {
    create();
    hovered.set('/elsewhere');

    show([]);

    expect(hovered()).toBe('/elsewhere');
  });

  it('forgets a removed item, so leaving it later does not end another hover', () => {
    const hover = create();
    hover.enter('/a');
    show(['/b']);

    hover.enter('/b');
    hover.leave('/a');

    expect(hovered()).toBe('/b');
  });
});
