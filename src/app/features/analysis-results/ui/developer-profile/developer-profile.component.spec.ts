import { TestBed } from '@angular/core/testing';
import type { ComponentFixture } from '@angular/core/testing';

import { getTranslocoModule } from '@app/core/transloco';
import type { AuthorStatistics } from '../../models/author-statistics.model';
import { DeveloperProfileComponent } from './developer-profile.component';

const ADA: AuthorStatistics = {
  name: 'Ada',
  emails: ['ada@example.com', 'ada@work.example'],
  firstCommitDate: '2023-01-15',
  lastCommitDate: '2024-03-01',
  isActive: true,
  daysSinceLastCommit: 30,
  commits: 25,
  linesAdded: 1200,
  linesDeleted: 300,
  existingFilesModified: 40,
  filesAsLeadAuthor: 12,
};

describe('DeveloperProfileComponent', () => {
  let fixture: ComponentFixture<DeveloperProfileComponent>;

  beforeEach(() => {
    TestBed.configureTestingModule({ imports: [getTranslocoModule()] });
  });

  function render(developer: AuthorStatistics = ADA): HTMLElement {
    fixture = TestBed.createComponent(DeveloperProfileComponent);
    fixture.componentRef.setInput('developer', developer);
    fixture.detectChanges();
    return fixture.nativeElement;
  }

  function text(node: Element | null): string {
    return node?.textContent?.replace(/\s+/g, ' ').trim() ?? '';
  }

  it('shows the name, the status and the e-mail addresses', () => {
    const element = render();

    expect(text(element.querySelector('.developer-profile__name'))).toBe('Ada');
    expect(text(element.querySelector('.developer-profile__status'))).toBe('Active');
    // A space, not a margin, keeps the status from the name, so a status that starts a line of its
    // own is not indented.
    expect(
      element.querySelector('.developer-profile__status')!.previousSibling!.textContent,
    ).toMatch(/^\s+$/);
    expect(Array.from(element.querySelectorAll('.developer-profile__emails li'), text)).toEqual([
      'ada@example.com',
      'ada@work.example',
    ]);
  });

  it('leaves out the list of e-mail addresses when there are none', () => {
    const element = render({ ...ADA, emails: [] });

    expect(element.querySelector('.developer-profile__emails')).toBeNull();
  });

  it('marks a developer who no longer works on the project', () => {
    const status = render({ ...ADA, isActive: false }).querySelector('.developer-profile__status')!;

    expect(text(status)).toBe('Inactive');
    expect(status.classList).not.toContain('developer-profile__status--active');
    expect(status.getAttribute('title')).toBe(
      'Inactive developers made no commit in the last 6 months of the analysed period.',
    );
  });

  it('explains what makes a developer active in the title of the status', () => {
    const element = render();
    const description =
      'Active developers made at least one commit in the last 6 months of the analysed period.';

    expect(element.querySelector('.developer-profile__status')!.getAttribute('title')).toBe(
      description,
    );
    expect(element.textContent).not.toContain(description);
  });

  it('lists when the developer worked and how much they did', () => {
    const element = render();
    const rows = Array.from(
      element.querySelectorAll('.developer-profile__measures > div'),
      (row) => [text(row.querySelector('dt')), text(row.querySelector('dd'))],
    );

    expect(rows).toEqual([
      ['Lines', 'Lines added: 1,200, lines deleted: 300+1,200−300'],
      ['First commit', 'Jan 15, 2023'],
      ['Last commit', 'Mar 1, 2024'],
      ['Commits', '25'],
      ['Files changed', '40'],
      ['Lead author of', '12'],
    ]);
  });

  it('explains the file measures in tooltips instead of under the values', () => {
    const element = render();
    const hint = 'Files this developer changed that still exist in the repository.';

    expect(element.querySelectorAll('.developer-profile__measures app-info-tooltip')).toHaveLength(
      2,
    );
    expect(element.textContent).not.toContain(hint);
  });

  it('reports that the user wants to see the commits of the developer', () => {
    const element = render();
    const showCommits = vi.fn();
    fixture.componentInstance.showCommits.subscribe(showCommits);

    element.querySelector<HTMLButtonElement>('.developer-profile__commits')!.click();

    expect(showCommits).toHaveBeenCalledExactlyOnceWith('Ada');
  });
});
