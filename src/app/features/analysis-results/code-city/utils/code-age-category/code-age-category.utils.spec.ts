import { codeAgeCategory } from './code-age-category.utils';

describe('codeAgeCategory', () => {
  it('calls code young up to 90 days, maturing up to a year, and stable after', () => {
    expect(codeAgeCategory(0)).toBe('young');
    expect(codeAgeCategory(90)).toBe('young');
    expect(codeAgeCategory(91)).toBe('mid');
    expect(codeAgeCategory(365)).toBe('mid');
    expect(codeAgeCategory(366)).toBe('old');
  });
});
