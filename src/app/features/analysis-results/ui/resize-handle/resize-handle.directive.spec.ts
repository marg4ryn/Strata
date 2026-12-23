import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import type { ComponentFixture } from '@angular/core/testing';

import { ResizeHandleDirective } from './resize-handle.directive';
import type { ResizeHandleOrientation } from './resize-handle.directive';

@Component({
  imports: [ResizeHandleDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div
    appResizeHandle
    [orientation]="orientation()"
    [(value)]="value"
    [min]="100"
    [max]="500"
    [defaultValue]="300"
    [step]="20"
    [pixelsPerUnit]="pixelsPerUnit()"
  ></div>`,
})
class HostComponent {
  readonly orientation = signal<ResizeHandleOrientation>('vertical');
  readonly value = signal(300);
  readonly pixelsPerUnit = signal(1);
}

describe('ResizeHandleDirective', () => {
  let fixture: ComponentFixture<HostComponent>;
  let host: HostComponent;

  beforeEach(() => {
    fixture = TestBed.createComponent(HostComponent);
    host = fixture.componentInstance;
    fixture.detectChanges();
  });

  function handle(): HTMLElement {
    return fixture.nativeElement.querySelector('[appResizeHandle]');
  }

  function pointer(type: string, at: number, button = 0): void {
    const init = { clientX: at, clientY: at, button, pointerId: 1, bubbles: true };
    handle().dispatchEvent(new PointerEvent(type, init));
    fixture.detectChanges();
  }

  function key(name: string): KeyboardEvent {
    const event = new KeyboardEvent('keydown', { key: name, cancelable: true });
    handle().dispatchEvent(event);
    fixture.detectChanges();
    return event;
  }

  it('is a focusable separator with its value', () => {
    expect(handle().getAttribute('role')).toBe('separator');
    expect(handle().getAttribute('tabindex')).toBe('0');
    expect(handle().getAttribute('aria-orientation')).toBe('vertical');
    expect(handle().getAttribute('aria-valuenow')).toBe('300');
    expect(handle().getAttribute('aria-valuemin')).toBe('100');
    expect(handle().getAttribute('aria-valuemax')).toBe('500');
  });

  it('follows the pointer while dragged, within its limits', () => {
    pointer('pointerdown', 50);
    expect(handle().classList).toContain('resize-handle--dragging');

    pointer('pointermove', 90);
    expect(host.value()).toBe(340);

    pointer('pointermove', 1000);
    expect(host.value()).toBe(500);

    pointer('pointerup', 1000);
    expect(handle().classList).not.toContain('resize-handle--dragging');

    pointer('pointermove', 0);
    expect(host.value()).toBe(500);
  });

  it('turns the pointer moves into units of the value', () => {
    host.orientation.set('horizontal');
    host.pixelsPerUnit.set(4);
    fixture.detectChanges();

    pointer('pointerdown', 0);
    pointer('pointermove', -80);

    expect(host.value()).toBe(280);
  });

  it('ignores a pointer let go over it without a drag', () => {
    pointer('pointerup', 90);

    expect(host.value()).toBe(300);
    expect(handle().classList).not.toContain('resize-handle--dragging');
  });

  it('is not dragged with another button than the main one', () => {
    pointer('pointerdown', 0, 2);
    pointer('pointermove', 100);

    expect(host.value()).toBe(300);
  });

  it('moves with the arrow keys of its orientation', () => {
    expect(key('ArrowRight').defaultPrevented).toBe(true);
    expect(host.value()).toBe(320);
    key('ArrowLeft');
    key('ArrowLeft');
    expect(host.value()).toBe(280);

    expect(key('ArrowDown').defaultPrevented).toBe(false);
    expect(host.value()).toBe(280);

    host.orientation.set('horizontal');
    fixture.detectChanges();
    key('ArrowDown');
    expect(host.value()).toBe(300);
  });

  it('goes to its limits with Home and End, and back to its default with Enter', () => {
    key('Home');
    expect(host.value()).toBe(100);
    key('End');
    expect(host.value()).toBe(500);
    key('Enter');
    expect(host.value()).toBe(300);
  });

  it('goes back to its default with a double click', () => {
    host.value.set(450);
    fixture.detectChanges();

    handle().dispatchEvent(new MouseEvent('dblclick'));

    expect(host.value()).toBe(300);
  });
});
