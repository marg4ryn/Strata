import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import type { ComponentFixture } from '@angular/core/testing';
import * as THREE from 'three';
import { MockService } from 'ng-mocks';

import { getTranslocoModule } from '@app/core/transloco';
import { ContextLogger, LoggerService } from '@app/core/logger';
import { COLORS } from '../scene/scene.config';
import type { CityNode, PathColorData } from '../scene/scene.model';
import {
  FakeWebGLRenderer,
  file,
  folder,
  setSize,
  FakeResizeObserver,
} from '../scene/scene-testing/scene-testing.utils';
import { CITY_RENDERER_FACTORY, CodeCityComponent } from './code-city.component';

const CITY = folder('src', file('src/main.ts', 2, 2), file('src/app.ts', 1, 1));
const WIDTH = 400;
const HEIGHT = 300;

/** Like the Code City Shell: inputs and two-way bindings to its signals. */
@Component({
  imports: [CodeCityComponent],
  template: `<app-code-city
    [cityNode]="city()"
    [colorData]="colors()"
    [autoRotate]="autoRotate()"
    [(selectedNodePath)]="selected"
    [(hoveredNodePath)]="hovered"
    [(keyboardNavigationActive)]="keyboard"
  />`,
})
class ShellComponent {
  readonly city = signal<CityNode | null>(CITY);
  readonly colors = signal<PathColorData[]>([]);
  readonly autoRotate = signal(false);
  readonly selected = signal<string | null>(null);
  readonly hovered = signal<string | null>(null);
  readonly keyboard = signal(false);
}

/**
 * The city is drawn with the real scene code and a fake WebGL renderer. Colors are read from
 * the scene the renderer drew, and the pointer is aimed at a building by projecting it with
 * the camera of the last frame.
 */
describe('CodeCityComponent', () => {
  let fixture: ComponentFixture<ShellComponent>;
  let shell: ShellComponent;
  let renderers: FakeWebGLRenderer[];
  let logger: ContextLogger;

  beforeEach(() => {
    // Frames advance the clocks, as in a browser: hover is checked at most every 33ms, and
    // auto-rotation starts once the last interaction is more than 5s old.
    vi.useFakeTimers({
      toFake: ['requestAnimationFrame', 'cancelAnimationFrame', 'performance', 'Date'],
    });
    renderers = [];
    logger = MockService(ContextLogger);
    FakeResizeObserver.latest = null;
    vi.stubGlobal('ResizeObserver', FakeResizeObserver);

    TestBed.configureTestingModule({
      imports: [CodeCityComponent, getTranslocoModule()],
      providers: [
        {
          provide: CITY_RENDERER_FACTORY,
          useValue: () => {
            const renderer = new FakeWebGLRenderer();
            renderers.push(renderer);
            return renderer as unknown as THREE.WebGLRenderer;
          },
        },
        {
          provide: LoggerService,
          useValue: MockService(LoggerService, { withContext: () => logger }),
        },
      ],
    });
    fixture = TestBed.createComponent(ShellComponent);
    shell = fixture.componentInstance;
  });

  afterEach(() => {
    fixture.destroy();
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  function element(): HTMLElement {
    return fixture.nativeElement;
  }

  /** Renders the view and gives the canvas a size, as the browser's layout would. */
  function render(): void {
    fixture.detectChanges();
    const container = element().querySelector<HTMLDivElement>('.code-city-container')!;
    setSize(container, WIDTH, HEIGHT);
    const canvas = container.querySelector('canvas');
    if (canvas) {
      canvas.getBoundingClientRect = () =>
        ({
          left: 0,
          top: 0,
          right: WIDTH,
          bottom: HEIGHT,
          width: WIDTH,
          height: HEIGHT,
        }) as DOMRect;
      FakeResizeObserver.latest?.resize();
    }
    frame();
  }

  function frame(): void {
    vi.advanceTimersToNextFrame();
    fixture.detectChanges();
  }

  /** Enough frames for the next hover check. */
  function frames(count = 3): void {
    for (let i = 0; i < count; i++) frame();
  }

  /** The component's own element, where it follows the pointer. */
  function cityElement(): HTMLElement {
    return element().querySelector('app-code-city')!;
  }

  function renderer(): FakeWebGLRenderer {
    return renderers.at(-1)!;
  }

  function canvas(): HTMLCanvasElement {
    return element().querySelector('.code-city-container canvas')!;
  }

  /** The instanced mesh of the buildings in the scene of the last frame. */
  function buildings(): THREE.InstancedMesh {
    let mesh: THREE.Object3D | undefined;
    renderer().lastScene!.traverse((object) => {
      if (object.userData['type'] === 'building') mesh = object;
    });
    return mesh as THREE.InstancedMesh;
  }

  /** Buildings are numbered in the order of the tree: 0 is src/main.ts, 1 is src/app.ts. */
  function colorOf(building: 0 | 1): number[] {
    const color = new THREE.Color();
    buildings().getColorAt(building, color);
    return color.toArray().map((component) => Number(component.toFixed(4)));
  }

  function rgb(hex: number): number[] {
    return new THREE.Color(hex).toArray().map((component) => Number(component.toFixed(4)));
  }

  /** The point of the canvas where the top of a building is drawn. */
  function pointAt(building: 0 | 1): { clientX: number; clientY: number } {
    const matrix = new THREE.Matrix4();
    buildings().getMatrixAt(building, matrix);
    const position = new THREE.Vector3();
    const scale = new THREE.Vector3();
    matrix.decompose(position, new THREE.Quaternion(), scale);
    position.y += scale.y / 2 - 0.01;
    position.project(renderer().lastCamera!);
    return {
      clientX: ((position.x + 1) / 2) * WIDTH,
      clientY: ((1 - position.y) / 2) * HEIGHT,
    };
  }

  function pointer(type: string, at: { clientX: number; clientY: number }): void {
    canvas().dispatchEvent(new MouseEvent(type, { ...at, button: 0 }));
  }

  function moveOver(building: 0 | 1): void {
    const at = pointAt(building);
    pointer('mouseenter', at);
    movePointer(at);
  }

  function movePointer(at: { clientX: number; clientY: number }): void {
    pointer('mousemove', at);
    cityElement().dispatchEvent(new PointerEvent('pointermove', at));
    frames();
  }

  function tooltip(): HTMLElement | null {
    return element().querySelector('.code-city-tooltip');
  }

  function click(at: { clientX: number; clientY: number }): void {
    pointer('mousemove', at);
    pointer('mousedown', at);
    pointer('mouseup', at);
    fixture.detectChanges();
  }

  describe('drawing', () => {
    it('draws the city in a canvas', () => {
      render();

      expect(canvas()).not.toBeNull();
      expect(buildings().count).toBe(2);
      expect(renderer().renderCount).toBeGreaterThan(0);
    });

    it('shows that there is no data instead of a city', () => {
      shell.city.set(null);
      render();

      expect(element().textContent).toContain('No data to display');
      expect(canvas()).toBeNull();
    });

    it('draws a new city when the tree changes, and frees the old one', () => {
      render();
      const first = renderer();

      shell.city.set(folder('lib', file('lib/index.ts')));
      render();

      expect(first.disposed).toBe(true);
      expect(renderers).toHaveLength(2);
      expect(buildings().count).toBe(1);
    });

    it('frees the city when the tree is gone', () => {
      render();

      shell.city.set(null);
      render();

      expect(renderer().disposed).toBe(true);
      expect(element().textContent).toContain('No data to display');
    });

    it('shows an error and logs it when the city cannot be drawn', () => {
      shell.city.set({ name: 'src', path: 'src', type: 'dir', children: [null as never] });
      render();

      expect(element().querySelector('[role="alert"]')!.textContent!.trim()).toBe(
        'Could not show the code city. Refresh the page to try again.',
      );
      expect(logger.error).toHaveBeenCalled();
    });

    it('frees the city when it is destroyed', () => {
      render();

      fixture.destroy();

      expect(renderer().disposed).toBe(true);
    });
  });

  describe('colors', () => {
    it('tints the buildings with the colors of the page', () => {
      shell.colors.set([{ path: 'src/main.ts', color: 0xff0000, intensity: 1 }]);
      render();

      expect(colorOf(0)).toEqual(rgb(0xff0000));
      expect(colorOf(1)).toEqual(rgb(COLORS.building));
    });

    it('recolors the buildings when the colors change, keeping the selection', () => {
      shell.selected.set('src/app.ts');
      shell.colors.set([{ path: 'src/main.ts', color: 0xff0000, intensity: 1 }]);
      render();

      shell.colors.set([{ path: 'src/app.ts', color: 0x00ff00, intensity: 1 }]);
      fixture.detectChanges();

      expect(colorOf(0)).toEqual(rgb(COLORS.building));
      expect(colorOf(1)).toEqual(rgb(COLORS.selected));
    });

    it('keeps the hover when the colors change, such as when they follow the hovered building', () => {
      render();
      shell.hovered.set('src/app.ts');
      fixture.detectChanges();

      shell.colors.set([{ path: 'src/main.ts', color: 0xff0000, intensity: 1 }]);
      fixture.detectChanges();

      expect(colorOf(0)).toEqual(rgb(0xff0000));
      expect(colorOf(1)).toEqual(rgb(COLORS.hover));
    });
  });

  describe('selection', () => {
    it('marks the building selected outside, such as in the search bar', () => {
      render();

      shell.selected.set('src/main.ts');
      fixture.detectChanges();

      expect(colorOf(0)).toEqual(rgb(COLORS.selected));
    });

    it('restores the previous building when another one is selected', () => {
      shell.selected.set('src/main.ts');
      render();

      shell.selected.set('src/app.ts');
      fixture.detectChanges();

      expect([colorOf(0), colorOf(1)]).toEqual([rgb(COLORS.building), rgb(COLORS.selected)]);
    });

    it('restores the color of the page when the selection is cleared', () => {
      shell.colors.set([{ path: 'src/main.ts', color: 0xff0000, intensity: 1 }]);
      shell.selected.set('src/main.ts');
      render();

      shell.selected.set(null);
      fixture.detectChanges();

      expect(colorOf(0)).toEqual(rgb(0xff0000));
    });

    it('moves the camera to the selected building', () => {
      render();
      const before = renderer().lastCamera!.position.clone();

      shell.selected.set('src/app.ts');
      fixture.detectChanges();
      for (let i = 0; i < 30; i++) frame();

      expect(renderer().lastCamera!.position.equals(before)).toBe(false);
    });

    it('selects a clicked building, and clears the selection when it is clicked again', () => {
      render();

      click(pointAt(0));
      expect(shell.selected()).toBe('src/main.ts');

      click(pointAt(0));
      expect(shell.selected()).toBeNull();
    });

    it('clears the selection when empty space is clicked', () => {
      shell.selected.set('src/main.ts');
      render();

      click({ clientX: 1, clientY: 1 });

      expect(shell.selected()).toBeNull();
    });

    it('clears the selection on Escape', () => {
      shell.selected.set('src/main.ts');
      render();

      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
      fixture.detectChanges();

      expect(shell.selected()).toBeNull();
      expect(colorOf(0)).toEqual(rgb(COLORS.building));
    });

    it('keeps the selection on other keys', () => {
      shell.selected.set('src/main.ts');
      render();

      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));
      fixture.detectChanges();

      expect(shell.selected()).toBe('src/main.ts');
    });

    it('stops listening to the keyboard when destroyed', () => {
      shell.selected.set('src/main.ts');
      render();

      fixture.destroy();
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));

      expect(shell.selected()).toBe('src/main.ts');
    });
  });

  describe('hover', () => {
    it('marks the building hovered outside, such as in the explorer', () => {
      render();

      shell.hovered.set('src/app.ts');
      fixture.detectChanges();

      expect(colorOf(1)).toEqual(rgb(COLORS.hover));
    });

    it('keeps the selection color on a hovered selected building', () => {
      shell.selected.set('src/app.ts');
      render();

      shell.hovered.set('src/app.ts');
      fixture.detectChanges();

      expect(colorOf(1)).toEqual(rgb(COLORS.selected));
    });

    it('hovers the building under the pointer and names it next to the pointer', () => {
      render();

      moveOver(0);

      expect(shell.hovered()).toBe('src/main.ts');
      expect(colorOf(0)).toEqual(rgb(COLORS.hover));
      expect(tooltip()!.textContent!.trim()).toBe('main.ts');
      const { clientX, clientY } = pointAt(0);
      expect(tooltip()!.style.transform).toContain(`translate3d(${clientX}px, ${clientY}px, 0)`);
    });

    it('stops hovering when the pointer moves off the building', () => {
      render();
      moveOver(0);

      movePointer({ clientX: 1, clientY: 1 });

      expect(shell.hovered()).toBeNull();
      expect(colorOf(0)).toEqual(rgb(COLORS.building));
      expect(tooltip()).toBeNull();
    });

    it('moves the name with the pointer, once per frame', () => {
      render();
      moveOver(0);

      cityElement().dispatchEvent(new PointerEvent('pointermove', { clientX: 10, clientY: 10 }));
      cityElement().dispatchEvent(new PointerEvent('pointermove', { clientX: 20, clientY: 30 }));
      frame();

      expect(tooltip()!.style.transform).toContain('translate3d(20px, 30px, 0)');
    });

    it('keeps the name hidden when the hover ends before the next frame', () => {
      render();
      moveOver(0);
      cityElement().dispatchEvent(new PointerEvent('pointermove', { clientX: 20, clientY: 30 }));

      shell.hovered.set(null);
      fixture.detectChanges();
      frame();

      expect(tooltip()).toBeNull();
    });

    it('clears the hover of a building while the mouse is pressed on it', () => {
      render();
      moveOver(0);

      pointer('mousedown', pointAt(0));
      fixture.detectChanges();

      expect(shell.hovered()).toBeNull();
    });

    it('stops following the pointer when destroyed', () => {
      render();
      moveOver(0);
      cityElement().dispatchEvent(new PointerEvent('pointermove', { clientX: 20, clientY: 30 }));

      fixture.destroy();

      expect(vi.getTimerCount()).toBe(0);
    });

    it.each([
      { move: 'without a pending move', moved: false },
      { move: 'dropping its pending move', moved: true },
    ])('hides the name when the pointer leaves the city, $move', ({ moved }) => {
      render();
      moveOver(0);
      expect(tooltip()).not.toBeNull();
      if (moved) {
        cityElement().dispatchEvent(new PointerEvent('pointermove', { clientX: 20, clientY: 30 }));
      }

      cityElement().dispatchEvent(new PointerEvent('pointerleave'));
      fixture.detectChanges();

      expect(tooltip()).toBeNull();
      // Only the frame of the drawing loop is left.
      expect(vi.getTimerCount()).toBe(1);
    });

    it('ends keyboard navigation when the pointer moves over the city', () => {
      shell.keyboard.set(true);
      render();

      pointer('mousemove', pointAt(0));
      fixture.detectChanges();

      expect(shell.keyboard()).toBe(false);
    });
  });

  describe('camera', () => {
    it('zooms in with the wheel, but not further out than the whole city', () => {
      render();
      frames(300);
      const camera = renderer().lastCamera!;
      const distance = () => camera.position.length();
      const whole = distance();

      canvas().dispatchEvent(new WheelEvent('wheel', { deltaY: -500, cancelable: true }));
      frames(300);
      expect(distance()).toBeLessThan(whole);

      canvas().dispatchEvent(new WheelEvent('wheel', { deltaY: 100_000, cancelable: true }));
      frames(300);
      expect(distance()).toBeCloseTo(whole * 1.25, 0);
    });
  });

  describe('auto-rotation', () => {
    function cameraMovesBetweenFrames(): boolean {
      const before = renderer().lastCamera!.position.clone();
      frame();
      return renderer().lastCamera!.position.distanceTo(before) > 1e-6;
    }

    it('turns the city by itself only while it is on', () => {
      render();
      frames(300);
      expect(cameraMovesBetweenFrames()).toBe(false);

      shell.autoRotate.set(true);
      fixture.detectChanges();

      expect(cameraMovesBetweenFrames()).toBe(true);
    });
  });

  describe('when template hot reload renders a new container', () => {
    it.each([
      { pointer: 'outside the city', inside: false },
      { pointer: 'over the city', inside: true },
    ])('moves the canvas into it, with the pointer $pointer', async ({ inside }) => {
      render();
      if (inside) moveOver(0);
      const city = canvas();
      const replacement = document.createElement('div');
      replacement.className = 'code-city-container';

      element().querySelector('.code-city-container')!.replaceWith(replacement);

      await vi.waitFor(() => expect(replacement.contains(city)).toBe(true));
      expect(shell.hovered()).toBe(inside ? 'src/main.ts' : null);
    });
  });
});

describe('CodeCityComponent without WebGL', () => {
  it('shows an error instead of the city', () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    TestBed.configureTestingModule({
      imports: [getTranslocoModule()],
      providers: [
        {
          provide: LoggerService,
          useValue: MockService(LoggerService, { withContext: () => MockService(ContextLogger) }),
        },
      ],
    });
    const fixture = TestBed.createComponent(ShellComponent);

    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('[role="alert"]').textContent.trim()).toBe(
      'Could not show the code city. Refresh the page to try again.',
    );
  });
});
