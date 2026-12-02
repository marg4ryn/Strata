import type * as THREE from 'three';

import { UNIT_CUBE } from '../scene.config';
import type { InstanceMap } from '../scene.model';
import { processNode } from '../layout/layout.utils';
import {
  createFakeRenderer,
  fake,
  file,
  folder,
  setSize,
} from '../scene-testing/scene-testing.utils';
import { createScene, disposeScene, populateScene, resizeScene } from './scene-setup.utils';

const CITY = folder('src', file('src/main.ts', 2, 3), file('src/app.ts', 1, 1));

describe('scene setup', () => {
  let container: HTMLDivElement;

  beforeEach(() => {
    container = document.createElement('div');
    setSize(container, 800, 400);
  });

  function newScene() {
    return createScene(container, 120, createFakeRenderer);
  }

  function renderer(resources: { renderer: THREE.WebGLRenderer }) {
    return fake(resources.renderer);
  }

  describe('createScene', () => {
    it('draws into a canvas in the container, sized to it', () => {
      const resources = newScene();

      expect(container.contains(resources.renderer.domElement)).toBe(true);
      expect(renderer(resources).size).toEqual({ width: 800, height: 400 });
      expect(renderer(resources).shadowMap.enabled).toBe(true);
      expect(resources.camera.aspect).toBe(2);
    });

    it('places the camera diagonally at the initial zoom', () => {
      const { camera } = newScene();

      expect(camera.position.toArray()).toEqual([120, 120, 120]);
    });

    it('keeps the camera aspect finite for a container without height', () => {
      setSize(container, 800, 0);

      expect(newScene().camera.aspect).toBe(800);
    });

    it('draws with WebGL by default, which jsdom does not provide', () => {
      vi.spyOn(console, 'error').mockImplementation(() => undefined);

      expect(() => createScene(container, 120)).toThrow(/WebGL/);
    });

    it('lights the scene', () => {
      const { scene } = newScene();

      expect(scene.children.map((child) => child.type)).toEqual([
        'AmbientLight',
        'DirectionalLight',
      ]);
    });
  });

  describe('populateScene', () => {
    it('adds the buildings, platforms and their edges of the city', () => {
      const { scene } = newScene();
      const instanceMap: InstanceMap = new Map();

      const { rootData, meshes } = populateScene(CITY, scene, instanceMap);

      expect(rootData).toEqual(processNode(CITY));
      expect(meshes.map((mesh) => [mesh.userData['type'], mesh.count])).toEqual([
        ['building', 2],
        ['platform', 1],
      ]);
      expect([...instanceMap.values()].map((data) => data.node.path)).toEqual([
        'src/main.ts',
        'src/app.ts',
        'src',
      ]);
      expect(scene.children.slice(2)).toHaveLength(2);
    });
  });

  describe('resizeScene', () => {
    it('fits the camera and the canvas to the new size of the container', () => {
      const resources = newScene();
      setSize(container, 600, 600);

      resizeScene(container, resources.camera, resources.renderer);

      expect(resources.camera.aspect).toBe(1);
      expect(renderer(resources).size).toEqual({ width: 600, height: 600 });
    });
  });

  describe('disposeScene', () => {
    it('removes the canvas and frees the renderer and the city meshes', () => {
      const resources = newScene();
      const { meshes } = populateScene(CITY, resources.scene, new Map());
      const materialDisposals = meshes.map((mesh) =>
        vi.spyOn(mesh.material as THREE.Material, 'dispose'),
      );
      const sharedCubeDispose = vi.spyOn(UNIT_CUBE, 'dispose');

      disposeScene(container, resources.scene, resources.renderer);

      expect(container.contains(resources.renderer.domElement)).toBe(false);
      expect(renderer(resources).disposed).toBe(true);
      for (const dispose of materialDisposals) expect(dispose).toHaveBeenCalledOnce();
      expect(sharedCubeDispose).not.toHaveBeenCalled();
    });

    it('frees the renderer even when its canvas has already left the container', () => {
      const resources = newScene();
      resources.renderer.domElement.remove();

      disposeScene(container, resources.scene, resources.renderer);

      expect(renderer(resources).disposed).toBe(true);
    });
  });
});
