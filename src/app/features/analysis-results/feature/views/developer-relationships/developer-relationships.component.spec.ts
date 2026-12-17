import { TestBed } from '@angular/core/testing';
import type { ComponentFixture } from '@angular/core/testing';
import { By } from '@angular/platform-browser';

import { getTranslocoModule } from '@app/core/transloco';
import { AnalysisResultsFacade } from '../../../analysis-results.facade';
import type { AuthorCoupling } from '../../../models/author-coupling.model';
import type { LeadAuthorsDetails } from '../../../models/lead-authors.model';
import { DEVELOPER_COLORS } from '../../../utils/developer-colors/developer-colors.utils';
import { ChordDiagramComponent } from '../../../ui/charts/chord-diagram/chord-diagram.component';
import { DeveloperRelationshipsComponent } from './developer-relationships.component';

/*
 * Coverage may report an uncovered branch on [(x)]="y" bindings to signals.
 * This is compiler-generated dead code and is safe to ignore.
 * See docs/testing-coverage-caveats.md, section 2.
 */

const RELATIONSHIPS: AuthorCoupling[] = [
  {
    name: 'Ada',
    filesChanged: 4,
    totalChanges: 10,
    coupledAuthors: [
      { name: 'Grace', percentage: 50, sharedChanges: 3, sharedFilesChanged: 2 },
      { name: 'Linus', percentage: 29.6, sharedChanges: 2, sharedFilesChanged: 1 },
    ],
  },
  {
    name: 'Grace',
    filesChanged: 3,
    totalChanges: 8,
    coupledAuthors: [{ name: 'Ada', percentage: 75, sharedChanges: 5, sharedFilesChanged: 3 }],
  },
  { name: 'Linus', filesChanged: 2, totalChanges: 4, coupledAuthors: [] },
];

/** Grace leads two files and Ada one, so Grace takes the first color of the Code City. */
const LEAD_AUTHORS: LeadAuthorsDetails[] = [
  { path: 'a.ts', leadAuthor: 'Grace' },
  { path: 'b.ts', leadAuthor: 'Grace' },
  { path: 'c.ts', leadAuthor: 'Ada' },
];

/**
 * The page is rendered with its real diagram and tables. Only the facade is faked. jsdom has no
 * layout, so the diagram draws nothing; it is driven through its hovered and selected authors,
 * and the tables through the DOM.
 */
describe('DeveloperRelationshipsComponent', () => {
  let fixture: ComponentFixture<DeveloperRelationshipsComponent>;
  let getDeveloperRelationships: ReturnType<
    typeof vi.fn<(id: string) => Promise<AuthorCoupling[]>>
  >;
  let getLeadAuthorsDetails: ReturnType<
    typeof vi.fn<(id: string) => Promise<LeadAuthorsDetails[]>>
  >;

  beforeEach(() => {
    getDeveloperRelationships = vi.fn(async () => RELATIONSHIPS);
    getLeadAuthorsDetails = vi.fn(async () => LEAD_AUTHORS);

    TestBed.configureTestingModule({
      imports: [getTranslocoModule()],
      providers: [
        {
          provide: AnalysisResultsFacade,
          useValue: { getDeveloperRelationships, getLeadAuthorsDetails },
        },
      ],
    });
  });

  afterEach(() => {
    localStorage.clear();
  });

  /** Opens the page and waits until the relationships are shown. */
  async function open(relationships = RELATIONSHIPS): Promise<HTMLElement> {
    getDeveloperRelationships.mockResolvedValue(relationships);
    fixture = TestBed.createComponent(DeveloperRelationshipsComponent);
    fixture.componentRef.setInput('id', 'analysis-1');
    const element: HTMLElement = fixture.nativeElement;

    await vi.waitFor(() => {
      fixture.detectChanges();
      expect(
        element.querySelector('.developer-relationships, .developer-relationships__no-data'),
      ).not.toBeNull();
    });
    return element;
  }

  function text(element: Element): string {
    return element.textContent!.replace(/\s+/g, ' ').trim();
  }

  function sections(): HTMLElement[] {
    return Array.from(fixture.nativeElement.querySelectorAll('app-panel-section'));
  }

  function rows(section: HTMLElement): HTMLTableRowElement[] {
    return Array.from(section.querySelectorAll('tbody tr'));
  }

  /** The author table and the related author table, or the prompt shown instead of it. */
  function shown() {
    fixture.detectChanges();
    const [authors, related] = sections();
    const table = (section: HTMLElement) => ({
      headers: Array.from(section.querySelectorAll('th'), text),
      rows: rows(section).map((row) => Array.from(row.querySelectorAll('td'), text)),
    });
    return {
      authors: table(authors),
      related: related.querySelector('table')
        ? table(related)
        : text(related.querySelector('.developer-list__empty')!),
    };
  }

  /** Names of the rows marked selected and focused in each table. */
  function marked(className: 'table__row--selected' | 'table__row--focused'): string[][] {
    fixture.detectChanges();
    return sections().map((section) =>
      rows(section)
        .filter((row) => row.classList.contains(className))
        .map((row) => text(row.querySelector('td')!)),
    );
  }

  function diagram(): ChordDiagramComponent {
    return fixture.debugElement.query(By.directive(ChordDiagramComponent)).componentInstance;
  }

  function row(sectionIndex: number, name: string): HTMLTableRowElement {
    return rows(sections()[sectionIndex]).find((item) => text(item.querySelector('td')!) === name)!;
  }

  /** A user action on a table row, followed by the change detection it triggers. */
  function act(target: HTMLTableRowElement, event: 'click' | 'mouseenter' | 'mouseleave'): void {
    target.dispatchEvent(new MouseEvent(event, { bubbles: event === 'click' }));
    fixture.detectChanges();
  }

  it('loads the relationships of the analysis and shows them in the diagram', async () => {
    await open();

    expect(getDeveloperRelationships).toHaveBeenCalledWith('analysis-1');
    expect(diagram().data()).toEqual(RELATIONSHIPS);
  });

  it('gives the diagram the colors the developers have in the Code City', async () => {
    await open();

    expect(getLeadAuthorsDetails).toHaveBeenCalledWith('analysis-1');
    expect(diagram().colors()).toEqual(
      new Map([
        ['Grace', DEVELOPER_COLORS[0]],
        ['Ada', DEVELOPER_COLORS[1]],
      ]),
    );
  });

  it('shows the lists in a column of panels on the left and the diagram beside them', async () => {
    const element = await open();

    const panels = Array.from(element.querySelectorAll('.split-pane__panel'), (panel) =>
      text(panel.querySelector('.panel-section__heading-label')!),
    );
    expect(panels).toEqual(['Authors', 'Related authors']);
    expect(element.querySelector('.split-pane__main app-chord-diagram')).not.toBeNull();
  });

  it('closes the lists down to their names, and remembers the layout apart from the Code City', async () => {
    const element = await open();
    const press = (kind: string, key: string) => {
      element
        .querySelector(`.split-pane__resize-handle--${kind}`)!
        .dispatchEvent(new KeyboardEvent('keydown', { key }));
      fixture.detectChanges();
    };

    press('panels', 'End');
    expect(text(element.querySelector('.split-pane__panel-name')!)).toBe('Related authors');

    press('panels', 'Home');
    expect(text(element.querySelector('.split-pane__panel-name')!)).toBe('Authors');

    expect(JSON.parse(localStorage.getItem('developerRelationshipsLayout')!)).toEqual({
      sidebarWidth: 570,
      upperPanelShare: 0,
    });
    expect(localStorage.getItem('codeCityLayout')).toBeNull();
  });

  it('lists first the authors with the most relationships', async () => {
    await open([...RELATIONSHIPS].reverse());

    expect(shown().authors.rows.map(([name]) => name)).toEqual(['Ada', 'Grace', 'Linus']);
  });

  it('lists the authors and asks to select one to see the related authors', async () => {
    await open();

    expect(shown()).toEqual({
      authors: {
        headers: ['Author', '▲ Relationships', 'Changes', 'Files'],
        rows: [
          ['Ada', '2', '10', '4'],
          ['Grace', '1', '8', '3'],
          ['Linus', '0', '4', '2'],
        ],
      },
      related: 'Select an author to see who they work with.',
    });
  });

  it('lists the related authors of the author selected in the table', async () => {
    await open();

    act(row(0, 'Ada'), 'click');

    expect(shown().related).toEqual({
      headers: ['Author', 'Relationship', 'Changes', 'Files'],
      rows: [
        ['Grace', '50%', '3', '2'],
        ['Linus', '30%', '2', '1'],
      ],
    });
    expect(diagram().selectedAuthor()).toBe('Ada');
    expect(marked('table__row--selected')).toEqual([['Ada'], []]);
  });

  it('selects a related author everywhere when it is clicked', async () => {
    await open();
    act(row(0, 'Ada'), 'click');

    act(row(1, 'Grace'), 'click');

    expect(diagram().selectedAuthor()).toBe('Grace');
    expect(marked('table__row--selected')).toEqual([['Grace'], []]);
    expect(shown().related).toMatchObject({ rows: [['Ada', '75%', '5', '3']] });
  });

  it('follows the author selected in the diagram, and clears the selection with it', async () => {
    await open();

    diagram().selectedAuthor.set('Grace');
    expect(marked('table__row--selected')).toEqual([['Grace'], []]);

    diagram().selectedAuthor.set(null);
    expect(shown().related).toBe('Select an author to see who they work with.');
  });

  it.each([
    { table: 'author', index: 0 },
    { table: 'related author', index: 1 },
  ])(
    'highlights an author hovered in the $table table in the diagram and in both tables',
    async ({ index }) => {
      await open();
      act(row(0, 'Ada'), 'click');

      act(row(index, 'Linus'), 'mouseenter');

      expect(diagram().hoveredAuthor()).toBe('Linus');
      expect(marked('table__row--focused')).toEqual([['Linus'], ['Linus']]);

      act(row(index, 'Linus'), 'mouseleave');

      expect(diagram().hoveredAuthor()).toBeNull();
      expect(marked('table__row--focused')).toEqual([[], []]);
    },
  );

  it('clears the selection on a click beside every author', async () => {
    const element = await open();
    act(row(0, 'Ada'), 'click');

    const click = (target: Element) => {
      target.dispatchEvent(new MouseEvent('click', { bubbles: true }));
      fixture.detectChanges();
    };

    click(element.querySelector('th')!);
    click(element.querySelector('.split-pane__resize-handle--sidebar')!);
    expect(diagram().selectedAuthor()).toBe('Ada');

    click(element.querySelector('.panel-section__heading-label')!);
    expect(diagram().selectedAuthor()).toBeNull();
    expect(marked('table__row--selected')).toEqual([[], []]);
    expect(shown().related).toBe('Select an author to see who they work with.');

    act(row(0, 'Grace'), 'click');
    click(element.querySelector('app-chord-diagram')!);
    expect(diagram().selectedAuthor()).toBeNull();
  });

  it('highlights the author hovered in the diagram in the tables', async () => {
    await open();
    act(row(0, 'Ada'), 'click');

    diagram().hoveredAuthor.set('Grace');

    expect(marked('table__row--focused')).toEqual([['Grace'], ['Grace']]);
  });

  it('shows that there is no data for an analysis without relationships', async () => {
    const element = await open([]);

    expect(text(element.querySelector('.developer-relationships__no-data')!)).toBe(
      'No data to display',
    );
    expect(element.querySelector('app-chord-diagram')).toBeNull();
    expect(element.querySelector('table')).toBeNull();
  });
});
