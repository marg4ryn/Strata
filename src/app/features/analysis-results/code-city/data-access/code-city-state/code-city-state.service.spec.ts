import { Component, inject } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { CodeCityStateService } from './code-city-state.service';

@Component({ selector: 'app-shell', template: '', providers: [CodeCityStateService] })
class ShellComponent {
  readonly state = inject(CodeCityStateService);
}

/** See ADR 0018: the state belongs to a Code City Shell, not to the application. */
describe('CodeCityStateService', () => {
  it('is not available outside a shell', () => {
    expect(() => TestBed.inject(CodeCityStateService)).toThrow(/No provider/);
  });

  it('gives every shell its own state, starting empty', () => {
    const first = TestBed.createComponent(ShellComponent).componentInstance.state;
    const second = TestBed.createComponent(ShellComponent).componentInstance.state;

    first.selectedNodePath.set('src/main.ts');

    expect({
      template: second.template(),
      colorData: second.colorData(),
      selectedNodePath: second.selectedNodePath(),
      hoveredNodePath: second.hoveredNodePath(),
      keyboardNavigationActive: second.keyboardNavigationActive(),
    }).toEqual({
      template: null,
      colorData: [],
      selectedNodePath: null,
      hoveredNodePath: null,
      keyboardNavigationActive: false,
    });
  });
});
