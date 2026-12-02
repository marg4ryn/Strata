import { TestBed } from '@angular/core/testing';
import type { ComponentFixture } from '@angular/core/testing';
import { TranslocoService } from '@jsverse/transloco';

import { getTranslocoModule } from '@app/core/transloco';
import { MetaBarComponent } from './meta-bar.component';

describe('MetaBarComponent', () => {
  let fixture: ComponentFixture<MetaBarComponent>;

  beforeEach(() => {
    TestBed.configureTestingModule({ imports: [getTranslocoModule()] });
    fixture = TestBed.createComponent(MetaBarComponent);
    fixture.componentRef.setInput('repoName', 'owner/repo');
  });

  function shown(): string {
    fixture.detectChanges();
    return (fixture.nativeElement as HTMLElement).textContent!.replace(/\s+/g, ' ').trim();
  }

  it('shows the repository name', () => {
    expect(shown()).toBe('owner/repo');
  });

  it('shows the analysed date range after the repository name', () => {
    fixture.componentRef.setInput('dateRange', { startDate: '2026-01-01', endDate: '2026-01-31' });

    expect(shown()).toBe('owner/repo, 1/1/26 – 1/31/26');
  });

  it('shows the dates in the active language', () => {
    fixture.componentRef.setInput('dateRange', { startDate: '2026-01-01', endDate: '2026-01-31' });

    TestBed.inject(TranslocoService).setActiveLang('pl');

    expect(shown()).toBe('owner/repo, 1.01.2026 – 31.01.2026');
  });
});
