import {
  countLeadAuthors,
  developerColors,
  DEVELOPER_COLORS,
  NO_AUTHOR,
} from './developer-colors.utils';
import type { LeadAuthorsDetails } from '../../../models/lead-authors.model';

function led(path: string, leadAuthor: string | null): LeadAuthorsDetails {
  return { path, leadAuthor } as LeadAuthorsDetails;
}

describe('countLeadAuthors', () => {
  it('counts the files each developer leads, and the files without a lead author', () => {
    const counts = countLeadAuthors([
      led('a.ts', 'Anna'),
      led('b.ts', 'Bob'),
      led('c.ts', 'Anna'),
      led('d.ts', null),
    ]);

    expect(Object.fromEntries(counts)).toEqual({ Anna: 2, Bob: 1, [NO_AUTHOR]: 1 });
  });
});

describe('developerColors', () => {
  it('gives the first colors to the developers who lead the most files', () => {
    const colors = developerColors(
      new Map([
        ['Bob', 1],
        ['Anna', 3],
      ]),
      'en',
    );

    expect(colors.get('Anna')).toBe(DEVELOPER_COLORS[0]);
    expect(colors.get('Bob')).toBe(DEVELOPER_COLORS[1]);
  });

  it('orders developers who lead as many files by name', () => {
    const colors = developerColors(
      new Map([
        ['Ola', 1],
        ['Łucja', 1],
      ]),
      'pl',
    );

    expect([...colors.keys()]).toEqual(['Łucja', 'Ola']);
  });

  it('repeats the palette when there are more developers than colors', () => {
    const counts = new Map(DEVELOPER_COLORS.map((_, i) => [`dev${i}`, 100 - i]));
    counts.set('last', 1);

    expect(developerColors(counts, 'en').get('last')).toBe(DEVELOPER_COLORS[0]);
  });
});
