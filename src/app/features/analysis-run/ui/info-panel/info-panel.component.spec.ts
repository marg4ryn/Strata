import { Component, signal } from '@angular/core';
import type { ComponentFixture } from '@angular/core/testing';
import { TestBed } from '@angular/core/testing';

import { getTranslocoModule } from '@app/core/transloco';
import type { PendingAnalysis } from '../../analysis-run.model';
import { InfoPanelComponent } from './info-panel.component';

const ANALYSIS: PendingAnalysis = {
  sessionId: 's1',
  // Local time, so the expected text does not depend on the time zone.
  startedAt: new Date(2026, 0, 15, 12, 30, 15).getTime(),
  target: { targetURL: 'https://github.com/owner/repo.git', limitRange: false, range: null },
};

@Component({
  imports: [InfoPanelComponent],
  template: `<app-info-panel [pendingAnalysis]="analysis()" />`,
})
class HostComponent {
  readonly analysis = signal<PendingAnalysis | null>(ANALYSIS);
}

describe('InfoPanelComponent', () => {
  let fixture: ComponentFixture<HostComponent>;

  beforeEach(() => {
    TestBed.configureTestingModule({ imports: [getTranslocoModule()] });

    fixture = TestBed.createComponent(HostComponent);
    fixture.detectChanges();
  });

  /** Label → value pairs, with whitespace normalized (ICU may use narrow no-break spaces). */
  function details(): Record<string, string> {
    const groups = Array.from(fixture.nativeElement.querySelectorAll('.details__group'));
    return Object.fromEntries(
      groups.map((group) => [
        (group as HTMLElement).querySelector('dt')!.textContent!.trim(),
        (group as HTMLElement).querySelector('dd')!.textContent!.trim().replace(/\s+/g, ' '),
      ]),
    );
  }

  it('describes the analysis of the whole repository history', () => {
    expect(details()).toEqual({
      'Started at': 'Jan 15, 2026, 12:30:15 PM',
      'Target URL': 'https://github.com/owner/repo.git',
    });
  });

  it('adds the analysed date range when it was limited', () => {
    fixture.componentInstance.analysis.set({
      ...ANALYSIS,
      target: {
        ...ANALYSIS.target,
        limitRange: true,
        range: { startDate: '2024-01-01', endDate: '2024-06-30', timezone: 'Europe/Warsaw' },
      },
    });
    fixture.detectChanges();

    expect(details()['Date Range']).toBe('Jan 1, 2024–Jun 30, 2024');
  });

  it('renders empty details without an analysis', () => {
    fixture.componentInstance.analysis.set(null);
    fixture.detectChanges();

    expect(details()).toEqual({ 'Started at': '', 'Target URL': '' });
  });
});
