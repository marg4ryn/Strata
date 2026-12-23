import { TestBed } from '@angular/core/testing';
import type { ComponentFixture } from '@angular/core/testing';

import { getTranslocoModule } from '@app/core/transloco';
import type { CommitDetails, CommitFile } from '../../../models/commits.model';
import { CommitDetailsComponent } from './commit-details.component';

function file(path: string, overrides: Partial<CommitFile> = {}): CommitFile {
  return {
    path,
    linesAdded: 4,
    linesDeleted: 1,
    binary: false,
    ...overrides,
  };
}

const COMMIT: CommitDetails = {
  hash: 'abc123def456',
  shortHash: 'abc123d',
  date: new Date(2024, 2, 5, 16, 30).toISOString(),
  author: 'Ada',
  message: 'Add the login form',
  hasDescription: true,
  merge: false,
  filesChanged: 3,
  linesAdded: 12,
  linesDeleted: 2,
  url: 'https://github.com/o/r/commit/abc123def456',
  description: 'The form checks the password\nbefore sending it.',
  files: [
    file('src/app/login/login.component.ts'),
    file('src/app/auth.ts'),
    file('public/logo.png', { binary: true, linesAdded: 0, linesDeleted: 0 }),
  ],
};

describe('CommitDetailsComponent', () => {
  let fixture: ComponentFixture<CommitDetailsComponent>;

  beforeEach(() => {
    TestBed.configureTestingModule({ imports: [getTranslocoModule()] });
  });

  function render(commit: CommitDetails = COMMIT): HTMLElement {
    fixture = TestBed.createComponent(CommitDetailsComponent);
    fixture.componentRef.setInput('commit', commit);
    fixture.detectChanges();
    return fixture.nativeElement;
  }

  function text(node: Element | null): string {
    return node?.textContent?.replace(/\s+/g, ' ').trim() ?? '';
  }

  it('shows the message, the description, the author, the date and the identifier', () => {
    const element = render();

    expect(text(element.querySelector('.commit-details__message'))).toBe('Add the login form');
    expect(element.querySelector('.commit-details__description')!.textContent).toBe(
      'The form checks the password\nbefore sending it.',
    );
    expect(Array.from(element.querySelectorAll('.commit-details__facts dd'), text)).toEqual([
      'Ada',
      'Tuesday, March 5, 2024 at 4:30 PM',
      'abc123def456',
    ]);
    expect(element.querySelector('.commit-details__badge')).toBeNull();
  });

  it('links to the commit on the site that hosts the repository', () => {
    const link = render().querySelector<HTMLAnchorElement>('.commit-details__external')!;

    expect(text(link)).toBe('Open on GitHub');
    expect(link.href).toBe(COMMIT.url);
    expect(link.target).toBe('_blank');
  });

  it('links to the commit without naming a site it does not know', () => {
    const url = 'https://git.example.com/o/r/commit/abc123def456';
    const link = render({ ...COMMIT, url }).querySelector<HTMLAnchorElement>(
      '.commit-details__external',
    )!;

    expect(text(link)).toBe('Open the commit page');
    expect(link.href).toBe(url);
  });

  it('has no link when the commit has no address', () => {
    expect(render({ ...COMMIT, url: null }).querySelector('.commit-details__external')).toBeNull();
  });

  it('leaves out the description when the commit has none', () => {
    const element = render({ ...COMMIT, description: null });

    expect(element.querySelector('.commit-details__description')).toBeNull();
  });

  it('marks a merge beside the message and explains it on hover', () => {
    const element = render({ ...COMMIT, merge: true });
    const badge = element.querySelector<HTMLElement>(
      '.commit-details__title .commit-details__badge',
    )!;

    expect(text(badge)).toBe('Merge');
    expect(badge.title).toContain('joins work');
    // A space, not a margin, keeps the badge from the message, so a badge that starts a line of
    // its own is not indented.
    expect(badge.previousSibling!.textContent).toMatch(/^\s+$/);
  });

  it('lists the files with their lines and binary files', () => {
    const element = render();
    const rows = Array.from(element.querySelectorAll('.commit-details__file'));

    expect(text(element.querySelector('.commit-details__files-title'))).toContain(
      'Changed files: 3',
    );
    expect(rows.map((row) => text(row.querySelector('.commit-details__file-name')))).toEqual([
      'login.component.ts',
      'auth.ts',
      'logo.png',
    ]);
    expect(text(rows[0].querySelector('.commit-details__file-folder'))).toBe('src/app/login/');
    expect(text(rows[0].querySelector('app-line-changes .visually-hidden'))).toBe(
      'Lines added: 4, lines deleted: 1',
    );
    expect(text(rows[2].querySelector('.commit-details__file-note'))).toBe('Binary file');
    expect(rows[2].querySelector('app-line-changes')).toBeNull();
  });

  it('says so when the commit changed no files included in the analysis', () => {
    const element = render({ ...COMMIT, files: [], filesChanged: 0 });

    expect(text(element.querySelector('.commit-details__empty'))).toBe(
      'This commit changed no files included in the analysis.',
    );
  });

  it('reports the author or the file the user picks', () => {
    const element = render();
    const author = vi.fn();
    const path = vi.fn();
    fixture.componentInstance.authorSelected.subscribe(author);
    fixture.componentInstance.pathSelected.subscribe(path);

    element.querySelector<HTMLButtonElement>('.commit-details__link')!.click();
    element.querySelectorAll<HTMLButtonElement>('.commit-details__file-path')[1].click();

    expect(author).toHaveBeenCalledExactlyOnceWith('Ada');
    expect(path).toHaveBeenCalledExactlyOnceWith('src/app/auth.ts');
  });
});
