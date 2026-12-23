import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import type { ComponentFixture } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { getTranslocoModule } from '@app/core/transloco';
import { AnalysisResultsFacade } from '../../../analysis-results.facade';
import type { CodeAgeDetails } from '../../../models/code-age.model';
import type { CityNode } from '../../../models/code-city.model';
import type { FileDetails } from '../../../models/file-details.model';
import type { Hotspot } from '../../../models/hotspots.model';
import { RepoExplorerPanelComponent } from './repo-explorer-panel.component';

const TREE: CityNode = {
  name: 'repo',
  path: 'repo',
  type: 'dir',
  children: [
    { name: 'README.md', path: 'repo/README.md', type: 'file' },
    {
      name: 'src',
      path: 'repo/src',
      type: 'dir',
      children: [
        { name: 'main.ts', path: 'repo/src/main.ts', type: 'file' },
        { name: 'app.ts', path: 'repo/src/app.ts', type: 'file' },
      ],
    },
    { name: 'docs', path: 'repo/docs', type: 'dir', children: [] },
  ],
};

function fileDetails(path: string): FileDetails {
  const name = path.slice(path.lastIndexOf('/') + 1);
  return {
    info: {
      path,
      name,
      type: 'TypeScript',
      size: '2 KB',
      url: `https://example.com/${path}`,
      totalLines: 100,
      codeLines: 80,
      commentLines: 10,
      blankLines: 10,
      totalCommits: 12,
      commitsLastMonth: 1,
      commitsLastYear: 5,
      firstCommitDate: '2024-04-01',
      lastCommitDate: '2024-10-01',
      codeAgeDays: 30,
    },
    knowledge: null,
    staticAnalysis: null,
  };
}

const HOTSPOTS: Hotspot[] = [
  { path: 'repo/src/main.ts', normalizedValue: 0.9 },
  { path: 'repo/README.md', normalizedValue: 0.1 },
];

const CODE_AGES: CodeAgeDetails[] = [
  { path: 'repo/src/main.ts', codeAgeDays: 30, normalizedValue: 0.1 },
  { path: 'repo/README.md', codeAgeDays: 10, normalizedValue: 0.05 },
];

/** Like the Code City shell: it binds the panel's models to its own state. */
@Component({
  imports: [RepoExplorerPanelComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<app-repo-explorer-panel
    [id]="id()"
    [cityNode]="tree()"
    [delay]="delay()"
    [minDisplay]="0"
    [(selectedNodePath)]="selected"
    [(hoveredNodePath)]="hovered"
    [(keyboardNavigationActive)]="keyboard"
  />`,
})
class HostComponent {
  readonly id = signal('analysis-1');
  readonly tree = signal<CityNode | null>(TREE);
  readonly delay = signal(200);
  readonly selected = signal<string | null>(null);
  readonly hovered = signal<string | null>(null);
  readonly keyboard = signal(false);
}

interface FacadeMock {
  getFileDetails: ReturnType<typeof vi.fn<(id: string, path: string) => Promise<FileDetails>>>;
  getRepositorySummary: ReturnType<typeof vi.fn<(id: string) => Promise<never>>>;
  getLeadAuthorsDetails: ReturnType<typeof vi.fn<(id: string) => Promise<[]>>>;
  getHotspots: ReturnType<typeof vi.fn<(id: string) => Promise<Hotspot[]>>>;
  getCodeAgeDetails: ReturnType<typeof vi.fn<(id: string) => Promise<CodeAgeDetails[]>>>;
}

/**
 * The panel is rendered with its real children, inside a host that holds the selection, the
 * hover and the keyboard mode like the Code City shell. Only the facade is faked.
 */
describe('RepoExplorerPanelComponent', () => {
  let fixture: ComponentFixture<HostComponent>;
  let host: HostComponent;
  let facade: FacadeMock;

  beforeEach(() => {
    facade = {
      getFileDetails: vi.fn(async (_id: string, path: string) => fileDetails(path)),
      getRepositorySummary: vi.fn(async () => Promise.reject(new Error('No summary'))),
      getLeadAuthorsDetails: vi.fn(async () => [] as []),
      getHotspots: vi.fn(async () => HOTSPOTS),
      getCodeAgeDetails: vi.fn(async () => CODE_AGES),
    };

    TestBed.configureTestingModule({
      imports: [getTranslocoModule()],
      providers: [provideRouter([]), { provide: AnalysisResultsFacade, useValue: facade }],
    });

    fixture = TestBed.createComponent(HostComponent);
    host = fixture.componentInstance;
  });

  afterEach(() => {
    fixture.destroy();
  });

  /** Selects a node, as the city or another screen does, and waits until its data has loaded. */
  async function select(path: string | null): Promise<void> {
    host.selected.set(path);
    await settle();
  }

  async function settle(): Promise<void> {
    await fixture.whenStable();
    fixture.detectChanges();
  }

  function panel(): HTMLElement {
    return fixture.nativeElement.querySelector('.repo-explorer-panel');
  }

  function text(element: Element | null): string | null {
    return element?.textContent?.replace(/\s+/g, ' ').trim() ?? null;
  }

  function title(): HTMLElement {
    return panel().querySelector('.repo-explorer-panel__title')!;
  }

  function items(): HTMLButtonElement[] {
    return Array.from(panel().querySelectorAll('.repo-explorer-panel__item'));
  }

  function item(name: string): HTMLButtonElement {
    const found = items().find(
      (candidate) => text(candidate.querySelector('.repo-explorer-panel__item-name')) === name,
    );
    if (!found) throw new Error(`No "${name}" item`);
    return found;
  }

  function names(): string[] {
    return items().map((i) => text(i.querySelector('.repo-explorer-panel__item-name'))!);
  }

  function filterInput(): HTMLInputElement {
    return panel().querySelector('.repo-explorer-panel__filter-input')!;
  }

  function backButton(): HTMLButtonElement | null {
    return panel().querySelector('.repo-explorer-panel__back-button');
  }

  function typeFilter(value: string): void {
    filterInput().value = value;
    filterInput().dispatchEvent(new Event('input'));
    fixture.detectChanges();
  }

  function keydown(target: Element, key: string): KeyboardEvent {
    const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true });
    target.dispatchEvent(event);
    fixture.detectChanges();
    return event;
  }

  function status(): string | null {
    return text(panel().querySelector('.repo-explorer-panel__folder [role="status"]'));
  }

  /** What the meters of the file metrics say. */
  function meters(): string[] {
    return Array.from(panel().querySelectorAll('[role="meter"]'), (meter) =>
      meter.getAttribute('aria-valuetext')!,
    );
  }

  describe('with nothing selected', () => {
    it('asks to select a file or folder', async () => {
      await select(null);

      expect(text(panel())).toBe('Select a file or folder to see its details.');
    });

    it('asks the same before the city has loaded', async () => {
      host.tree.set(null);

      await select('repo');

      expect(text(panel())).toBe('Select a file or folder to see its details.');
    });

    it('asks the same for a path the tree does not hold', async () => {
      await select('repo/missing.ts');

      expect(text(panel())).toBe('Select a file or folder to see its details.');
    });
  });

  describe('a folder', () => {
    it('shows its name and its items, folders first and then by name', async () => {
      await select('repo');

      expect(text(title())).toBe('repo');
      expect(names()).toEqual(['docs', 'src', 'README.md']);
    });

    it('shows how many items each folder holds', async () => {
      await select('repo');

      expect(text(item('src').querySelector('.repo-explorer-panel__item-count'))).toBe(
        'Number of items: 2',
      );
      expect(text(item('docs').querySelector('.repo-explorer-panel__item-count'))).toBe(
        'Number of items: 0',
      );
      expect(item('README.md').querySelector('.repo-explorer-panel__item-count')).toBeNull();
    });

    it('counts no items in a folder given without its children', async () => {
      host.tree.set({
        ...TREE,
        children: [{ name: 'build', path: 'repo/build', type: 'dir' }],
      });
      await select('repo');

      expect(text(item('build').querySelector('.repo-explorer-panel__item-count'))).toBe(
        'Number of items: 0',
      );
    });

    it('says when it is empty', async () => {
      await select('repo/docs');

      expect(text(panel().querySelector('.repo-explorer-panel__no-matches'))).toBe(
        'This folder is empty.',
      );
    });

    it('opens an item, with the focus on the title of the opened node', async () => {
      await select('repo');

      item('src').click();
      await settle();

      expect(host.selected()).toBe('repo/src');
      expect(text(title())).toBe('src');
      expect(document.activeElement).toBe(title());
    });

    it('has no way up from the root, only its mark', async () => {
      await select('repo');

      expect(backButton()).toBeNull();
      expect(panel().querySelector('.repo-explorer-panel__root-mark')).not.toBeNull();
    });

    it('goes up to the folder that holds it', async () => {
      await select('repo/src');

      expect(backButton()!.getAttribute('aria-label')).toBe('Navigate up');
      backButton()!.click();
      await settle();

      expect(host.selected()).toBe('repo');
      expect(document.activeElement).toBe(title());
    });

    it('does not load file metrics', async () => {
      await select('repo');

      expect(facade.getFileDetails).not.toHaveBeenCalled();
      expect(facade.getHotspots).not.toHaveBeenCalled();
    });
  });

  describe('the filter', () => {
    beforeEach(async () => {
      await select('repo');
    });

    it('keeps the items whose name contains the text, in any case', () => {
      typeFilter('S');

      expect(names()).toEqual(['docs', 'src']);
      expect(status()).toBe('Results: 2');
      expect(filterInput().getAttribute('aria-controls')).toBe(
        panel().querySelector('.repo-explorer-panel__list')!.id,
      );
    });

    it('says when no item matches', () => {
      typeFilter('xyz');

      expect(names()).toEqual([]);
      expect(text(panel().querySelector('.repo-explorer-panel__no-matches'))).toBe(
        'No file or folder matches the filter.',
      );
      expect(status()).toBe('Results: 0');
    });

    it('announces nothing while it is blank', () => {
      typeFilter('  ');

      expect(names()).toEqual(['docs', 'src', 'README.md']);
      expect(status()).toBe('');
    });

    it('is cleared with its button', () => {
      expect(panel().querySelector('[iconBtn="close"]')).toBeNull();
      typeFilter('src');

      const clear = panel().querySelector<HTMLButtonElement>('[iconBtn="close"]')!;
      expect(clear.getAttribute('aria-label')).toBe('Clear the filter');
      clear.click();
      fixture.detectChanges();

      expect(filterInput().value).toBe('');
      expect(names()).toEqual(['docs', 'src', 'README.md']);
    });

    it('is cleared with Escape, which does not reach the city', () => {
      const reachedDocument = vi.fn();
      document.addEventListener('keydown', reachedDocument);
      typeFilter('src');

      const event = keydown(filterInput(), 'Escape');
      document.removeEventListener('keydown', reachedDocument);

      expect(event.defaultPrevented).toBe(true);
      expect(reachedDocument).not.toHaveBeenCalled();
      expect(filterInput().value).toBe('');
      expect(names()).toEqual(['docs', 'src', 'README.md']);
    });

    it('is left with Escape when it is empty', () => {
      filterInput().focus();

      keydown(filterInput(), 'Escape');

      expect(document.activeElement).not.toBe(filterInput());
    });

    it('is cleared when another folder is opened', async () => {
      typeFilter('src');
      item('src').click();
      await settle();

      expect(filterInput().value).toBe('');
      expect(names()).toEqual(['app.ts', 'main.ts']);
    });
  });

  describe('the hover', () => {
    beforeEach(async () => {
      await select('repo');
    });

    it('reports the item under the pointer, and stops the keyboard mode', () => {
      host.keyboard.set(true);
      fixture.detectChanges();

      item('src').dispatchEvent(new MouseEvent('mouseenter'));
      fixture.detectChanges();

      expect(host.hovered()).toBe('repo/src');
      expect(host.keyboard()).toBe(false);

      item('src').dispatchEvent(new MouseEvent('mouseleave'));
      fixture.detectChanges();

      expect(host.hovered()).toBeNull();
    });

    it('reports the focused item', () => {
      item('README.md').focus();
      fixture.detectChanges();

      expect(host.hovered()).toBe('repo/README.md');

      item('README.md').blur();
      fixture.detectChanges();

      expect(host.hovered()).toBeNull();
    });

    it('marks the item hovered in the city', () => {
      host.hovered.set('repo/src');
      fixture.detectChanges();

      expect(item('src').classList).toContain('repo-explorer-panel__item--hovered');
      expect(item('docs').classList).not.toContain('repo-explorer-panel__item--hovered');
    });

    it('ends when the filter hides the hovered item', () => {
      item('src').dispatchEvent(new MouseEvent('mouseenter'));
      typeFilter('README');
      fixture.detectChanges();

      expect(host.hovered()).toBeNull();
    });
  });

  describe('the keyboard', () => {
    beforeEach(async () => {
      await select('repo');
    });

    it('moves from the filter through the items with the arrows, in the keyboard mode', () => {
      keydown(filterInput(), 'ArrowDown');

      expect(document.activeElement).toBe(item('docs'));
      expect(host.keyboard()).toBe(true);

      keydown(item('docs'), 'ArrowUp');

      expect(document.activeElement).toBe(item('README.md'));
    });

    it('opens the first item with Enter in the filter', async () => {
      typeFilter('read');

      keydown(filterInput(), 'Enter');
      await settle();

      expect(host.selected()).toBe('repo/README.md');
      expect(host.keyboard()).toBe(false);
    });

    it('leaves the keyboard mode when the pointer is pressed in the folder', () => {
      keydown(filterInput(), 'ArrowDown');

      panel()
        .querySelector('.repo-explorer-panel__folder')!
        .dispatchEvent(new Event('pointerdown'));
      fixture.detectChanges();

      expect(host.keyboard()).toBe(false);
    });
  });

  describe('a file', () => {
    it('loads its details and shows its metrics, linked to the screens of the analysis', async () => {
      await select('repo/src/main.ts');

      expect(facade.getFileDetails).toHaveBeenCalledWith('analysis-1', 'repo/src/main.ts');
      expect(text(title())).toBe('main.ts');
      expect(panel().querySelector('.repo-explorer-panel__filter-input')).toBeNull();
      expect(text(panel().querySelector('.file-metrics__directory'))).toBe('repo/src/');
      expect(
        panel()
          .querySelector('a[href^="/analysis/analysis-1/recent-changes"]')
          ?.getAttribute('href'),
      ).toBe('/analysis/analysis-1/recent-changes?path=repo%2Fsrc%2Fmain.ts');
    });

    it('links to its source, opened in a new tab', async () => {
      await select('repo/src/main.ts');

      const source = panel().querySelector<HTMLAnchorElement>('.repo-explorer-panel__source-link')!;
      expect(source.href).toBe('https://example.com/repo/src/main.ts');
      expect(source.target).toBe('_blank');
      expect(source.rel).toBe('noopener noreferrer');
      expect(source.getAttribute('aria-label')).toBe('Open the file in its repository (new tab)');
    });

    it('compares it with the other files of the analysis', async () => {
      await select('repo/src/main.ts');

      expect(facade.getHotspots).toHaveBeenCalledWith('analysis-1');
      expect(facade.getCodeAgeDetails).toHaveBeenCalledWith('analysis-1');
      expect(meters()).toEqual([
        'Changed longer ago than 50% of files',
        'Higher than 50% of files',
      ]);
      expect(text(panel().querySelector('.file-metrics__highlight'))).toBe('Hotspot');
    });

    it('loads the data it is compared with once, with the first file', async () => {
      await select('repo/src/main.ts');
      await select('repo/src');
      await select('repo/README.md');

      expect(facade.getFileDetails).toHaveBeenCalledTimes(2);
      expect(facade.getHotspots).toHaveBeenCalledTimes(1);
      expect(facade.getCodeAgeDetails).toHaveBeenCalledTimes(1);
      expect(facade.getRepositorySummary).toHaveBeenCalledTimes(1);
      expect(facade.getLeadAuthorsDetails).toHaveBeenCalledTimes(1);
    });

    it('leaves out only the comparisons whose data failed to load', async () => {
      facade.getHotspots.mockRejectedValue(new Error('No hotspots'));

      await select('repo/src/main.ts');

      expect(text(panel())).not.toContain('Hotspot risk');
      expect(meters()).toEqual(['Changed longer ago than 50% of files']);
    });

    it('says when its details failed to load', async () => {
      facade.getFileDetails.mockRejectedValue(new Error('Server error'));

      await select('repo/src/main.ts');

      const alert = panel().querySelector('[role="alert"]')!;
      expect(Array.from(alert.children, (part) => text(part))).toEqual([
        'Could not load file metrics.',
        'Server error',
      ]);
      expect(panel().querySelector('.repo-explorer-panel__source-link')).toBeNull();
    });

    it('shows a spinner while the metrics load, then the metrics', async () => {
      let resolve!: (details: FileDetails) => void;
      facade.getFileDetails.mockReturnValue(new Promise((r) => (resolve = r)));
      host.delay.set(0);

      host.selected.set('repo/src/main.ts');
      fixture.detectChanges();
      await new Promise((r) => setTimeout(r));
      fixture.detectChanges();

      const details = panel().querySelector('.file-details')!;
      expect(details.getAttribute('aria-busy')).toBe('true');
      expect(text(details.querySelector('[role="status"]'))).toBe('Loading file metrics…');

      resolve(fileDetails('repo/src/main.ts'));
      await settle();
      await new Promise((r) => setTimeout(r));
      fixture.detectChanges();

      expect(details.getAttribute('aria-busy')).toBe('false');
      expect(details.querySelector('app-loading-spinner')).toBeNull();
      expect(details.querySelector('app-file-metrics')).not.toBeNull();
    });
  });
});
