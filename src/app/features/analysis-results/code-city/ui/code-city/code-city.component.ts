import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  effect,
  inject,
  InjectionToken,
  input,
  model,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import type { AfterViewInit, OnDestroy } from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';
import * as THREE from 'three';

import { injectLogger } from '@app/core/logger';
import { InteractionController } from '../scene/interaction/interaction.controller';
import { CityRenderer } from '../scene/city/city.renderer';
import { createWebGLRenderer } from '../scene/scene-setup/scene-setup.utils';
import type { RendererFactory } from '../scene/scene-setup/scene-setup.utils';
import {
  AUTO_ROTATE_DELAY,
  calculateInitialZoom,
  calculateOptimalZoom,
  createCameraControls,
} from '../scene/camera/camera.utils';
import type { CameraControls } from '../scene/camera/camera.utils';
import {
  applyColorData,
  clearColorData,
  applyInteractionColor,
  restoreOriginalColor,
} from '../scene/highlight/highlight.utils';
import {
  createInstancePathMap,
  findInstanceByPath,
} from '../scene/instance-lookup/instance-lookup.utils';
import { COLORS } from '../scene/scene.config';
import type {
  CityNode,
  InstanceData,
  InstanceMap,
  InstancePathMap,
  PathColorData,
} from '../scene/scene.model';

/** Creates the city's WebGL renderer. Tests provide one that needs no WebGL. */
export const CITY_RENDERER_FACTORY = new InjectionToken<RendererFactory>('CITY_RENDERER_FACTORY', {
  factory: () => createWebGLRenderer,
});

@Component({
  selector: 'app-code-city',
  imports: [TranslocoPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './code-city.component.scss',
  templateUrl: './code-city.component.html',
})
export class CodeCityComponent implements AfterViewInit, OnDestroy {
  private readonly logger = injectLogger('CodeCityComponent');
  private readonly hostElement: HTMLElement = inject(ElementRef<HTMLElement>).nativeElement;

  cityNode = input<CityNode | null>(null);
  colorData = input<PathColorData[]>([]);
  autoRotate = input<boolean>(false);
  initialZoom = input<number>(250);

  selectedNodePath = model<string | null>(null);
  hoveredNodePath = model<string | null>(null);
  keyboardNavigationActive = model(false);

  protected readonly initializationFailed = signal(false);
  protected readonly hoveredNodeName = signal<string | null>(null);
  protected readonly pointerInside = signal(false);
  protected readonly cursorPosition = signal({ x: 0, y: 0 });

  private readonly wrapperRef = viewChild.required<ElementRef<HTMLDivElement>>('wrapper');
  private readonly containerRef = viewChild.required<ElementRef<HTMLDivElement>>('container');
  private readonly cityRenderer = new CityRenderer(inject(CITY_RENDERER_FACTORY));
  private sceneInitialZoom = this.initialZoom();
  private pointerFrameId: number | null = null;
  private latestCursorPosition = { x: 0, y: 0 };
  private latestClientPosition = { x: 0, y: 0 };
  private isPointerInside = false;
  private viewInitialized = false;
  private activeCityNode: CityNode | null = null;
  private interactionController: InteractionController | null = null;
  private hoveredInstance: InstanceData | null = null;
  private selectedInstance: InstanceData | null = null;
  private instancePathMap: InstancePathMap = new Map();
  private readonly instanceMap: InstanceMap = new Map();
  private readonly controls: CameraControls = createCameraControls(this.sceneInitialZoom);
  private readonly keydownHandler = (event: KeyboardEvent): void => this.handleKeyPress(event);
  private readonly pointerLeaveHandler = (): void => this.handlePointerLeave();
  private readonly pointerMoveHandler = (event: PointerEvent): void =>
    this.handlePointerMove(event);

  constructor() {
    effect(() => {
      const cityNode = this.cityNode();
      untracked(() => {
        if (this.viewInitialized && cityNode !== this.activeCityNode) {
          this.updateCity(cityNode);
        }
      });
    });

    effect(() => {
      this.selectCityNodeByPath(this.selectedNodePath());
    });

    effect(() => {
      this.setCityNodeHoverByPath(this.hoveredNodePath());
    });

    effect(() => {
      const colorData = this.colorData();
      clearColorData(this.instanceMap);
      if (colorData.length > 0) {
        applyColorData(colorData, this.instanceMap);
      }
      if (this.selectedInstance) {
        applyInteractionColor(this.selectedInstance, COLORS.selected);
      }
      // Pages may change their colors on hover, which would otherwise paint over the hover.
      if (this.hoveredInstance && this.hoveredInstance !== this.selectedInstance) {
        applyInteractionColor(this.hoveredInstance, COLORS.hover);
      }
    });

    effect(() => {
      if (this.autoRotate()) {
        this.controls.lastInteractionTime = Date.now() - AUTO_ROTATE_DELAY;
      }
    });
  }

  ngAfterViewInit(): void {
    this.startPointerTracking();
    this.viewInitialized = true;
    this.updateCity(this.cityNode());
    window.addEventListener('keydown', this.keydownHandler);
  }

  ngOnDestroy(): void {
    this.stopPointerTracking();
    this.cleanup();
    window.removeEventListener('keydown', this.keydownHandler);
  }

  private cleanup(): void {
    this.interactionController?.destroy();
    this.interactionController = null;
    this.resetCityNodeHover(false);
    this.deselectCityNode(false);
    this.cityRenderer.destroy();
    this.clearSelection();
  }

  private clearSelection(): void {
    this.hoveredInstance = null;
    this.selectedInstance = null;
    this.instanceMap.clear();
    this.instancePathMap.clear();
  }

  private updateCity(cityNode: CityNode | null): void {
    if (cityNode === this.activeCityNode) return;

    this.cleanup();
    this.activeCityNode = cityNode;
    this.initializationFailed.set(false);
    if (!cityNode) return;

    try {
      this.initThreeJS(cityNode);
    } catch (error) {
      this.logger.error('City initialization failed', { error });
      this.cleanup();
      this.initializationFailed.set(true);
    }
  }

  private startPointerTracking(): void {
    this.hostElement.addEventListener('pointermove', this.pointerMoveHandler, { passive: true });
    this.hostElement.addEventListener('pointerleave', this.pointerLeaveHandler);
  }

  private stopPointerTracking(): void {
    this.hostElement.removeEventListener('pointermove', this.pointerMoveHandler);
    this.hostElement.removeEventListener('pointerleave', this.pointerLeaveHandler);

    if (this.pointerFrameId !== null) {
      cancelAnimationFrame(this.pointerFrameId);
      this.pointerFrameId = null;
    }
  }

  private handlePointerMove(event: PointerEvent): void {
    const bounds = this.wrapperRef().nativeElement.getBoundingClientRect();

    this.latestClientPosition = { x: event.clientX, y: event.clientY };
    this.latestCursorPosition = {
      x: event.clientX - bounds.left,
      y: event.clientY - bounds.top,
    };
    this.isPointerInside = true;

    if (this.hoveredNodeName()) this.scheduleCursorUpdate();
  }

  private handlePointerLeave(): void {
    this.isPointerInside = false;
    if (this.pointerFrameId !== null) {
      cancelAnimationFrame(this.pointerFrameId);
      this.pointerFrameId = null;
    }

    this.pointerInside.set(false);
  }

  private scheduleCursorUpdate(): void {
    if (this.pointerFrameId !== null) return;

    this.pointerFrameId = requestAnimationFrame(() => {
      this.pointerFrameId = null;
      if (!this.isPointerInside || !this.hoveredNodeName()) return;

      this.cursorPosition.set(this.latestCursorPosition);
    });
  }

  private selectCityNode(instanceData: InstanceData, notify: boolean): void {
    if (this.selectedInstance && this.selectedInstance !== instanceData) {
      restoreOriginalColor(this.selectedInstance);
    }

    this.selectedInstance = instanceData;
    const mesh = instanceData.mesh;
    applyInteractionColor(instanceData, COLORS.selected);

    const matrix = new THREE.Matrix4();
    mesh.getMatrixAt(instanceData.instanceIndex, matrix);
    const position = new THREE.Vector3().setFromMatrixPosition(matrix);
    this.controls.targetCenter.copy(position);

    // A building can be selected only once the city is drawn, so the scene exists.
    const { camera } = this.cityRenderer.sceneResources!;
    this.controls.targetZoom = calculateOptimalZoom(instanceData, camera);
    this.controls.lastInteractionTime = Date.now();

    if (notify) {
      this.selectedNodePath.set(instanceData.node.path);
    }
  }

  private deselectCityNode(notify: boolean): void {
    if (this.selectedInstance) {
      restoreOriginalColor(this.selectedInstance);
      this.selectedInstance = null;
    }

    this.controls.targetCenter.set(0, 0.5, 0);
    this.controls.targetZoom = this.sceneInitialZoom;

    if (notify) {
      this.selectedNodePath.set(null);
    }
  }

  private selectCityNodeByPath(path: string | null): void {
    if (!path) {
      this.deselectCityNode(false);
      return;
    }

    const targetData = findInstanceByPath(this.instancePathMap, path);
    if (targetData) this.selectCityNode(targetData, false);
  }

  private setCityNodeHover(instanceData: InstanceData | null, notify: boolean): void {
    this.hoveredInstance = instanceData;
    this.hoveredNodeName.set(instanceData?.node.name ?? null);
    this.pointerInside.set(this.isPointerInside);
    if (instanceData && this.isPointerInside) {
      this.cursorPosition.set(this.latestCursorPosition);
    }

    if (instanceData && instanceData !== this.selectedInstance) {
      applyInteractionColor(instanceData, COLORS.hover);

      if (notify) {
        this.hoveredNodePath.set(instanceData.node.path);
      }
    }
  }

  private resetCityNodeHover(notify: boolean): void {
    const previousHoveredObject = this.hoveredInstance;
    if (previousHoveredObject && previousHoveredObject !== this.selectedInstance) {
      restoreOriginalColor(previousHoveredObject);
    }
    this.hoveredInstance = null;
    this.hoveredNodeName.set(null);

    if (notify) {
      this.hoveredNodePath.set(null);
    }
  }

  private setCityNodeHoverByPath(path: string | null): void {
    this.resetCityNodeHover(false);
    const targetData = path ? findInstanceByPath(this.instancePathMap, path) : undefined;
    if (targetData) this.setCityNodeHover(targetData, false);
  }

  private initThreeJS(data: CityNode): void {
    const rootData = this.cityRenderer.initialize(
      this.containerRef().nativeElement,
      data,
      this.initialZoom(),
      this.instanceMap,
      this.hostElement,
      () => {
        if (this.isPointerInside) {
          this.interactionController?.restorePointerPosition(
            this.latestClientPosition.x,
            this.latestClientPosition.y,
          );
        }
      },
    );
    const resources = this.cityRenderer.sceneResources!;

    this.instancePathMap = createInstancePathMap(this.instanceMap);

    this.sceneInitialZoom = calculateInitialZoom(rootData, resources.camera);
    this.controls.zoom = this.sceneInitialZoom;
    this.controls.targetZoom = this.sceneInitialZoom;
    applyColorData(this.colorData(), this.instanceMap);

    this.interactionController = new InteractionController({
      canvas: resources.renderer.domElement,
      camera: resources.camera,
      scene: resources.scene,
      raycaster: resources.raycaster,
      mouse: resources.mouse,
      meshes: this.cityRenderer.meshes,
      instanceMap: this.instanceMap,
      controls: this.controls,
      initialZoom: () => this.sceneInitialZoom,
      selectedInstance: () => this.selectedInstance,
      hoveredInstance: () => this.hoveredInstance,
      isHoverSuspended: () => this.keyboardNavigationActive(),
      onPointerActivity: () => this.keyboardNavigationActive.set(false),
      onSelect: (instanceData) => {
        if (!instanceData || instanceData === this.selectedInstance) {
          this.deselectCityNode(true);
        } else {
          this.selectCityNode(instanceData, true);
        }
      },
      onHover: (instanceData) => {
        this.resetCityNodeHover(true);
        this.setCityNodeHover(instanceData, true);
      },
    });

    this.selectCityNodeByPath(this.selectedNodePath());
    this.setCityNodeHoverByPath(this.hoveredNodePath());

    this.cityRenderer.start(
      this.controls,
      () => this.autoRotate(),
      () => this.interactionController?.checkHover(),
    );
  }

  private handleKeyPress(event: KeyboardEvent): void {
    if (event.key === 'Escape') {
      this.deselectCityNode(true);
    }
  }
}
