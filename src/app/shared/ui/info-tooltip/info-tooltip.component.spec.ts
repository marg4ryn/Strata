import type { ComponentFixture } from '@angular/core/testing';
import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { CdkConnectedOverlay, OverlayContainer } from '@angular/cdk/overlay';

import { getTranslocoModule } from '@app/core/transloco';
import { InfoTooltipComponent } from './info-tooltip.component';

type Inputs = Partial<{
  textKey: string;
  position: 'top' | 'bottom' | 'left' | 'right';
  width: number;
  iconSize: number;
}>;

describe('InfoTooltipComponent', () => {
  let fixture: ComponentFixture<InfoTooltipComponent>;
  let overlay: HTMLElement;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [getTranslocoModule()],
    }).compileComponents();

    overlay = TestBed.inject(OverlayContainer).getContainerElement();
  });

  async function create(inputs: Inputs = {}): Promise<void> {
    fixture = TestBed.createComponent(InfoTooltipComponent);
    for (const [name, value] of Object.entries({ textKey: 'common.loading', ...inputs })) {
      fixture.componentRef.setInput(name, value);
    }
    await render();
  }

  async function render(): Promise<void> {
    fixture.detectChanges();
    await fixture.whenStable();
  }

  async function dispatch(target: HTMLElement, event: Event): Promise<void> {
    target.dispatchEvent(event);
    await render();
  }

  function button(): HTMLButtonElement {
    return fixture.nativeElement.querySelector('button.info-button');
  }

  function tooltip(): HTMLElement | null {
    return overlay.querySelector('[role="tooltip"]');
  }

  const hover = () => dispatch(button(), new MouseEvent('mouseenter'));
  const unhover = () => dispatch(button(), new MouseEvent('mouseleave'));
  const focus = () => dispatch(button(), new FocusEvent('focus'));
  const blur = () => dispatch(button(), new FocusEvent('blur'));
  const hoverTooltip = () => dispatch(tooltip()!, new MouseEvent('mouseenter'));
  const unhoverTooltip = () => dispatch(tooltip()!, new MouseEvent('mouseleave'));

  describe('trigger button', () => {
    beforeEach(() => create());

    it('has a translated accessible name', () => {
      expect(button().getAttribute('aria-label')).toBe('More information');
    });

    it('is described by the tooltip it opens', async () => {
      await hover();

      expect(button().getAttribute('aria-describedby')).toBe(tooltip()!.id);
    });

    it('renders a 16px icon by default', () => {
      expect(button().querySelector('svg')!.getAttribute('width')).toBe('16');
    });
  });

  describe('visibility', () => {
    beforeEach(() => create());

    it('is hidden initially', () => {
      expect(tooltip()).toBeNull();
    });

    it('shows the translated text while the button is hovered', async () => {
      await hover();
      expect(tooltip()!.textContent).toContain('Loading');

      await unhover();
      expect(tooltip()).toBeNull();
    });

    it('shows while the button is focused', async () => {
      await focus();
      expect(tooltip()).not.toBeNull();

      await blur();
      expect(tooltip()).toBeNull();
    });

    it('stays open while the pointer moves from the button onto the tooltip', async () => {
      await hover();
      button().dispatchEvent(new MouseEvent('mouseleave'));
      await hoverTooltip();

      expect(tooltip()).not.toBeNull();
    });

    it('hides once the pointer leaves the tooltip', async () => {
      await hover();
      button().dispatchEvent(new MouseEvent('mouseleave'));
      await hoverTooltip();
      await unhoverTooltip();

      expect(tooltip()).toBeNull();
    });

    it('stays open after the pointer leaves the tooltip while the button keeps focus', async () => {
      await focus();
      await hoverTooltip();
      await unhoverTooltip();

      expect(tooltip()).not.toBeNull();
    });

    it('hides on Escape even when the button is both hovered and focused', async () => {
      await focus();
      await hover();

      await dispatch(button(), new KeyboardEvent('keydown', { key: 'Escape' }));

      expect(tooltip()).toBeNull();
    });
  });

  describe('inputs', () => {
    it('renders the tooltip 200px wide by default', async () => {
      await create();
      await hover();

      expect(tooltip()!.style.width).toBe('200px');
    });

    it('applies a custom tooltip width', async () => {
      await create({ width: 320 });
      await hover();

      expect(tooltip()!.style.width).toBe('320px');
    });

    it('applies a custom icon size', async () => {
      await create({ iconSize: 24 });

      const icon = button().querySelector('svg')!;
      expect(icon.getAttribute('width')).toBe('24');
      expect(icon.getAttribute('height')).toBe('24');
    });

    /** The overlay directive, which sits on an <ng-template> (a comment node), not an element. */
    function connectedOverlay(): CdkConnectedOverlay {
      const [templateNode] = fixture.debugElement.queryAllNodes(By.directive(CdkConnectedOverlay));
      return templateNode.injector.get(CdkConnectedOverlay);
    }

    const top = { originY: 'top', overlayY: 'bottom', offsetY: -8 };
    const bottom = { originY: 'bottom', overlayY: 'top', offsetY: 8 };
    const left = { originX: 'start', overlayX: 'end', offsetX: -8 };
    const right = { originX: 'end', overlayX: 'start', offsetX: 8 };

    it.each([
      [undefined, top, bottom],
      ['top', top, bottom],
      ['bottom', bottom, top],
      ['left', left, right],
      ['right', right, left],
    ] as const)(
      'anchors the overlay for position=%s, and falls back to the opposite side',
      async (position, preferred, opposite) => {
        await create(position ? { position } : {});

        const [first, second] = connectedOverlay().positions;
        expect(first).toEqual(expect.objectContaining(preferred));
        expect(second).toEqual(expect.objectContaining(opposite));
      },
    );

    it('falls back to the tooltip aligned with an edge of the button', async () => {
      await create();

      const aligned = connectedOverlay().positions.map((position) => position.overlayX);
      expect(aligned).toEqual(expect.arrayContaining(['start', 'end']));
    });

    it('pushes the tooltip into the window, keeping a margin from its edges', async () => {
      await create();

      expect(connectedOverlay().push).toBe(true);
      expect(connectedOverlay().viewportMargin).toBe(8);
    });
  });

  it('gives every instance a unique tooltip id', async () => {
    await create();
    await hover();
    const firstId = tooltip()!.id;
    await unhover();

    await create();
    await hover();

    expect(tooltip()!.id).not.toBe(firstId);
  });
});
