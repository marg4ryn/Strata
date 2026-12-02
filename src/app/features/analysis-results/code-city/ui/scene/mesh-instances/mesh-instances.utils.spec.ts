import * as THREE from 'three';

import { createAllInstancedMeshes, instanceMapKey } from './mesh-instances.utils';
import type { InstanceBuffer } from './mesh-instances.utils';
import type { CityNode } from '../scene.model';

function makeCityNode(overrides: Partial<CityNode>): CityNode {
  return {
    name: 'test',
    path: '/test',
    type: 'file',
    ...overrides,
  };
}

function getInstanceCenter(mesh: THREE.InstancedMesh, index = 0): THREE.Vector3 {
  const matrix = new THREE.Matrix4();
  mesh.getMatrixAt(index, matrix);
  return new THREE.Vector3().setFromMatrixPosition(matrix);
}

describe('instanceMapKey', () => {
  it('combines the instance type and index', () => {
    expect(instanceMapKey('building', 3)).toBe('building_3');
    expect(instanceMapKey('platform', 0)).toBe('platform_0');
  });
});

describe('createAllInstancedMeshes', () => {
  it('creates a building mesh with the expected transform and instance data', () => {
    const node = makeCityNode({ width: 10, height: 20 });
    const instanceBuffer: InstanceBuffer = {
      building: [
        {
          node,
          width: 2,
          depth: 6,
          matrix: new THREE.Matrix4().makeScale(2, 4, 6).setPosition(5, 4, 7),
        },
      ],
      platform: [],
    };

    const result = createAllInstancedMeshes(instanceBuffer);

    expect(result.group.children).toHaveLength(1);
    expect(result.meshes).toHaveLength(1);

    const mesh = result.meshes[0];
    expect(mesh).toBeInstanceOf(THREE.InstancedMesh);
    expect(mesh.count).toBe(1);
    expect(mesh.userData).toEqual({ type: 'building', isInstanced: true });
    expect(getInstanceCenter(mesh)).toEqual(new THREE.Vector3(5, 4, 7));
    expect(result.instanceEntries).toEqual([
      [
        'building_0',
        {
          node,
          width: 2,
          depth: 6,
          mesh,
          instanceIndex: 0,
          type: 'building',
        },
      ],
    ]);
  });

  it('returns no meshes when no geometry was collected', () => {
    const instanceBuffer: InstanceBuffer = { building: [], platform: [] };

    const result = createAllInstancedMeshes(instanceBuffer);

    expect(result.group.children).toEqual([]);
    expect(result.meshes).toEqual([]);
    expect(result.instanceEntries).toEqual([]);
  });

  it('uses only the explicitly supplied instance buffer', () => {
    const node = makeCityNode({ width: 1, height: 1 });
    const populatedBuffer: InstanceBuffer = {
      building: [{ node, width: 1, depth: 1, matrix: new THREE.Matrix4() }],
      platform: [],
    };
    const emptyBuffer: InstanceBuffer = { building: [], platform: [] };

    expect(createAllInstancedMeshes(populatedBuffer).meshes[0].count).toBe(1);
    expect(createAllInstancedMeshes(emptyBuffer).meshes).toEqual([]);
    expect(populatedBuffer.building).toHaveLength(1);
  });
});
