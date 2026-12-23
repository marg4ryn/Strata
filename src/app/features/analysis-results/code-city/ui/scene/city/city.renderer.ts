import * as THREE from 'three';

import {
  createScene,
  disposeScene,
  populateScene,
  resizeScene,
} from '../scene-setup/scene-setup.utils';
import type { RendererFactory, SceneResources } from '../scene-setup/scene-setup.utils';
import { updateCamera } from '../camera/camera.utils';
import type { CameraControls } from '../camera/camera.utils';
import type { CityNode, InstanceMap, ProcessedNode } from '../scene.model';

export class CityRenderer {
  private resources: SceneResources | null = null;
  private container: HTMLDivElement | null = null;
  private timer: THREE.Timer | null = null;
  private animationId: number | null = null;
  private canvasObserver: MutationObserver | null = null;
  private instancedMeshes: THREE.InstancedMesh[] = [];
  /** Fits the canvas to its container, which resizes with the window and the panels beside it. */
  private resizeObserver: ResizeObserver | null = null;

  constructor(private readonly createRenderer?: RendererFactory) {}

  get sceneResources(): SceneResources | null {
    return this.resources;
  }

  get meshes(): THREE.InstancedMesh[] {
    return this.instancedMeshes;
  }

  initialize(
    container: HTMLDivElement,
    data: CityNode,
    initialZoom: number,
    instanceMap: InstanceMap,
    hostElement: HTMLElement,
    onCanvasRestored: () => void,
  ): ProcessedNode {
    const resources = createScene(container, initialZoom, this.createRenderer);
    this.container = container;
    this.resources = resources;
    this.observeCanvasContainer(hostElement, onCanvasRestored);

    try {
      resources.mouse.set(Infinity, Infinity);

      const { rootData, meshes } = populateScene(data, resources.scene, instanceMap);
      this.instancedMeshes = meshes;
      return rootData;
    } catch (error) {
      this.destroy();
      throw error;
    }
  }

  start(controls: CameraControls, autoRotate: () => boolean, onFrame: () => void): void {
    const resources = this.resources;
    const container = this.container;
    if (!resources || !container || this.animationId !== null) return;

    const timer = new THREE.Timer();
    this.timer = timer;

    const animate = (timestamp?: number): void => {
      this.animationId = requestAnimationFrame(animate);
      timer.update(timestamp);
      const deltaTime = timer.getDelta();
      updateCamera(resources.camera, controls, autoRotate(), deltaTime);
      onFrame();
      resources.renderer.render(resources.scene, resources.camera);
    };
    animate();

    // Reads the container when called: a restored canvas may have moved to another one.
    this.resizeObserver = new ResizeObserver(() => {
      resizeScene(this.container!, resources.camera, resources.renderer);
    });
    this.resizeObserver.observe(container);
  }

  destroy(): void {
    this.canvasObserver?.disconnect();
    this.canvasObserver = null;

    this.resizeObserver?.disconnect();
    this.resizeObserver = null;
    if (this.animationId !== null) {
      cancelAnimationFrame(this.animationId);
      this.animationId = null;
    }
    if (this.timer) {
      this.timer.dispose();
      this.timer = null;
    }
    if (this.container && this.resources) {
      disposeScene(this.container, this.resources.scene, this.resources.renderer);
    }
    this.resources = null;
    this.container = null;
    this.instancedMeshes = [];
  }

  private observeCanvasContainer(hostElement: HTMLElement, onCanvasRestored: () => void): void {
    this.canvasObserver = new MutationObserver(() => {
      const resources = this.resources;
      const container = hostElement.querySelector<HTMLDivElement>('.code-city-container');
      if (!resources || !container) return;

      const canvas = resources.renderer.domElement;
      const containerChanged = this.container !== container;
      const canvasWasDetached = !container.contains(canvas);
      if (canvasWasDetached) container.appendChild(canvas);
      if (containerChanged && this.resizeObserver) {
        this.resizeObserver.unobserve(this.container!);
        this.resizeObserver.observe(container);
      }
      this.container = container;
      if (containerChanged || canvasWasDetached) {
        resizeScene(container, resources.camera, resources.renderer);
        onCanvasRestored();
      }
    });
    this.canvasObserver.observe(hostElement, { childList: true, subtree: true });
  }
}
