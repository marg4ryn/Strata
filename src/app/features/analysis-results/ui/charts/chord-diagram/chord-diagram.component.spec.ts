import { TestBed } from '@angular/core/testing';
import type { ComponentFixture } from '@angular/core/testing';

import { ChordDiagramComponent } from './chord-diagram.component';
import type { AuthorCoupling } from '../../../models/author-coupling.model';

/** jsdom has no layout, so it never reports a resize. This one lets a test report it. */
class FakeResizeObserver {
  static latest: FakeResizeObserver | null = null;

  observed: Element | null = null;
  disconnected = false;

  constructor(private readonly callback: ResizeObserverCallback) {
    FakeResizeObserver.latest = this;
  }

  observe(element: Element): void {
    this.observed = element;
  }

  disconnect(): void {
    this.disconnected = true;
  }

  resize(): void {
    this.callback([], this as unknown as ResizeObserver);
  }
}

/** Ada and Grace changed files together, and so did Grace and Linus. */
const COUPLING: AuthorCoupling[] = [
  {
    name: 'Ada',
    filesChanged: 4,
    totalChanges: 10,
    coupledAuthors: [{ name: 'Grace', percentage: 0.5, sharedChanges: 3, sharedFilesChanged: 2 }],
  },
  {
    name: 'Grace',
    filesChanged: 3,
    totalChanges: 8,
    coupledAuthors: [
      { name: 'Ada', percentage: 0.25, sharedChanges: 3, sharedFilesChanged: 2 },
      { name: 'Linus', percentage: 0.2, sharedChanges: 2, sharedFilesChanged: 1 },
    ],
  },
  { name: 'Linus', filesChanged: 2, totalChanges: 4, coupledAuthors: [] },
];

const ADA_GRACE = 'Ada → Grace: 3';
const GRACE_LINUS = 'Grace → Linus: 2';

describe('ChordDiagramComponent', () => {
  let fixture: ComponentFixture<ChordDiagramComponent>;
  let component: ChordDiagramComponent;

  beforeEach(() => {
    // The diagram is drawn in an animation frame. Fake frames run at once instead of every 16ms.
    vi.useFakeTimers({ toFake: ['requestAnimationFrame', 'cancelAnimationFrame'] });
    vi.stubGlobal('ResizeObserver', FakeResizeObserver);

    TestBed.configureTestingModule({ imports: [ChordDiagramComponent] });
    fixture = TestBed.createComponent(ChordDiagramComponent);
    component = fixture.componentInstance;
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  function container(): HTMLDivElement {
    return fixture.nativeElement.querySelector('.chord-diagram__canvas');
  }

  function setContainerSize(width: number, height: number): void {
    Object.defineProperties(container(), {
      clientWidth: { configurable: true, value: width },
      clientHeight: { configurable: true, value: height },
    });
  }

  /** Applies input changes and runs the frame the diagram is drawn in. */
  async function update(): Promise<void> {
    fixture.detectChanges();
    await fixture.whenStable();
    vi.advanceTimersToNextFrame();
  }

  async function render(data: AuthorCoupling[] | null = COUPLING): Promise<void> {
    setContainerSize(800, 600);
    fixture.componentRef.setInput('data', data);
    await update();
  }

  function resizeContainer(width: number, height: number): void {
    setContainerSize(width, height);
    FakeResizeObserver.latest!.resize();
    vi.advanceTimersToNextFrame();
  }

  function svg(): SVGSVGElement | null {
    return container().querySelector('svg');
  }

  function arcs(): SVGPathElement[] {
    return Array.from(container().querySelectorAll('path.arc'));
  }

  function ribbon(title: string): SVGPathElement {
    return ribbons().find((path) => path.querySelector('title')!.textContent === title)!;
  }

  function ribbons(): SVGPathElement[] {
    return Array.from(container().querySelectorAll('path.chord'));
  }

  function labels(): string[] {
    return Array.from(container().querySelectorAll('text.label'), (label) => label.textContent!);
  }

  /** Opacity of each author's arc and label, and of each ribbon by its title. */
  function highlight() {
    const opacity = (element: Element) => (element as SVGElement).style.opacity;
    return {
      arcs: arcs().map(opacity),
      labels: Array.from(container().querySelectorAll('text.label'), opacity),
      ribbons: Object.fromEntries(
        ribbons().map((path) => [path.querySelector('title')!.textContent, opacity(path)]),
      ),
    };
  }

  const NO_HIGHLIGHT = {
    arcs: ['1', '1', '1'],
    labels: ['1', '1', '1'],
    ribbons: { [ADA_GRACE]: '0.7', [GRACE_LINUS]: '0.7' },
  };

  function mouse(element: Element, type: 'mouseover' | 'mouseout' | 'click'): void {
    element.dispatchEvent(new MouseEvent(type, { bubbles: true }));
  }

  describe('drawing', () => {
    it('draws an arc and a label for every author', async () => {
      await render();

      expect(arcs()).toHaveLength(3);
      expect(labels()).toEqual(['Ada', 'Grace', 'Linus']);
    });

    it('names the author of each arc in its tooltip', async () => {
      await render();

      expect(arcs().map((arc) => arc.querySelector('title')?.textContent)).toEqual([
        'Ada',
        'Grace',
        'Linus',
      ]);
    });

    it('draws a ribbon for every pair of coupled authors, titled with their shared changes', async () => {
      await render();

      expect(ribbons().map((path) => path.querySelector('title')!.textContent)).toEqual([
        ADA_GRACE,
        GRACE_LINUS,
      ]);
    });

    it('ignores couplings to authors outside the data', async () => {
      const [ada, ...others] = COUPLING;
      const unknown = { name: 'Unknown', percentage: 0.1, sharedChanges: 1, sharedFilesChanged: 1 };

      await render([{ ...ada, coupledAuthors: [...ada.coupledAuthors, unknown] }, ...others]);

      expect(labels()).toEqual(['Ada', 'Grace', 'Linus']);
      expect(ribbons()).toHaveLength(2);
    });

    it('paints each author, their ribbons and label in their color, or in the fallback', async () => {
      fixture.componentRef.setInput(
        'colors',
        new Map([
          ['Ada', 0x00a8ff],
          ['Grace', 0x4cd137],
        ]),
      );
      await render();

      const fill = (element: Element) => (element as SVGElement).style.fill;
      expect(arcs().map(fill)).toEqual([
        'rgb(0, 168, 255)',
        'rgb(76, 209, 55)',
        'rgb(128, 128, 128)',
      ]);
      expect(Array.from(container().querySelectorAll('text.label'), fill)).toEqual(
        arcs().map(fill),
      );
      expect([ribbon(ADA_GRACE), ribbon(GRACE_LINUS)].map(fill)).toEqual([
        'rgb(0, 168, 255)',
        'rgb(76, 209, 55)',
      ]);
    });

    it('repaints when the colors change', async () => {
      await render();
      expect(arcs()[0].style.fill).toBe('rgb(128, 128, 128)');

      fixture.componentRef.setInput('colors', new Map([['Ada', 0xff4757]]));
      await update();

      expect(arcs()[0].style.fill).toBe('rgb(255, 71, 87)');
    });

    it('fills its container', async () => {
      await render();

      expect([svg()!.getAttribute('width'), svg()!.getAttribute('height')]).toEqual(['800', '600']);
    });

    it.each([
      { case: 'no data', data: null },
      { case: 'no authors', data: [] },
    ])('draws nothing for $case', async ({ data }) => {
      await render(data);

      expect(svg()).toBeNull();
    });

    it('waits until its container has a size', async () => {
      setContainerSize(0, 0);
      fixture.componentRef.setInput('data', COUPLING);
      await update();
      expect(svg()).toBeNull();

      resizeContainer(800, 600);

      expect(labels()).toEqual(['Ada', 'Grace', 'Linus']);
    });

    it('redraws when the data changes', async () => {
      await render();

      fixture.componentRef.setInput('data', COUPLING.slice(0, 2));
      await update();

      expect(labels()).toEqual(['Ada', 'Grace']);
    });

    it('removes the diagram when the data becomes empty', async () => {
      await render();

      fixture.componentRef.setInput('data', []);
      await update();

      expect(svg()).toBeNull();
    });

    it('redraws at the new size when its container is resized', async () => {
      await render();

      resizeContainer(1000, 700);

      expect([svg()!.getAttribute('width'), svg()!.getAttribute('height')]).toEqual([
        '1000',
        '700',
      ]);
    });

    it('does not redraw when neither its data nor its size changed', async () => {
      await render();
      const drawn = svg();

      resizeContainer(800, 600);

      expect(svg()).toBe(drawn);
    });

    it('draws once for several changes in one frame', async () => {
      await render();

      setContainerSize(900, 700);
      FakeResizeObserver.latest!.resize();
      setContainerSize(1000, 700);
      FakeResizeObserver.latest!.resize();

      expect(vi.getTimerCount()).toBe(1);
      vi.advanceTimersToNextFrame();
      expect(svg()!.getAttribute('width')).toBe('1000');
    });

    it('stops watching its size and cancels a pending drawing when destroyed', async () => {
      await render();
      expect(FakeResizeObserver.latest!.observed).toBe(container());
      FakeResizeObserver.latest!.resize();

      fixture.destroy();

      expect(FakeResizeObserver.latest!.disconnected).toBe(true);
      expect(vi.getTimerCount()).toBe(0);
    });
  });

  describe('hovering and selecting', () => {
    beforeEach(async () => {
      await render();
    });

    it('highlights a hovered author with the connected authors and ribbons', () => {
      mouse(arcs()[0], 'mouseover');

      expect(component.hoveredAuthor()).toBe('Ada');
      expect(highlight()).toEqual({
        arcs: ['1', '1', '0.1'],
        labels: ['1', '1', '0.1'],
        ribbons: { [ADA_GRACE]: '1', [GRACE_LINUS]: '0.1' },
      });
    });

    it('clears the highlight when the author is no longer hovered', () => {
      mouse(arcs()[0], 'mouseover');
      mouse(arcs()[0], 'mouseout');

      expect(component.hoveredAuthor()).toBeNull();
      expect(highlight()).toEqual(NO_HIGHLIGHT);
    });

    it('highlights only a hovered ribbon and reports its source author', () => {
      mouse(ribbon(GRACE_LINUS), 'mouseover');

      expect(component.hoveredAuthor()).toBe('Grace');
      expect(highlight()).toEqual({
        arcs: ['0.1', '1', '1'],
        labels: ['0.1', '1', '1'],
        ribbons: { [ADA_GRACE]: '0.1', [GRACE_LINUS]: '1' },
      });
    });

    it('highlights the whole author when moving from their ribbon to their arc', () => {
      mouse(ribbon(GRACE_LINUS), 'mouseover');
      mouse(ribbon(GRACE_LINUS), 'mouseout');
      mouse(arcs()[1], 'mouseover');

      expect(highlight().ribbons).toEqual({ [ADA_GRACE]: '1', [GRACE_LINUS]: '1' });
    });

    it('clears the highlight when the ribbon is no longer hovered', () => {
      mouse(ribbon(ADA_GRACE), 'mouseover');
      mouse(ribbon(ADA_GRACE), 'mouseout');

      expect(component.hoveredAuthor()).toBeNull();
      expect(highlight()).toEqual(NO_HIGHLIGHT);
    });

    it.each([
      { target: 'an arc', element: () => arcs()[0] },
      { target: 'a ribbon', element: () => ribbon(ADA_GRACE) },
    ])('selects the author by clicking $target, and unselects by clicking again', ({ element }) => {
      mouse(element(), 'click');
      expect(component.selectedAuthor()).toBe('Ada');

      mouse(element(), 'click');
      expect(component.selectedAuthor()).toBeNull();
    });

    it('highlights an author selected from outside', async () => {
      fixture.componentRef.setInput('selectedAuthor', 'Linus');
      await update();

      expect(highlight()).toEqual({
        arcs: ['0.1', '1', '1'],
        labels: ['0.1', '1', '1'],
        ribbons: { [ADA_GRACE]: '0.1', [GRACE_LINUS]: '1' },
      });
    });

    it('prefers the hovered author to the selected one', async () => {
      fixture.componentRef.setInput('selectedAuthor', 'Ada');
      fixture.componentRef.setInput('hoveredAuthor', 'Linus');
      await update();

      expect(highlight().arcs).toEqual(['0.1', '1', '1']);
    });

    it('highlights an author hovered from outside, even while a ribbon of others is hovered', async () => {
      mouse(ribbon(ADA_GRACE), 'mouseover');

      fixture.componentRef.setInput('hoveredAuthor', 'Linus');
      await update();

      expect(highlight().arcs).toEqual(['0.1', '1', '1']);
    });

    it('does not highlight an author who is not in the diagram', async () => {
      fixture.componentRef.setInput('selectedAuthor', 'Ada');
      await update();

      fixture.componentRef.setInput('selectedAuthor', 'Unknown');
      await update();

      expect(highlight()).toEqual(NO_HIGHLIGHT);
    });

    it('keeps the highlight when the diagram is redrawn', async () => {
      fixture.componentRef.setInput('selectedAuthor', 'Ada');
      await update();

      resizeContainer(1000, 700);

      expect(highlight().arcs).toEqual(['1', '1', '0.1']);
    });
  });
});
