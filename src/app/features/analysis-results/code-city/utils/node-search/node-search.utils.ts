import type { CityNodeType } from '../../../models/code-city.model';

interface NamedNode {
  name: string;
  type: CityNodeType;
}

/**
 * The nodes whose name contains the query, in any case, folders first and then by name, in the
 * order of the given language. A blank query keeps every node.
 */
export function searchNodes<T extends NamedNode>(
  nodes: readonly T[],
  query: string,
  lang: string,
): T[] {
  const needle = query.trim().toLocaleLowerCase(lang);
  return nodes
    .filter((node) => node.name.toLocaleLowerCase(lang).includes(needle))
    .sort((a, b) => {
      if (a.type !== b.type) return a.type === 'dir' ? -1 : 1;
      return a.name.localeCompare(b.name, lang, { sensitivity: 'accent' });
    });
}
