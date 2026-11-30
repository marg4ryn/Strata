import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { NavLinkDirective } from './nav-link.directive';
import type { NavLinkTone } from './nav-link.directive';

@Component({
  template: `
    <a navLink href="/a">Link</a>
    <button navLink="muted" active class="own-class">Button</button>
  `,
  imports: [NavLinkDirective],
})
class StaticHostComponent {}

@Component({
  template: `<a [navLink]="tone()" [active]="active()" href="/a">Link</a>`,
  imports: [NavLinkDirective],
})
class BoundHostComponent {
  readonly tone = signal<NavLinkTone>('default');
  readonly active = signal(false);
}

function render<T>(host: new () => T) {
  const fixture = TestBed.createComponent(host);
  fixture.detectChanges();

  return { fixture, element: fixture.nativeElement as HTMLElement };
}

describe('NavLinkDirective', () => {
  it('styles a bare link in the default tone, not active', () => {
    const { element } = render(StaticHostComponent);
    const link = element.querySelector('a')!;

    expect([...link.classList]).toEqual(['nav-link']);
  });

  it('applies static tone and active attributes to a button and keeps its own classes', () => {
    const { element } = render(StaticHostComponent);
    const button = element.querySelector('button')!;

    expect([...button.classList].sort()).toEqual(
      ['nav-link', 'nav-link--active', 'nav-link--muted', 'own-class'].sort(),
    );
  });

  it('updates the classes when the bindings change', () => {
    const { fixture, element } = render(BoundHostComponent);
    const link = element.querySelector('a')!;

    fixture.componentInstance.tone.set('muted');
    fixture.componentInstance.active.set(true);
    fixture.detectChanges();
    expect([...link.classList].sort()).toEqual(['nav-link', 'nav-link--active', 'nav-link--muted']);

    fixture.componentInstance.tone.set('default');
    fixture.componentInstance.active.set(false);
    fixture.detectChanges();
    expect([...link.classList]).toEqual(['nav-link']);
  });
});
