import { createCameraControls } from '../camera/camera.utils';
import type { CityNode, InstanceMap } from '../scene.model';
import { processNode } from '../layout/layout.utils';
import {
  createFakeRenderer,
  fake,
  FakeResizeObserver,
  file,
  folder,
  setSize,
} from '../scene-testing/scene-testing.utils';
import type { FakeWebGLRenderer } from '../scene-testing/scene-testing.utils';
import { CityRenderer } from './city.renderer';

const CITY = folder('src', file('src/main.ts', 2, 3), file('src/app.ts', 1, 1));

/** Renders like the code city component: a host element with the canvas container inside. */
describe('CityRenderer', () => {
  let cityRenderer: CityRenderer;
  let host: HTMLElement;
  let container: HTMLDivElement;
  let instanceMap: InstanceMap;
  let onCanvasRestored: ReturnType<typeof vi.fn<() => void>>;

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['requestAnimationFrame', 'cancelAnimationFrame'] });
    FakeResizeObserver.latest = null;
    vi.stubGlobal('ResizeObserver', FakeResizeObserver);
    cityRenderer = new CityRenderer(createFakeRenderer);
    host = document.createElement('div');
    container = createContainer();
    host.appendChild(container);
    document.body.appendChild(host);
    instanceMap = new Map();
    onCanvasRestored = vi.fn<() => void>();
  });

  afterEach(() => {
    cityRenderer.destroy();
    host.remove();
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  function createContainer(width = 800, height = 400): HTMLDivElement {
    const element = document.createElement('div');
    element.className = 'code-city-container';
    setSize(element, width, height);
    return element;
  }

  function initialize(city: CityNode = CITY) {
    return cityRenderer.initialize(container, city, 120, instanceMap, host, onCanvasRestored);
  }

  function renderer(): FakeWebGLRenderer {
    return fake(cityRenderer.sceneResources!.renderer);
  }

  function canvas(): HTMLCanvasElement {
    return renderer().domElement;
  }

  function start(onFrame = vi.fn<() => void>()) {
    cityRenderer.start(createCameraControls(120), () => false, onFrame);
    return onFrame;
  }

  describe('initialize', () => {
    it('builds the city in a canvas in the container and returns its layout', () => {
      expect(initialize()).toEqual(processNode(CITY));
      expect(container.contains(canvas())).toBe(true);
      expect(cityRenderer.meshes.map((mesh) => mesh.userData['type'])).toEqual([
        'building',
        'platform',
      ]);
      expect(instanceMap.size).toBe(3);
    });

    it('keeps the pointer outside the city until it moves over it', () => {
      initialize();

      expect(cityRenderer.sceneResources!.mouse.toArray()).toEqual([Infinity, Infinity]);
    });

    it('frees everything when the city cannot be built', () => {
      expect(() => initialize(null as unknown as CityNode)).toThrow();

      expect(container.querySelector('canvas')).toBeNull();
      expect(cityRenderer.sceneResources).toBeNull();
    });
  });

  describe('start', () => {
    it('draws a frame at once and then on every animation frame', () => {
      initialize();

      const onFrame = start();
      expect(renderer().renderCount).toBe(1);

      vi.advanceTimersToNextFrame();
      vi.advanceTimersToNextFrame();
      expect(renderer().renderCount).toBe(3);
      expect(onFrame).toHaveBeenCalledTimes(3);
    });

    it('moves the camera to the controls on every frame', () => {
      initialize();
      const { camera } = cityRenderer.sceneResources!;
      const before = camera.position.clone();

      start();

      expect(camera.position.equals(before)).toBe(false);
    });

    it('does not start a second drawing loop', () => {
      initialize();
      start();
      start();

      vi.advanceTimersToNextFrame();

      expect(renderer().renderCount).toBe(2);
    });

    it('does nothing before the city is initialized', () => {
      const onFrame = start();

      vi.advanceTimersToNextFrame();

      expect(onFrame).not.toHaveBeenCalled();
    });

    it('fits the canvas to the container when the container is resized', () => {
      initialize();
      start();
      setSize(container, 600, 300);

      FakeResizeObserver.latest!.resize();

      expect(FakeResizeObserver.latest!.observed).toEqual(new Set([container]));
      expect(renderer().size).toEqual({ width: 600, height: 300 });
    });
  });

  describe('destroy', () => {
    it('stops drawing, stops following resizes and frees the scene', () => {
      initialize();
      start();
      const fake = renderer();

      cityRenderer.destroy();
      vi.advanceTimersToNextFrame();
      setSize(container, 600, 300);
      FakeResizeObserver.latest!.resize();

      expect(fake.renderCount).toBe(1);
      expect(fake.size).toEqual({ width: 800, height: 400 });
      expect(fake.disposed).toBe(true);
      expect(container.contains(fake.domElement)).toBe(false);
      expect(cityRenderer.sceneResources).toBeNull();
      expect(cityRenderer.meshes).toEqual([]);
    });

    it('can be called before the city is initialized', () => {
      expect(() => cityRenderer.destroy()).not.toThrow();
    });
  });

  describe('when the view re-renders its container', () => {
    beforeEach(() => {
      initialize();
    });

    it('moves the canvas into a new container and fits it', async () => {
      const replacement = createContainer(500, 500);

      container.replaceWith(replacement);

      await vi.waitFor(() => expect(onCanvasRestored).toHaveBeenCalledOnce());
      expect(replacement.contains(canvas())).toBe(true);
      expect(renderer().size).toEqual({ width: 500, height: 500 });
    });

    it('follows the size of the new container', async () => {
      start();
      const replacement = createContainer(500, 500);

      container.replaceWith(replacement);
      await vi.waitFor(() => expect(onCanvasRestored).toHaveBeenCalledOnce());
      setSize(replacement, 300, 200);
      FakeResizeObserver.latest!.resize();

      expect(FakeResizeObserver.latest!.observed).toEqual(new Set([replacement]));
      expect(renderer().size).toEqual({ width: 300, height: 200 });
    });

    it('puts the canvas back when it was removed from the container', async () => {
      canvas().remove();

      await vi.waitFor(() => expect(onCanvasRestored).toHaveBeenCalledOnce());
      expect(container.contains(canvas())).toBe(true);
    });

    it('ignores other changes in the view', async () => {
      host.appendChild(document.createElement('span'));
      await Promise.resolve();

      expect(onCanvasRestored).not.toHaveBeenCalled();
    });

    it('ignores the view while it has no container', async () => {
      container.remove();
      await Promise.resolve();

      expect(onCanvasRestored).not.toHaveBeenCalled();
    });

    it('stops watching the view when destroyed', async () => {
      cityRenderer.destroy();

      container.replaceWith(createContainer());
      await Promise.resolve();

      expect(onCanvasRestored).not.toHaveBeenCalled();
    });
  });
});
