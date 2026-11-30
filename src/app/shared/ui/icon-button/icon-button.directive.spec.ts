import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { IconButtonDirective } from './icon-button.directive';
import type { IconButtonSize, IconButtonVariant } from './icon-button.directive';

const VARIANTS: IconButtonVariant[] = ['close', 'delete'];
const SIZES: IconButtonSize[] = ['sm', 'lg', 'text'];

@Component({
  template: `<button [iconBtn]="variant()" [size]="size()" class="own-class">x</button>`,
  imports: [IconButtonDirective],
})
class BoundHostComponent {
  readonly variant = signal<IconButtonVariant>('close');
  readonly size = signal<IconButtonSize>('sm');
}

@Component({
  template: `<button iconBtn>x</button>`,
  imports: [IconButtonDirective],
})
class DefaultHostComponent {}

@Component({
  template: `<button iconBtn="delete" size="lg">x</button>`,
  imports: [IconButtonDirective],
})
class StaticHostComponent {}

function render<T>(host: new () => T) {
  const fixture = TestBed.createComponent(host);
  fixture.detectChanges();

  return { fixture, button: fixture.nativeElement.querySelector('button') as HTMLButtonElement };
}

function expectClasses(
  button: HTMLButtonElement,
  variant: IconButtonVariant,
  size: IconButtonSize,
): void {
  expect(button.classList).toContain('icon-btn');

  for (const v of VARIANTS) {
    expect(button.classList.contains(`icon-btn--${v}`)).toBe(v === variant);
  }
  for (const s of SIZES) {
    expect(button.classList.contains(`icon-btn--${s}`)).toBe(s === size);
  }
}

describe('IconButtonDirective', () => {
  it('defaults to a small close button', () => {
    const { button } = render(DefaultHostComponent);

    expectClasses(button, 'close', 'sm');
  });

  it('applies a variant and size given as static attribute values', () => {
    const { button } = render(StaticHostComponent);

    expectClasses(button, 'delete', 'lg');
  });

  it('updates the classes when the bindings change', () => {
    const { fixture, button } = render(BoundHostComponent);

    for (const [variant, size] of [
      ['delete', 'lg'],
      ['close', 'lg'],
      ['delete', 'sm'],
      ['close', 'text'],
    ] as const) {
      fixture.componentInstance.variant.set(variant);
      fixture.componentInstance.size.set(size);
      fixture.detectChanges();

      expectClasses(button, variant, size);
    }
  });

  it("keeps the element's own classes", () => {
    const { button } = render(BoundHostComponent);

    expect(button.classList).toContain('own-class');
  });
});
