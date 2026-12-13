import type { ApplicationConfig } from '@angular/core';
import { provideBrowserGlobalErrorListeners, provideAppInitializer, inject } from '@angular/core';
import {
  provideRouter,
  TitleStrategy,
  withComponentInputBinding,
  withInMemoryScrolling,
} from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { registerLocaleData } from '@angular/common';
import localeEn from '@angular/common/locales/en';
import localePl from '@angular/common/locales/pl';
import { provideTransloco } from '@jsverse/transloco';

import { routes } from './app.routes';
import { translocoConfig } from './core/transloco/transloco.config';
import { TranslocoLoaderService } from './core/transloco/transloco-loader/transloco-loader.service';
import { LanguageFacade } from './core/language/language.facade';
import { PageTitleStrategy } from './core/page-title';
import { NotificationsFacade } from './features/notifications/notifications.facade';
import { AnalysisHistoryFacade } from './features/analysis-history/analysis-history.facade';
import { AnalysisRunFacade } from './features/analysis-run/analysis-run.facade';

registerLocaleData(localePl);
registerLocaleData(localeEn);

function initializeLanguage(): void {
  return inject(LanguageFacade).loadLangPreference();
}

function initializeNotifications(): void {
  return inject(NotificationsFacade).loadNotifications();
}

function initializeAnalysisHistory(): void {
  return inject(AnalysisHistoryFacade).loadAnalysisHistory();
}

function initializeAnalysisRunReconnect(): void {
  return inject(AnalysisRunFacade).tryToReconnect();
}

export const appConfig: ApplicationConfig = {
  providers: [
    // Infrastructure
    provideRouter(
      routes,
      withComponentInputBinding(),
      withInMemoryScrolling({ scrollPositionRestoration: 'top' }),
    ),
    provideBrowserGlobalErrorListeners(),
    provideHttpClient(),
    { provide: TitleStrategy, useClass: PageTitleStrategy },

    // Integrations
    provideTransloco({
      config: translocoConfig,
      loader: TranslocoLoaderService,
    }),

    // App initializers
    provideAppInitializer(initializeAnalysisRunReconnect),
    provideAppInitializer(initializeAnalysisHistory),
    provideAppInitializer(initializeNotifications),
    provideAppInitializer(initializeLanguage),
  ],
};
