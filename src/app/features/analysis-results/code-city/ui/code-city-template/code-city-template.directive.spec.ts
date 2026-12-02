import { Component, inject, signal } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { TestBed } from '@angular/core/testing';
import type { ComponentFixture } from '@angular/core/testing';

import { CodeCityStateService } from '../../data-access/code-city-state/code-city-state.service';
import { CodeCityTemplateDirective } from './code-city-template.directive';

/** Like the Code City Shell: a page's template is shown in the shell's sidebar. */
@Component({
  imports: [CodeCityTemplateDirective, NgTemplateOutlet],
  providers: [CodeCityStateService],
  template: `
    <aside><ng-container [ngTemplateOutlet]="state.template()" /></aside>
    @if (pageShown()) {
      <ng-template shellTemplate>Hotspot list</ng-template>
    }
  `,
})
class ShellComponent {
  readonly state = inject(CodeCityStateService);
  readonly pageShown = signal(true);
}

describe('CodeCityTemplateDirective', () => {
  let fixture: ComponentFixture<ShellComponent>;

  beforeEach(() => {
    fixture = TestBed.createComponent(ShellComponent);
  });

  function sidebar(): string {
    fixture.detectChanges();
    return fixture.nativeElement.querySelector('aside')!.textContent!.trim();
  }

  it('shows the template of the page in the sidebar of the shell', () => {
    expect(sidebar()).toBe('Hotspot list');
  });

  it('empties the sidebar when the page is left', () => {
    sidebar();

    fixture.componentInstance.pageShown.set(false);

    expect(sidebar()).toBe('');
    expect(fixture.componentInstance.state.template()).toBeNull();
  });
});
