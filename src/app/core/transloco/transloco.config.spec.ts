import type { Translation } from '@jsverse/transloco';

import en from '../../../assets/i18n/en.json';
import pl from '../../../assets/i18n/pl.json';
import { translocoConfig } from './transloco.config';

const TRANSLATIONS: Record<string, Translation> = { en, pl };

const AVAILABLE_LANGS = translocoConfig.availableLangs as string[];
const DEFAULT_LANG = translocoConfig.defaultLang!;

/** Flattens nested translations into a map of dotted keys, e.g. "common.ariaLabel.moreInfo". */
function flatten(translation: Translation, prefix = ''): Map<string, unknown> {
  return new Map(
    Object.entries(translation).flatMap(([key, value]) =>
      value !== null && typeof value === 'object'
        ? [...flatten(value as Translation, `${prefix}${key}.`)]
        : [[`${prefix}${key}`, value]],
    ),
  );
}

describe('translation files', () => {
  it('exist for exactly the available languages', () => {
    expect(Object.keys(TRANSLATIONS).sort()).toEqual([...AVAILABLE_LANGS].sort());
  });

  it.each(AVAILABLE_LANGS.filter((lang) => lang !== DEFAULT_LANG))(
    '"%s" has the same keys as the default language',
    (lang) => {
      const expected = [...flatten(TRANSLATIONS[DEFAULT_LANG]).keys()].sort();

      expect([...flatten(TRANSLATIONS[lang]).keys()].sort()).toEqual(expected);
    },
  );

  it.each(AVAILABLE_LANGS)('"%s" has no empty translations', (lang) => {
    const empty = [...flatten(TRANSLATIONS[lang])]
      .filter(([, value]) => typeof value !== 'string' || value.trim() === '')
      .map(([key]) => key);

    expect(empty).toEqual([]);
  });
});
