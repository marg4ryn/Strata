import { Component, signal } from '@angular/core';
import type { ComponentFixture } from '@angular/core/testing';
import { TestBed } from '@angular/core/testing';
import { InteractivityChecker } from '@angular/cdk/a11y';
import { OverlayContainer } from '@angular/cdk/overlay';

import { getTranslocoModule } from '@app/core/transloco';
import type { AnalysisHistoryEntry } from '../../analysis-history.model';
import { AnalysisHistoryItemComponent } from './analysis-history-item.component';

const ENTRY: AnalysisHistoryEntry = {
  analysisId: 'a1',
  // Local time, so the expected text does not depend on the time zone.
  completedAt: new Date(2026, 0, 15, 12, 0).getTime(),
  target: { targetURL: 'https://github.com/owner/repo.git', limitRange: false, range: null },
};

@Component({
  imports: [AnalysisHistoryItemComponent],
  template: `
    <app-analysis-history-item
      [historyEntry]="entry()"
      (loadEntry)="loaded.push($event)"
      (removeEntry)="removed.push($event)"
    />
  `,
})
class HostComponent {
  readonly entry = signal(ENTRY);
  readonly loaded: string[] = [];
  readonly removed: string[] = [];
}

describe('AnalysisHistoryItemComponent', () => {
  let fixture: ComponentFixture<HostComponent>;
  let host: HostComponent;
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
    host = fixture.componentInstance;
    overlay = TestBed.inject(OverlayContainer).getContainerElement();
    await render();
  });

  async function render(): Promise<void> {
    fixture.detectChanges();
    await fixture.whenStable();
  }

  async function show(target: Partial<AnalysisHistoryEntry['target']>): Promise<void> {
    host.entry.set({ ...ENTRY, target: { ...ENTRY.target, ...target } });
    await render();
  }

  function item(): HTMLElement {
    return fixture.nativeElement.querySelector('app-analysis-history-item');
  }

  function loadButton(): HTMLButtonElement {
    return item().querySelector('.history-item__load')!;
  }

  function deleteButton(): HTMLButtonElement {
    return item().querySelector('.history-item__delete')!;
  }

  function text(selector: string): string | null {
    // Newer ICU versions put a narrow no-break space before AM/PM.
    return item().querySelector(selector)?.textContent?.trim().replace(/\s+/g, ' ') ?? null;
  }

  function dialogText(): string | null {
    return overlay.querySelector('[role="dialog"] h2')?.textContent?.trim() ?? null;
  }

  async function answer(label: 'Confirm' | 'Cancel'): Promise<void> {
    const buttons = Array.from(
      overlay.querySelectorAll<HTMLButtonElement>('[role="dialog"] button'),
    );
    buttons.find((button) => button.textContent?.trim() === label)!.click();
    await render();
  }

  describe('content', () => {
    it('shows when the analysis was completed', () => {
      expect(text('.history-item__time')).toBe('Jan 15, 2026, 12:00 PM');
    });

    it.each([
      ['https://github.com/owner/repo.git', 'owner/repo'],
      ['https://gitlab.com/group/subgroup/repo.git', 'subgroup/repo'],
      ['https://github.com/owner/repo', 'owner/repo'],
    ])('shows %s as "%s"', async (targetURL, expected) => {
      await show({ targetURL });

      expect(text('.history-item__url')).toBe(expected);
    });

    it('shows the analysed date range when it was limited', async () => {
      await show({
        limitRange: true,
        range: { startDate: '2024-01-01', endDate: '2024-01-31', timezone: 'Europe/Warsaw' },
      });

      expect(text('.history-item__range')).toBe('Jan 1, 2024 – Jan 31, 2024');
    });

    it('shows no date range when the whole history was analysed', () => {
      expect(text('.history-item__range')).toBeNull();
    });
  });

  describe('accessibility', () => {
    it('names the load button by its content, so entries are distinguishable', () => {
      expect(loadButton().hasAttribute('aria-label')).toBe(false);
      expect(loadButton().textContent).toContain('owner/repo');
      expect(loadButton().title).toBe('Load analysis');
    });

    it('gives the delete button a translated name', () => {
      expect(deleteButton().getAttribute('aria-label')).toBe('Delete analysis');
      expect(deleteButton().title).toBe('Delete analysis');
    });

    it('does not nest interactive elements', () => {
      expect(loadButton().querySelector('button, a, [role="button"], [tabindex]')).toBeNull();
      expect(loadButton().contains(deleteButton())).toBe(false);
    });
  });

  describe('loading', () => {
    beforeEach(async () => {
      loadButton().click();
      await render();
    });

    it('asks for confirmation first', () => {
      expect(dialogText()).toBe('Load the owner/repo analysis?');
      expect(host.loaded).toEqual([]);
    });

    it('asks to load the analysis once confirmed', async () => {
      await answer('Confirm');

      expect(host.loaded).toEqual(['a1']);
    });

    it('does nothing when cancelled', async () => {
      await answer('Cancel');

      expect(host.loaded).toEqual([]);
    });
  });

  describe('deleting', () => {
    beforeEach(async () => {
      deleteButton().click();
      await render();
    });

    it('asks for confirmation first, without offering to load the analysis', () => {
      expect(dialogText()).toBe(
        'Are you sure you want to delete the owner/repo analysis? This operation cannot be undone.',
      );
      expect(overlay.querySelectorAll('[role="dialog"]')).toHaveLength(1);
    });

    it('asks to delete the entry once confirmed', async () => {
      await answer('Confirm');

      expect(host.removed).toEqual(['a1']);
      expect(host.loaded).toEqual([]);
    });

    it('does nothing when cancelled', async () => {
      await answer('Cancel');

      expect(host.removed).toEqual([]);
    });
  });
});
