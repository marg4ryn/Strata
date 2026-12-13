import type { PathColorData } from '../../ui/scene/scene.model';

/** A file in the city, with the group it belongs to and the color of that group. */
export interface GroupedFile {
  path: string;
  group: string;
  color: number;
}

/**
 * The colors of the files in the city: every file in the color of its group, or, while a group is
 * active, only the files of that group, so they stand out from the rest.
 */
export function groupColorData(
  files: readonly GroupedFile[],
  activeGroup: string | null,
): PathColorData[] {
  return files
    .filter((file) => activeGroup === null || file.group === activeGroup)
    .map((file) => ({ path: file.path, color: file.color, intensity: 1 }));
}
