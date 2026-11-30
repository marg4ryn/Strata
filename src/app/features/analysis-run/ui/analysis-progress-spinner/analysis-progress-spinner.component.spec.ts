import { Component, signal } from '@angular/core';
import type { ComponentFixture } from '@angular/core/testing';
import { TestBed } from '@angular/core/testing';
import { InteractivityChecker } from '@angular/cdk/a11y';
import { OverlayContainer } from '@angular/cdk/overlay';

import { getTranslocoModule } from '@app/core/transloco';
import type { PendingAnalysis } from '../../analysis-run.model';
import { AnalysisProgressSpinnerComponent } from './analysis-progress-spinner.component';

const ANALYSIS: PendingAnalysis = {
  sessionId: 's1',
  startedAt: new Date(2026, 0, 15, 12, 0).getTime(),
  target: { targetURL: 'https://github.com/owner/repo.git', limitRange: false, range: null },
};

@Component({
  imports: [AnalysisProgressSpinnerComponent],
  template: `
    <app-analysis-progress-spinner
      [labelKey]="labelKey()"
      [isAborting]="isAborting()"
      [pendingAnalysis]="analysis"
      (abortEvent)="aborts = aborts + 1"
    />
  `,
})
class HostComponent {
  readonly labelKey = signal('analysisRun.progress.cloning');
  readonly isAborting = signal(false);
  readonly analysis = ANALYSIS;
  aborts = 0;
}

describe('AnalysisProgressSpinnerComponent', () => {
  let fixture: ComponentFixture<HostComponent>;
  let overlay: HTMLElement;

  beforeEach(async () => {
    TestBed.configureTestingModule({
      imports: [getTranslocoModule()],
      providers: [
        // jsdom has no layout, so CDK would consider every element non-focusable.
        // tabIndex is computed correctly by jsdom (0 for buttons, -1 for plain elements).
        {
          provide: InteractivityChecker,
          useValue: {
            isFocusable: (element: HTMLElement) => element.tabIndex >= 0,
            isTabbable: (element: HTMLElement) => element.tabIndex >= 0,
          },
        },
      ],
    });

    fixture = TestBed.createComponent(HostComponent);
    overlay = TestBed.inject(OverlayContainer).getContainerElement();
    await render();
  });

  async function render(): Promise<void> {
    fixture.detectChanges();
    await fixture.whenStable();
  }

  function abortButton(): HTMLButtonElement {
    return fixture.nativeElement.querySelector('.loading button');
  }

  async function answer(label: 'Confirm' | 'Cancel'): Promise<void> {
    const buttons = Array.from(
      overlay.querySelectorAll<HTMLButtonElement>('[role="dialog"] button'),
    );
    buttons.find((button) => button.textContent?.trim() === label)!.click();
    await render();
  }

  it('shows the translated progress', () => {
    expect(fixture.nativeElement.querySelector('.loading__label').textContent).toBe('Cloning...');
  });

  it('shows the analysis details', () => {
    expect(fixture.nativeElement.querySelector('app-info-panel').textContent).toContain(
      'https://github.com/owner/repo.git',
    );
  });

  it('focuses the abort button', () => {
    expect(document.activeElement).toBe(abortButton());
  });

  it('disables aborting while an abort is in progress', async () => {
    fixture.componentInstance.isAborting.set(true);
    await render();

    expect(abortButton().disabled).toBe(true);
    expect(abortButton().textContent!.trim()).toBe('Aborting...');
  });

  describe('aborting', () => {
    beforeEach(async () => {
      expect(abortButton().textContent!.trim()).toBe('Abort');
      abortButton().click();
      await render();
    });

    it('asks for confirmation first', () => {
      expect(overlay.querySelector('[role="dialog"] h2')!.textContent!.trim()).toBe(
        'This operation cannot be undone. Are you sure?',
      );
      expect(fixture.componentInstance.aborts).toBe(0);
    });

    it('asks to abort once confirmed', async () => {
      await answer('Confirm');

      expect(fixture.componentInstance.aborts).toBe(1);
    });

    it('does nothing when cancelled', async () => {
      await answer('Cancel');

      expect(fixture.componentInstance.aborts).toBe(0);
    });
  });
});
