import { TranslocoTestingModule } from '@jsverse/transloco';
import type { TranslocoTestingOptions } from '@jsverse/transloco';

import en from '../../../../assets/i18n/en.json';
import pl from '../../../../assets/i18n/pl.json';
import { translocoConfig } from '../transloco.config';

/**
 * Transloco for tests: real translations, loaded synchronously, configured like the app
 * (available languages, default language, re-rendering on language change).
 */
export function getTranslocoModule(options: TranslocoTestingOptions = {}) {
  return TranslocoTestingModule.forRoot({
    langs: { en, pl },
    translocoConfig: {
      ...translocoConfig,
      // Keep Transloco quiet in tests, as TranslocoTestingModule does by default.
      prodMode: true,
    },
    preloadLangs: true,
    ...options,
  });
}
