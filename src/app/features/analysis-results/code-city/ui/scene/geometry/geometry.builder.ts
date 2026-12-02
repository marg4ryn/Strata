import * as THREE from 'three';

import { addBoxEdgesToMerge, createEdgesMesh } from '../edges/edges.utils';
import type { EdgeInfo } from '../edges/edges.utils';
import { createAllInstancedMeshes } from '../mesh-instances/mesh-instances.utils';
import type { InstanceBuffer } from '../mesh-instances/mesh-instances.utils';
import type { CityNode, InstanceMap, InstanceType, ProcessedNode } from '../scene.model';

export interface CodeCityGeometry {
  group: THREE.Group;
  meshes: THREE.InstancedMesh[];
  edges: THREE.InstancedMesh;
}

export class GeometryBuilder {
  build(node: CityNode, nodeData: ProcessedNode, instanceMap: InstanceMap): CodeCityGeometry {
    const instanceBuffer: InstanceBuffer = { building: [], platform: [] };
    const edgeBuffer: EdgeInfo[] = [];
    this.collectGeometry(node, nodeData, { x: 0, y: 0, z: 0 }, instanceBuffer, edgeBuffer);

    const edges = createEdgesMesh(edgeBuffer);
    const { group, meshes, instanceEntries } = createAllInstancedMeshes(instanceBuffer);
    for (const [key, value] of instanceEntries) instanceMap.set(key, value);

    return { group, meshes, edges };
  }

  private collectGeometry(
    node: CityNode,
    nodeData: ProcessedNode,
    baseCenter: THREE.Vector3Like,
    instanceBuffer: InstanceBuffer,
    edgeBuffer: EdgeInfo[],
  ): void {
    const type: InstanceType =
      node.height !== undefined && node.width !== undefined ? 'building' : 'platform';
    const matrix = new THREE.Matrix4()
      .makeScale(nodeData.width, nodeData.height, nodeData.depth)
      .setPosition(baseCenter.x, baseCenter.y + nodeData.height / 2, baseCenter.z);

    instanceBuffer[type].push({
      node,
      width: nodeData.width,
      depth: nodeData.depth,
      matrix,
    });
    addBoxEdgesToMerge(edgeBuffer, matrix);

    if (type === 'building') return;

    const originX = baseCenter.x - nodeData.width / 2;
    const originZ = baseCenter.z - nodeData.depth / 2;
    const childY = baseCenter.y + nodeData.height;

    node.children?.forEach((child, index) => {
      const { centerX, centerZ } = nodeData.positions[index];
      this.collectGeometry(
        child,
        nodeData.children[index],
        { x: originX + centerX, y: childY, z: originZ + centerZ },
        instanceBuffer,
        edgeBuffer,
      );
    });
  }
}
