/** Test doubles and fixtures for the code city scene specs. */
import type * as THREE from 'three';

import type { CityNode } from '../scene.model';
import type { RendererFactory } from '../scene-setup/scene-setup.utils';

/** A WebGLRenderer that draws nothing, but records what it was asked to do. jsdom has no WebGL. */
export class FakeWebGLRenderer {
  readonly domElement = document.createElement('canvas');
  readonly shadowMap = { enabled: false };
  size = { width: 0, height: 0 };
  renderCount = 0;
  disposed = false;
  /** What the last frame drew, to inspect the city as it is on screen. */
  lastScene: THREE.Scene | null = null;
  lastCamera: THREE.Camera | null = null;

  setSize(width: number, height: number): void {
    this.size = { width, height };
  }

  render(scene: THREE.Scene, camera: THREE.Camera): void {
    this.renderCount++;
    this.lastScene = scene;
    this.lastCamera = camera;
  }

  dispose(): void {
    this.disposed = true;
  }
}

export const createFakeRenderer: RendererFactory = () =>
  new FakeWebGLRenderer() as unknown as THREE.WebGLRenderer;

/** The fake behind a renderer created by createFakeRenderer. */
export function fake(renderer: THREE.WebGLRenderer): FakeWebGLRenderer {
  return renderer as unknown as FakeWebGLRenderer;
}

/** A file, drawn as a building. */
export function file(path: string, width = 1, height = 1): CityNode {
  return { name: path.split('/').pop()!, path, type: 'file', width, height };
}

/** A folder, drawn as a platform under its children. */
export function folder(path: string, ...children: CityNode[]): CityNode {
  return { name: path.split('/').pop() || path, path, type: 'dir', children };
}

/** Gives a container the size jsdom cannot lay out. */
export function setSize(element: HTMLElement, width: number, height: number): void {
  Object.defineProperties(element, {
    clientWidth: { configurable: true, value: width },
    clientHeight: { configurable: true, value: height },
  });
}

/** Lets a test resize the observed elements. */
export class FakeResizeObserver {
  static latest: FakeResizeObserver | null = null;

  readonly observed = new Set<Element>();

  constructor(private readonly callback: ResizeObserverCallback) {
    FakeResizeObserver.latest = this;
  }

  observe(element: Element): void {
    this.observed.add(element);
  }

  unobserve(element: Element): void {
    this.observed.delete(element);
  }

  disconnect(): void {
    this.observed.clear();
  }

  resize(): void {
    if (this.observed.size > 0) this.callback([], this as unknown as ResizeObserver);
  }
}
