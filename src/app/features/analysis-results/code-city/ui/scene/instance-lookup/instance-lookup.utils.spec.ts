import * as THREE from 'three';

import type { InstanceData, InstanceMap } from '../scene.model';
import { createScene, populateScene } from '../scene-setup/scene-setup.utils';
import { createFakeRenderer, file, folder, setSize } from '../scene-testing/scene-testing.utils';
import {
  createInstancePathMap,
  findInstanceAtPointer,
  findInstanceByPath,
} from './instance-lookup.utils';

describe('instance lookup', () => {
  describe('createInstancePathMap', () => {
    it('indexes instances by path and keeps the first entry for duplicate paths', () => {
      const first = { node: { path: '/src/file.ts' } } as InstanceData;
      const duplicate = { node: { path: '/src/file.ts' } } as InstanceData;
      const other = { node: { path: '/src/other.ts' } } as InstanceData;
      const instanceMap: InstanceMap = new Map([
        ['building_0', first],
        ['building_1', duplicate],
        ['building_2', other],
      ]);

      const pathMap = createInstancePathMap(instanceMap);

      expect(pathMap.size).toBe(2);
      expect(findInstanceByPath(pathMap, '/src/file.ts')).toBe(first);
      expect(findInstanceByPath(pathMap, '/src/other.ts')).toBe(other);
      expect(findInstanceByPath(pathMap, '/missing.ts')).toBeUndefined();
    });
  });

  /** One building in the middle of its platform, seen from straight above. */
  describe('findInstanceAtPointer', () => {
    const CITY = folder('src', file('src/main.ts'));
    const CENTER = new THREE.Vector2(0, 0);
    let scene: THREE.Scene;
    let camera: THREE.PerspectiveCamera;
    let instanceMap: InstanceMap;

    beforeEach(() => {
      const container = document.createElement('div');
      setSize(container, 200, 200);
      ({ scene, camera } = createScene(container, 300, createFakeRenderer));
      instanceMap = new Map();
      populateScene(CITY, scene, instanceMap);
      camera.position.set(0, 300, 0.01);
      camera.lookAt(0, 0, 0);
    });

    function find(pointer = CENTER): InstanceData | null {
      return findInstanceAtPointer(
        camera,
        new THREE.Raycaster(),
        pointer,
        scene.children,
        instanceMap,
        true,
      );
    }

    it('finds the building under the pointer', () => {
      expect(find()?.node.path).toBe('src/main.ts');
    });

    it('finds nothing over empty space', () => {
      expect(find(new THREE.Vector2(-1, 1))).toBeNull();
    });

    it('looks through objects that are not city instances, such as edges', () => {
      const cover = new THREE.Mesh(new THREE.BoxGeometry(100, 1, 100));
      cover.position.y = 200;
      // The renderer updates world matrices before drawing; nothing draws here.
      cover.updateMatrixWorld();
      scene.add(cover);

      expect(find()?.node.path).toBe('src/main.ts');
    });

    it('looks through instances that are no longer in the instance map', () => {
      const building = [...instanceMap.entries()].find(([, data]) => data.type === 'building')!;
      instanceMap.delete(building[0]);

      expect(find()?.node.path).toBe('src');
    });
  });
});
