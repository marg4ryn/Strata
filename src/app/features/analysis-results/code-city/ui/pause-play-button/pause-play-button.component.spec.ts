import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import type { ComponentFixture } from '@angular/core/testing';

import { getTranslocoModule } from '@app/core/transloco';
import { PausePlayButtonComponent } from './pause-play-button.component';

/** Like the Code City Shell: the button switches the auto-rotation of the city. */
@Component({
  imports: [PausePlayButtonComponent],
  template: `<app-pause-play-button [(play)]="autoRotate" />`,
})
class ShellComponent {
  readonly autoRotate = signal(false);
}

describe('PausePlayButtonComponent', () => {
  let fixture: ComponentFixture<ShellComponent>;

  beforeEach(() => {
    TestBed.configureTestingModule({ imports: [getTranslocoModule()] });
    fixture = TestBed.createComponent(ShellComponent);
  });

  function button(): HTMLButtonElement {
    fixture.detectChanges();
    return fixture.nativeElement.querySelector('button');
  }

  function shown() {
    const element = button();
    return {
      label: element.getAttribute('aria-label'),
      title: element.title,
      icon: element.querySelector('polygon') ? 'play' : 'pause',
    };
  }

  it('offers to play while the city stands still', () => {
    expect(shown()).toEqual({ label: 'Play', title: 'Play', icon: 'play' });
  });

  it('starts the auto-rotation, then offers to pause it', () => {
    button().click();

    expect(fixture.componentInstance.autoRotate()).toBe(true);
    expect(shown()).toEqual({ label: 'Pause', title: 'Pause', icon: 'pause' });
  });

  it('stops the auto-rotation when clicked again', () => {
    button().click();
    button().click();

    expect(fixture.componentInstance.autoRotate()).toBe(false);
  });

  it('follows an auto-rotation switched elsewhere', () => {
    fixture.componentInstance.autoRotate.set(true);

    expect(shown().icon).toBe('pause');
  });

  it('is a secondary action button (ADR 0016)', () => {
    expect(button().classList).toContain('btn--secondary');
  });
});
