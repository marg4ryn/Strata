import type { CityItem } from '../../../models/code-city.model';
import { searchNodes } from './node-search.utils';

function dir(name: string): CityItem {
  return { path: `/${name}`, name, type: 'dir' };
}

function file(name: string): CityItem {
  return { path: `/${name}`, name, type: 'file' };
}

function names(nodes: CityItem[]): string[] {
  return nodes.map((node) => node.name);
}

describe('searchNodes', () => {
  it('keeps the nodes whose name contains the query, in any case', () => {
    const nodes = [file('Search.ts'), file('main.ts'), dir('research')];

    expect(names(searchNodes(nodes, 'SEARCH', 'en'))).toEqual(['research', 'Search.ts']);
  });

  it('ignores spaces around the query', () => {
    const nodes = [file('main.ts'), file('app.ts')];

    expect(names(searchNodes(nodes, '  main ', 'en'))).toEqual(['main.ts']);
  });

  it('keeps every node for a blank query', () => {
    expect(names(searchNodes([file('b.ts'), file('a.ts')], ' ', 'en'))).toEqual(['a.ts', 'b.ts']);
  });

  it('puts folders before files, each by name', () => {
    const nodes = [file('b.ts'), dir('src'), file('a.ts'), dir('docs')];

    expect(names(searchNodes(nodes, '', 'en'))).toEqual(['docs', 'src', 'a.ts', 'b.ts']);
  });

  it('orders and matches names by the rules of the given language', () => {
    const nodes = [file('źródło.ts'), file('Żaba.ts'), file('zadanie.ts')];

    expect(names(searchNodes(nodes, '', 'pl'))).toEqual(['zadanie.ts', 'źródło.ts', 'Żaba.ts']);
    expect(names(searchNodes(nodes, 'ŹRÓD', 'pl'))).toEqual(['źródło.ts']);
  });

  it('lowercases with the rules of the given language', () => {
    // In Turkish, the dotted capital I lowercases to a plain "i".
    expect(names(searchNodes([file('index.ts')], 'İNDEX', 'tr'))).toEqual(['index.ts']);
  });

  it('leaves the given nodes as they were', () => {
    const nodes = [file('b.ts'), file('a.ts')];

    searchNodes(nodes, '', 'en');

    expect(names(nodes)).toEqual(['b.ts', 'a.ts']);
  });
});
