import { Component, signal } from '@angular/core';
import type { ComponentFixture } from '@angular/core/testing';
import { TestBed } from '@angular/core/testing';
import { InteractivityChecker } from '@angular/cdk/a11y';
import { OverlayContainer } from '@angular/cdk/overlay';

import { getTranslocoModule } from '@app/core/transloco';
import type { PendingAnalysis } from '../../analysis-run.model';
import { AnalysisUnfinishedModalComponent } from './analysis-unfinished-modal.component';

const ANALYSIS: PendingAnalysis = {
  sessionId: 's1',
  // Local time, so the expected text does not depend on the time zone.
  startedAt: new Date(2026, 0, 15, 12, 30, 15).getTime(),
  target: { targetURL: 'https://github.com/owner/repo.git', limitRange: false, range: null },
};

@Component({
  imports: [AnalysisUnfinishedModalComponent],
  template: `
    <app-analysis-unfinished-modal
      [pendingAnalysis]="analysis()"
      (resumeEvent)="events.push('resume')"
      (abandonEvent)="events.push('abandon')"
    />
  `,
})
class HostComponent {
  readonly analysis = signal<PendingAnalysis | null>(ANALYSIS);
  readonly events: string[] = [];
}

describe('AnalysisUnfinishedModalComponent', () => {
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

  function modal(): HTMLElement {
    return fixture.nativeElement;
  }

  /** Label → value pairs, with whitespace normalized (ICU may use narrow no-break spaces). */
  function details(): Record<string, string> {
    return Object.fromEntries(
      Array.from(modal().querySelectorAll('.details__group')).map((group) => [
        group.querySelector('dt')!.textContent!.trim(),
        group.querySelector('dd')!.textContent!.trim().replace(/\s+/g, ' '),
      ]),
    );
  }

  function button(label: 'Resume' | 'Abandon'): HTMLButtonElement {
    return Array.from(modal().querySelectorAll<HTMLButtonElement>('.modal__footer button')).find(
      (candidate) => candidate.textContent!.trim() === label,
    )!;
  }

  async function answer(label: 'Confirm' | 'Cancel'): Promise<void> {
    const buttons = Array.from(
      overlay.querySelectorAll<HTMLButtonElement>('[role="dialog"] button'),
    );
    buttons.find((candidate) => candidate.textContent?.trim() === label)!.click();
    await render();
  }

  it('describes the unfinished analysis', () => {
    expect(modal().querySelector('h2')!.textContent).toBe('Unfinished analysis found');
    expect(details()).toEqual({
      'Started at': 'Jan 15, 2026, 12:30:15 PM',
      'Target URL': 'https://github.com/owner/repo.git',
    });
  });

  it('shows the analysed date range when it was limited', async () => {
    fixture.componentInstance.analysis.set({
      ...ANALYSIS,
      target: {
        ...ANALYSIS.target,
        limitRange: true,
        range: { startDate: '2024-01-01', endDate: '2024-06-30', timezone: 'Europe/Warsaw' },
      },
    });
    await render();

    expect(details()['Date Range']).toBe('Jan 1, 2024–Jun 30, 2024');
  });

  it('resumes the analysis right away', () => {
    button('Resume').click();

    expect(fixture.componentInstance.events).toEqual(['resume']);
  });

  describe('abandoning', () => {
    beforeEach(async () => {
      button('Abandon').click();
      await render();
    });

    it('asks for confirmation first', () => {
      expect(overlay.querySelector('[role="dialog"]')).not.toBeNull();
      expect(fixture.componentInstance.events).toEqual([]);
    });

    it('abandons the analysis once confirmed', async () => {
      await answer('Confirm');

      expect(fixture.componentInstance.events).toEqual(['abandon']);
    });

    it('does nothing when cancelled', async () => {
      await answer('Cancel');

      expect(fixture.componentInstance.events).toEqual([]);
    });
  });
});
