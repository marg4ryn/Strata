import { TestBed } from '@angular/core/testing';
import { TranslocoService } from '@jsverse/transloco';
import { MockService } from 'ng-mocks';

import { ContextLogger, LoggerService } from '@app/core/logger';
import { getTranslocoModule } from '@app/core/transloco';
import en from '../../../assets/i18n/en.json';
import pl from '../../../assets/i18n/pl.json';
import { LanguageFacade } from './language.facade';
import type { LangPreference } from './language.model';

/**
 * The language module is tested through its public API only. Everything inside it is real;
 * the boundaries are localStorage (jsdom), navigator.language and the console (silenced logger).
 */
describe('LanguageFacade', () => {
  const STORAGE_KEY = 'langPreference';

  beforeEach(() => {
    setBrowserLanguage('pl-PL');
    configure();
  });

  afterEach(() => {
    localStorage.clear();
    document.documentElement.removeAttribute('lang');
    document.querySelector('meta[name="description"]')?.remove();
  });

  function configure(): void {
    TestBed.configureTestingModule({
      imports: [getTranslocoModule()],
      providers: [
        {
          provide: LoggerService,
          useValue: MockService(LoggerService, { withContext: () => MockService(ContextLogger) }),
        },
      ],
    });
  }

  /** Simulates a fresh page load: new injector, same localStorage. */
  function restartApp(): void {
    TestBed.resetTestingModule();
    configure();
  }

  function setBrowserLanguage(language: string): void {
    vi.spyOn(navigator, 'language', 'get').mockReturnValue(language);
  }

  function saveRaw(value: string): void {
    localStorage.setItem(STORAGE_KEY, value);
  }

  function facade(): LanguageFacade {
    return TestBed.inject(LanguageFacade);
  }

  function appliedLanguage() {
    return {
      transloco: TestBed.inject(TranslocoService).getActiveLang(),
      html: document.documentElement.lang,
      description: document.querySelector('meta[name="description"]')?.getAttribute('content'),
    };
  }

  const english = { transloco: 'en', html: 'en', description: en.meta.description };
  const polish = { transloco: 'pl', html: 'pl', description: pl.meta.description };

  it('follows the system language before anything is loaded', () => {
    expect(facade().langPreference()).toBe('system');
  });

  describe('loading the saved preference', () => {
    it('follows the browser language when nothing is saved', () => {
      facade().loadLangPreference();

      expect(facade().langPreference()).toBe('system');
      expect(appliedLanguage()).toEqual(polish);
    });

    it('falls back to English when the browser language is not supported', () => {
      setBrowserLanguage('de-DE');

      facade().loadLangPreference();

      expect(appliedLanguage()).toEqual(english);
    });

    it('restores a saved language regardless of the browser language', () => {
      saveRaw('"en"');

      facade().loadLangPreference();

      expect(facade().langPreference()).toBe('en');
      expect(appliedLanguage()).toEqual(english);
    });

    it('follows the browser language when "system" is saved', () => {
      saveRaw('"system"');

      facade().loadLangPreference();

      expect(facade().langPreference()).toBe('system');
      expect(appliedLanguage()).toEqual(polish);
    });

    it.each([
      ['an unsupported language', '"de"'],
      ['corrupted data', '{not json'],
    ])('falls back to the system language when storage holds %s', (_, raw) => {
      saveRaw(raw);

      facade().loadLangPreference();

      expect(facade().langPreference()).toBe('system');
      expect(appliedLanguage()).toEqual(polish);
    });

    it('does not overwrite the saved preference', () => {
      saveRaw('"de"');

      facade().loadLangPreference();

      expect(localStorage.getItem(STORAGE_KEY)).toBe('"de"');
    });
  });

  describe('changing the preference', () => {
    beforeEach(() => {
      facade().loadLangPreference();
    });

    it('applies and saves a chosen language', () => {
      facade().setPreference('en');

      expect(facade().langPreference()).toBe('en');
      expect(appliedLanguage()).toEqual(english);
      expect(localStorage.getItem(STORAGE_KEY)).toBe('"en"');
    });

    it('applies the browser language and saves "system"', () => {
      facade().setPreference('en');
      facade().setPreference('system');

      expect(facade().langPreference()).toBe('system');
      expect(appliedLanguage()).toEqual(polish);
      expect(localStorage.getItem(STORAGE_KEY)).toBe('"system"');
    });

    it('treats an unsupported language as "system"', () => {
      facade().setPreference('de' as LangPreference);

      expect(facade().langPreference()).toBe('system');
      expect(appliedLanguage()).toEqual(polish);
      expect(localStorage.getItem(STORAGE_KEY)).toBe('"system"');
    });

    it('keeps the chosen language after the app restarts', () => {
      facade().setPreference('en');

      restartApp();
      facade().loadLangPreference();

      expect(facade().langPreference()).toBe('en');
      expect(appliedLanguage()).toEqual(english);
    });
  });
});
