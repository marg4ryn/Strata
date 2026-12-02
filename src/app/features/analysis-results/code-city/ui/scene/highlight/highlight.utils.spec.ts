import * as THREE from 'three';

import { GeometryBuilder } from '../geometry/geometry.builder';
import { processNode } from '../layout/layout.utils';
import type { InstanceMap } from '../scene.model';
import { file, folder } from '../scene-testing/scene-testing.utils';
import {
  applyColorData,
  applyInteractionColor,
  clearColorData,
  getColorDataForPath,
  restoreOriginalColor,
} from './highlight.utils';

const RED = 0xff0000;
const MAGENTA = 0xff00ff;
const CITY = folder('src', file('src/a.ts'), file('src/b.ts'));

/** Colors are compared in three's linear space, where white and red have exact components. */
const WHITE_RGB = [1, 1, 1];
const RED_RGB = [1, 0, 0];

describe('highlight', () => {
  let instanceMap: InstanceMap;

  beforeEach(() => {
    instanceMap = new Map();
    new GeometryBuilder().build(CITY, processNode(CITY), instanceMap);
  });

  afterEach(() => {
    // The colors of the city are module state, so forget them between tests.
    clearColorData(new Map());
  });

  function instance(path: string) {
    return [...instanceMap.values()].find((data) => data.node.path === path)!;
  }

  function colorOf(path: string): number[] {
    const data = instance(path);
    const color = new THREE.Color();
    data.mesh.getColorAt(data.instanceIndex, color);
    return color.toArray().map((component) => Number(component.toFixed(6)));
  }

  describe('applyColorData', () => {
    it.each([
      { intensity: 0, rgb: WHITE_RGB },
      { intensity: 0.25, rgb: [1, 0.5, 0.5] },
      { intensity: 0.5, rgb: RED_RGB },
      { intensity: 1, rgb: RED_RGB },
      { intensity: -1, rgb: WHITE_RGB },
    ])('tints a building toward its color by twice its intensity ($intensity)', (data) => {
      applyColorData([{ path: 'src/a.ts', color: RED, intensity: data.intensity }], instanceMap);

      expect(colorOf('src/a.ts')).toEqual(data.rgb);
    });

    it('leaves buildings without data and platforms as they are', () => {
      applyColorData([{ path: 'src/a.ts', color: RED, intensity: 1 }], instanceMap);

      expect(colorOf('src/b.ts')).toEqual(WHITE_RGB);
      expect(colorOf('src')).toEqual(WHITE_RGB);
    });

    it('remembers the color data of each path', () => {
      applyColorData([{ path: 'src/a.ts', color: RED, intensity: 0.3 }], instanceMap);

      expect(getColorDataForPath('src/a.ts')).toEqual({ color: RED, intensity: 0.3 });
      expect(getColorDataForPath('src/b.ts')).toBeUndefined();
    });
  });

  describe('clearColorData', () => {
    it('turns every building white again and forgets the color data', () => {
      applyColorData(
        ['src/a.ts', 'src/b.ts'].map((path) => ({ path, color: RED, intensity: 1 })),
        instanceMap,
      );

      clearColorData(instanceMap);

      expect([colorOf('src/a.ts'), colorOf('src/b.ts')]).toEqual([WHITE_RGB, WHITE_RGB]);
      expect(getColorDataForPath('src/a.ts')).toBeUndefined();
    });
  });

  describe('hover and selection colors', () => {
    it('shows an interaction color, then restores the color of the data', () => {
      applyColorData([{ path: 'src/a.ts', color: RED, intensity: 1 }], instanceMap);

      applyInteractionColor(instance('src/a.ts'), MAGENTA);
      expect(colorOf('src/a.ts')).toEqual([1, 0, 1]);

      restoreOriginalColor(instance('src/a.ts'));
      expect(colorOf('src/a.ts')).toEqual(RED_RGB);
    });

    it('restores white for a building without data', () => {
      applyInteractionColor(instance('src/b.ts'), MAGENTA);

      restoreOriginalColor(instance('src/b.ts'));

      expect(colorOf('src/b.ts')).toEqual(WHITE_RGB);
    });
  });
});
