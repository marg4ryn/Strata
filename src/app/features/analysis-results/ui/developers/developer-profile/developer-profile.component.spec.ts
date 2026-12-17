import { TestBed } from '@angular/core/testing';
import type { ComponentFixture } from '@angular/core/testing';

import { getTranslocoModule } from '@app/core/transloco';
import type { AuthorStatistics } from '../../../models/author-statistics.model';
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

  function render(developer: AuthorStatistics = ADA, totalCommits = 200): HTMLElement {
    fixture = TestBed.createComponent(DeveloperProfileComponent);
    fixture.componentRef.setInput('developer', developer);
    fixture.componentRef.setInput('totalCommits', totalCommits);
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
    expect(Array.from(element.querySelectorAll('.developer-profile__emails li'), text)).toEqual([
      'ada@example.com',
      'ada@work.example',
    ]);
  });

  it('marks a developer who no longer works on the project', () => {
    const status = render({ ...ADA, isActive: false }).querySelector('.developer-profile__status')!;

    expect(text(status)).toBe('Inactive');
    expect(status.classList).not.toContain('developer-profile__status--active');
  });

  it('shows when the developer worked and how much they did', () => {
    const element = render();
    const facts = Array.from(element.querySelectorAll('.developer-profile__facts'), (list) =>
      Array.from(list.querySelectorAll('dd'), text),
    );

    expect(facts).toEqual([
      ['Jan 15, 2023', 'Mar 1, 2024 30 days before the end of the analysed period'],
      [
        '25 12.5% of all commits',
        'Lines added: 1,200, lines deleted: 300+1,200−300',
        '40 Files this developer changed that still exist in the repository.',
        '12 Files in which this developer wrote the most lines, so they probably know them best.',
      ],
    ]);
    expect(element.querySelector<HTMLElement>('.developer-profile__share-fill')!.style.width).toBe(
      '12.5%',
    );
  });

  it('reports that the user wants to see the commits of the developer', () => {
    const element = render();
    const showCommits = vi.fn();
    fixture.componentInstance.showCommits.subscribe(showCommits);

    element.querySelector<HTMLButtonElement>('.developer-profile__commits')!.click();

    expect(showCommits).toHaveBeenCalledExactlyOnceWith('Ada');
  });
});
