import { Component } from '@angular/core';
import type { ComponentFixture } from '@angular/core/testing';
import { TestBed } from '@angular/core/testing';

import { getTranslocoModule } from '@app/core/transloco';
import type { ErrorType, PendingAnalysis } from '../../analysis-run.model';
import { AnalysisErrorModalComponent } from './analysis-error-modal.component';

const ANALYSIS: PendingAnalysis = {
  sessionId: 's1',
  startedAt: new Date(2026, 0, 15, 12, 0).getTime(),
  target: { targetURL: 'https://github.com/owner/repo.git', limitRange: false, range: null },
};

@Component({
  imports: [AnalysisErrorModalComponent],
  template: `
    <app-analysis-error-modal
      [error]="error"
      [errorType]="errorType"
      [pendingAnalysis]="analysis"
      (retryEvent)="events.push('retry')"
      (cancelEvent)="events.push('cancel')"
    />
  `,
})
class HostComponent {
  error = 'Repository not found';
  errorType: ErrorType = 'server';
  readonly analysis = ANALYSIS;
  readonly events: string[] = [];
}

describe('AnalysisErrorModalComponent', () => {
  let fixture: ComponentFixture<HostComponent>;

  beforeEach(() => {
    TestBed.configureTestingModule({ imports: [getTranslocoModule()] });
  });

  function render(errorType: ErrorType): void {
    fixture = TestBed.createComponent(HostComponent);
    fixture.componentInstance.errorType = errorType;
    fixture.detectChanges();
  }

  function modal(): HTMLElement {
    return fixture.nativeElement;
  }

  function buttons(): string[] {
    return Array.from(modal().querySelectorAll<HTMLButtonElement>('.modal__footer button')).map(
      (button) => button.textContent!.trim(),
    );
  }

  function button(label: 'Cancel' | 'Retry'): HTMLButtonElement {
    return Array.from(modal().querySelectorAll<HTMLButtonElement>('.modal__footer button')).find(
      (candidate) => candidate.textContent!.trim() === label,
    )!;
  }

  it('shows a translated title, the error and the analysis details', () => {
    render('server');

    expect(modal().querySelector('h2')!.textContent).toBe('Analysis error');
    expect(modal().querySelector('.error-message')!.textContent).toBe('Repository not found');
    expect(modal().querySelector('app-info-panel')!.textContent).toContain(
      'https://github.com/owner/repo.git',
    );
  });

  describe('after a server error', () => {
    beforeEach(() => render('server'));

    it('only offers to cancel, since retrying would fail again', () => {
      expect(buttons()).toEqual(['Cancel']);
    });

    it('focuses the cancel button', () => {
      expect(document.activeElement).toBe(button('Cancel'));
    });

    it('reports cancelling', () => {
      button('Cancel').click();

      expect(fixture.componentInstance.events).toEqual(['cancel']);
    });
  });

  describe('after a connection error', () => {
    beforeEach(() => render('connection'));

    it('offers to retry or cancel', () => {
      expect(buttons()).toEqual(['Cancel', 'Retry']);
    });

    it('focuses the retry button', () => {
      expect(document.activeElement).toBe(button('Retry'));
    });

    it('reports retrying', () => {
      button('Retry').click();

      expect(fixture.componentInstance.events).toEqual(['retry']);
    });
  });
});
