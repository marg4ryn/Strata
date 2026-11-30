import { repoNameFromUrl } from './repo-name.utils';

describe('repoNameFromUrl', () => {
  it.each([
    ['https://github.com/owner/repo.git', 'owner/repo'],
    ['https://github.com/owner/repo', 'owner/repo'],
    ['https://gitlab.com/group/subgroup/repo.git', 'subgroup/repo'],
    ['https://github.com/owner/repo.github.io.git', 'owner/repo.github.io'],
    ['repo.git', 'repo'],
    ['', ''],
  ])('turns "%s" into "%s"', (url, expected) => {
    expect(repoNameFromUrl(url)).toBe(expected);
  });
});
