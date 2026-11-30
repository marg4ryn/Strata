import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { ButtonDirective } from './button.directive';
import type { ButtonVariant } from './button.directive';

const VARIANTS: ButtonVariant[] = ['primary', 'secondary', 'danger'];

@Component({
  template: `<button [btn]="variant()">Click</button>`,
  imports: [ButtonDirective],
})
class BoundVariantHostComponent {
  readonly variant = signal<ButtonVariant>('primary');
}

@Component({
  template: `<button btn="danger">Click</button>`,
  imports: [ButtonDirective],
})
class StaticVariantHostComponent {}

function render<T>(host: new () => T) {
  const fixture = TestBed.createComponent(host);
  fixture.detectChanges();

  return { fixture, button: fixture.nativeElement.querySelector('button') as HTMLButtonElement };
}

function expectVariant(button: HTMLButtonElement, active: ButtonVariant): void {
  expect(button.classList).toContain('btn');

  for (const variant of VARIANTS) {
    expect(button.classList.contains(`btn--${variant}`)).toBe(variant === active);
  }
}

describe('ButtonDirective', () => {
  it('applies a variant given as a static attribute value', () => {
    const { button } = render(StaticVariantHostComponent);

    expectVariant(button, 'danger');
  });

  it.each(VARIANTS)('applies the %s variant from a binding', (variant) => {
    const { fixture, button } = render(BoundVariantHostComponent);

    fixture.componentInstance.variant.set(variant);
    fixture.detectChanges();

    expectVariant(button, variant);
  });

  it('replaces the variant class when the binding changes', () => {
    const { fixture, button } = render(BoundVariantHostComponent);

    for (const variant of ['danger', 'secondary', 'primary'] as const) {
      fixture.componentInstance.variant.set(variant);
      fixture.detectChanges();

      expectVariant(button, variant);
    }
  });
});
