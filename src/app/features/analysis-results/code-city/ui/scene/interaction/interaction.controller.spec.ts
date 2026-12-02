import { createCameraControls } from '../camera/camera.utils';
import type { CameraControls } from '../camera/camera.utils';
import type { InstanceData, InstanceMap } from '../scene.model';
import { createScene, populateScene } from '../scene-setup/scene-setup.utils';
import type { SceneResources } from '../scene-setup/scene-setup.utils';
import { createFakeRenderer, file, folder, setSize } from '../scene-testing/scene-testing.utils';
import { InteractionController } from './interaction.controller';

const NOW = new Date(2026, 0, 15, 12, 0).getTime();

/** One building in the middle of its platform, seen from straight above on a 200px canvas. */
const CITY = folder('src', file('src/main.ts'));
const CENTER = { x: 100, y: 100 };
const OUTSIDE_CITY = { x: 1, y: 1 };

describe('InteractionController', () => {
  let resources: SceneResources;
  let canvas: HTMLCanvasElement;
  let instanceMap: InstanceMap;
  let controls: CameraControls;
  let controller: InteractionController;
  let hovered: InstanceData | null;
  let selected: InstanceData | null;
  let hoverSuspended: boolean;
  let onHover: ReturnType<typeof vi.fn<(data: InstanceData | null) => void>>;
  let onSelect: ReturnType<typeof vi.fn<(data: InstanceData | null) => void>>;
  let onPointerActivity: ReturnType<typeof vi.fn<() => void>>;

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(NOW);

    const container = document.createElement('div');
    setSize(container, 200, 200);
    resources = createScene(container, 300, createFakeRenderer);
    instanceMap = new Map();
    const { meshes } = populateScene(CITY, resources.scene, instanceMap);
    resources.camera.position.set(0, 300, 0.01);
    resources.camera.lookAt(0, 0, 0);

    canvas = resources.renderer.domElement;
    canvas.getBoundingClientRect = () =>
      ({ left: 0, top: 0, right: 200, bottom: 200, width: 200, height: 200 }) as DOMRect;

    controls = createCameraControls(300);
    hovered = null;
    selected = null;
    hoverSuspended = false;
    onHover = vi.fn((data) => {
      hovered = data;
    });
    onSelect = vi.fn((data) => {
      selected = data;
    });
    onPointerActivity = vi.fn();

    controller = new InteractionController({
      ...resources,
      canvas,
      meshes,
      instanceMap,
      controls,
      initialZoom: () => 300,
      selectedInstance: () => selected,
      hoveredInstance: () => hovered,
      isHoverSuspended: () => hoverSuspended,
      onPointerActivity,
      onSelect,
      onHover,
    });
  });

  afterEach(() => {
    controller.destroy();
    vi.useRealTimers();
  });

  function instance(path: string): InstanceData {
    return [...instanceMap.values()].find((data) => data.node.path === path)!;
  }

  function mouse(type: string, at = CENTER, button = 0): void {
    canvas.dispatchEvent(new MouseEvent(type, { clientX: at.x, clientY: at.y, button }));
  }

  function moveOver(at = CENTER): void {
    mouse('mouseenter', at);
    mouse('mousemove', at);
  }

  function click(at = CENTER, { heldFor = 0, movedBy = 0 } = {}): void {
    mouse('mousedown', at);
    vi.setSystemTime(Date.now() + heldFor);
    mouse('mouseup', { x: at.x + movedBy, y: at.y });
  }

  describe('hover', () => {
    it('reports the building under the pointer on a frame', () => {
      moveOver();

      controller.checkHover();

      expect(hovered).toBe(instance('src/main.ts'));
    });

    it('reports nothing over empty space, once the last check is 33ms old', () => {
      moveOver();
      controller.checkHover(1000);
      mouse('mousemove', OUTSIDE_CITY);

      controller.checkHover(1032);
      expect(hovered).toBe(instance('src/main.ts'));

      controller.checkHover(1033);
      expect(hovered).toBeNull();
    });

    it('reports a change only', () => {
      moveOver();
      controller.checkHover(1000);
      controller.checkHover(2000);

      expect(onHover).toHaveBeenCalledOnce();
    });

    it('ignores the pointer before it enters the canvas', () => {
      mouse('mousemove');

      controller.checkHover(1000);

      expect(onHover).not.toHaveBeenCalled();
    });

    it('clears the hover and stops dragging when the pointer leaves the canvas', () => {
      moveOver();
      controller.checkHover(1000);
      mouse('mousedown');

      mouse('mouseleave');

      expect(hovered).toBeNull();
      expect(controls.isDragging).toBe(false);
      expect(resources.mouse.toArray()).toEqual([Infinity, Infinity]);
      controller.checkHover(2000);
      expect(hovered).toBeNull();
    });

    it('hovers nothing while the camera is dragged', () => {
      moveOver();
      mouse('mousedown');

      controller.checkHover(1000);

      expect(onHover).toHaveBeenCalledWith(null);
    });

    it('leaves a hover set from the keyboard while pointer hover is suspended', () => {
      moveOver();
      hoverSuspended = true;

      controller.checkHover(1000);
      mouse('mouseleave');

      expect(onHover).not.toHaveBeenCalled();
    });
  });

  describe('restorePointerPosition', () => {
    it('checks the hover at once where the pointer is', () => {
      controller.restorePointerPosition(CENTER.x, CENTER.y);

      expect(hovered).toBe(instance('src/main.ts'));
    });

    it('treats a pointer outside the canvas as gone', () => {
      moveOver();

      controller.restorePointerPosition(500, 500);
      controller.checkHover(5000);

      expect(onHover).not.toHaveBeenCalled();
    });
  });

  describe('click', () => {
    it('selects the clicked building', () => {
      click();

      expect(selected).toBe(instance('src/main.ts'));
    });

    it('clears the selection when empty space is clicked', () => {
      selected = instance('src/main.ts');
      mouse('mousemove', OUTSIDE_CITY);

      click(OUTSIDE_CITY);

      expect(onSelect).toHaveBeenCalledWith(null);
    });

    it.each([
      { gesture: 'a drag of 15px', movedBy: 15, heldFor: 0 },
      { gesture: 'a press of 200ms', movedBy: 0, heldFor: 200 },
    ])('does not select after $gesture', ({ movedBy, heldFor }) => {
      click(CENTER, { movedBy, heldFor });

      expect(onSelect).not.toHaveBeenCalled();
    });

    it('ignores other mouse buttons', () => {
      mouse('mousedown', CENTER, 2);
      mouse('mouseup', CENTER, 2);

      expect(controls.isDragging).toBe(false);
      expect(onSelect).not.toHaveBeenCalled();
      expect(onPointerActivity).not.toHaveBeenCalled();
    });

    it('clears the hover of a building that is not selected when the mouse is pressed', () => {
      hovered = instance('src/main.ts');

      mouse('mousedown');

      expect(onHover).toHaveBeenCalledWith(null);
    });

    it('keeps the hover of the selected building when the mouse is pressed', () => {
      hovered = selected = instance('src/main.ts');

      mouse('mousedown');

      expect(onHover).not.toHaveBeenCalled();
    });
  });

  describe('camera', () => {
    it('turns the camera while the pointer drags it, and stops on release', () => {
      const before = controls.targetRotation.y;
      mouse('mousedown');

      mouse('mousemove', { x: CENTER.x + 50, y: CENTER.y });
      expect(controls.targetRotation.y).toBeLessThan(before);

      mouse('mouseup', { x: CENTER.x + 50, y: CENTER.y });
      expect(controls.isDragging).toBe(false);
    });

    it('zooms with the wheel instead of scrolling the page', () => {
      const wheel = new WheelEvent('wheel', { deltaY: -100, cancelable: true });

      canvas.dispatchEvent(wheel);

      expect(controls.targetZoom).toBeLessThan(300);
      expect(wheel.defaultPrevented).toBe(true);
    });

    it('reports pointer activity, which pauses the automatic rotation', () => {
      mouse('mousemove');
      mouse('mousedown');

      expect(onPointerActivity).toHaveBeenCalledTimes(2);
    });
  });

  it('stops listening to the canvas when destroyed', () => {
    controller.destroy();

    moveOver();
    click();
    canvas.dispatchEvent(new WheelEvent('wheel', { deltaY: -100 }));

    expect(onPointerActivity).not.toHaveBeenCalled();
    expect(onSelect).not.toHaveBeenCalled();
    expect(controls.targetZoom).toBe(300);
  });
});
