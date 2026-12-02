import * as THREE from 'three';

import type { InstanceData, ProcessedNode } from '../scene.model';
import {
  AUTO_ROTATE_DELAY,
  beginCameraDrag,
  calculateInitialZoom,
  calculateOptimalZoom,
  createCameraControls,
  rotateCameraFromPointer,
  updateCamera,
  updateMousePosition,
  zoomCameraFromWheel,
} from './camera.utils';
import type { CameraControls } from './camera.utils';

const NOW = new Date(2026, 0, 15, 12, 0).getTime();

/** The distance at which 400 units fit a 60° field of view, with the 1.5x margin. */
const FIT_400 = (400 / 2 / Math.tan(Math.PI / 6)) * 1.5;

function platform(width: number, depth: number): ProcessedNode {
  return { width, depth, height: 1, children: [], positions: [] };
}

function instance(type: InstanceData['type'], width: number, depth: number): InstanceData {
  return { type, width, depth } as InstanceData;
}

function pointer(clientX: number, clientY: number): MouseEvent {
  return new MouseEvent('mousemove', { clientX, clientY });
}

describe('camera', () => {
  let camera: THREE.PerspectiveCamera;
  let controls: CameraControls;

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(NOW);
    camera = new THREE.PerspectiveCamera(60);
    controls = createCameraControls(120);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('starts at the initial zoom, already allowed to turn by itself', () => {
    expect(controls).toMatchObject({
      isDragging: false,
      zoom: 120,
      targetZoom: 120,
      rotation: controls.targetRotation,
      lastInteractionTime: NOW - AUTO_ROTATE_DELAY,
    });
    expect(controls.currentCenter.toArray()).toEqual([0, 0.5, 0]);
  });

  describe('zoom to fit', () => {
    it('fits the wider side of the city into the view', () => {
      expect(calculateInitialZoom(platform(400, 300), camera)).toBeCloseTo(FIT_400);
      expect(calculateInitialZoom(platform(300, 400), camera)).toBeCloseTo(FIT_400);
    });

    it('stays at least 100 units away from a small city', () => {
      expect(calculateInitialZoom(platform(10, 10), camera)).toBe(100);
    });

    it('fits a selected platform like the whole city', () => {
      expect(calculateOptimalZoom(instance('platform', 400, 300), camera)).toBeCloseTo(FIT_400);
    });

    it('shows a selected building from 100 units, whatever its size', () => {
      expect(calculateOptimalZoom(instance('building', 400, 300), camera)).toBe(100);
    });
  });

  describe('updateMousePosition', () => {
    const canvas = { left: 100, top: 50, width: 200, height: 100 } as DOMRect;

    it.each([
      { at: 'the top left corner', x: 100, y: 50, position: [-1, 1] },
      { at: 'the center', x: 200, y: 100, position: [0, 0] },
      { at: 'the bottom right corner', x: 300, y: 150, position: [1, -1] },
    ])('maps a pointer at $at of the canvas to $position', ({ x, y, position }) => {
      const mouse = new THREE.Vector2();

      updateMousePosition(mouse, pointer(x, y), canvas);

      expect(mouse.toArray()).toEqual(position);
    });

    it('keeps the position while the canvas has no size', () => {
      const mouse = new THREE.Vector2(0.5, 0.5);

      updateMousePosition(mouse, pointer(10, 10), { ...canvas, width: 0 } as DOMRect);

      expect(mouse.toArray()).toEqual([0.5, 0.5]);
    });
  });

  describe('dragging', () => {
    it('turns the camera around and tilts it with the pointer', () => {
      controls.rotationVelocity = { x: 1, y: 1 };
      beginCameraDrag(controls, pointer(100, 100));
      expect(controls.rotationVelocity).toEqual({ x: 0, y: 0 });

      rotateCameraFromPointer(controls, pointer(200, 150));

      expect(controls.isDragging).toBe(true);
      expect(controls.targetRotation.y).toBeCloseTo(0.8 - 100 * 0.003);
      expect(controls.targetRotation.x).toBeCloseTo(0.5 + 50 * 0.003);
      expect(controls.lastInteractionTime).toBe(NOW);
    });

    it.each([
      { direction: 'down', y: 2000, pitch: Math.PI / 2 },
      { direction: 'up', y: -2000, pitch: 0 },
    ])('stops tilting at $pitch when dragged far $direction', ({ y, pitch }) => {
      beginCameraDrag(controls, pointer(0, 0));

      rotateCameraFromPointer(controls, pointer(0, y));

      expect(controls.targetRotation.x).toBe(pitch);
    });
  });

  describe('zoomCameraFromWheel', () => {
    beforeEach(() => {
      controls.targetZoom = 100;
    });

    it('zooms in proportion to the current zoom', () => {
      zoomCameraFromWheel(controls, 100, 120);

      expect(controls.targetZoom).toBeCloseTo(100 + 100 * 0.0007 * 100);
    });

    it('stops zooming out at 1.25 times the initial zoom', () => {
      zoomCameraFromWheel(controls, 10_000, 120);

      expect(controls.targetZoom).toBe(150);
    });

    it('stops zooming in at 40 units', () => {
      zoomCameraFromWheel(controls, -10_000, 120);

      expect(controls.targetZoom).toBe(40);
    });
  });

  describe('updateCamera', () => {
    /** Runs frames until the camera has settled on its targets. */
    function settle(): void {
      for (let i = 0; i < 500; i++) updateCamera(camera, controls, false, 1 / 60);
    }

    it('puts the camera at the zoom distance from the center, looking at it', () => {
      controls.targetCenter.set(10, 0, -5);
      controls.lastInteractionTime = NOW;

      settle();

      const center = controls.targetCenter;
      expect(camera.position.distanceTo(center)).toBeCloseTo(120);
      const lookingAt = camera.getWorldDirection(new THREE.Vector3());
      const toCenter = center.clone().sub(camera.position).normalize();
      expect(lookingAt.distanceTo(toCenter)).toBeCloseTo(0);
    });

    it('eases toward its targets the same way at any frame rate', () => {
      const slow = createCameraControls(120);
      const fast = createCameraControls(120);
      slow.targetZoom = fast.targetZoom = 60;

      updateCamera(camera, slow, false, 1 / 30);
      updateCamera(camera, fast, false, 1 / 60);
      updateCamera(camera, fast, false, 1 / 60);

      expect(slow.zoom).toBeGreaterThan(60);
      expect(slow.zoom).toBeLessThan(120);
      expect(fast.zoom).toBeCloseTo(slow.zoom);
    });

    it('treats a long pause, such as an inactive tab, as a short frame', () => {
      const paused = createCameraControls(120);
      const short = createCameraControls(120);
      paused.targetZoom = short.targetZoom = 60;

      updateCamera(camera, paused, false, 10);
      updateCamera(camera, short, false, 0.1);

      expect(paused.zoom).toBe(short.zoom);
    });

    it.each([
      { case: 'when it is on and the user has been idle for 5s', autoRotate: true, idle: 5001 },
      { case: 'not when it is off', autoRotate: false, idle: 5001 },
      { case: 'not right after the user interacted', autoRotate: true, idle: 4999 },
    ])('turns by itself $case', ({ autoRotate, idle }) => {
      controls.lastInteractionTime = NOW - idle;
      const before = controls.targetRotation.y;

      updateCamera(camera, controls, autoRotate, 0.1);

      const turned = autoRotate && idle > AUTO_ROTATE_DELAY;
      expect(controls.targetRotation.y).toBeCloseTo(before + (turned ? 0.05 * 0.1 : 0));
    });

    it('keeps turning after a drag is released, slowing down until it stops', () => {
      controls.lastInteractionTime = NOW;
      controls.rotationVelocity = { x: 1, y: 1 };
      const before = { ...controls.targetRotation };
      const velocity = Math.pow(0.001, 0.1);

      updateCamera(camera, controls, false, 0.1);

      expect(controls.rotationVelocity.x).toBeCloseTo(velocity);
      expect(controls.rotationVelocity.y).toBeCloseTo(velocity);
      expect(controls.targetRotation.x).toBeCloseTo(before.x + velocity * 0.1);
      expect(controls.targetRotation.y).toBeCloseTo(before.y + velocity * 0.1);

      for (let i = 0; i < 10; i++) updateCamera(camera, controls, false, 0.1);
      expect(controls.rotationVelocity).toEqual({ x: 0, y: 0 });
    });

    it('does not coast while the user is still dragging', () => {
      controls.lastInteractionTime = NOW;
      controls.isDragging = true;
      controls.rotationVelocity = { x: 0, y: 1 };
      const before = controls.targetRotation.y;

      updateCamera(camera, controls, false, 0.1);

      expect(controls.rotationVelocity.y).toBe(1);
      expect(controls.targetRotation.y).toBe(before);
    });

    it('keeps the camera between the horizon and top-down', () => {
      controls.lastInteractionTime = NOW;
      controls.targetRotation.x = 3;

      updateCamera(camera, controls, false, 0.1);

      expect(controls.targetRotation.x).toBe(Math.PI / 2);
    });
  });
});
