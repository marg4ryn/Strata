import { Service, inject, signal } from '@angular/core';
import { toObservable } from '@angular/core/rxjs-interop';
import { Title } from '@angular/platform-browser';
import { TranslocoService } from '@jsverse/transloco';
import { combineLatest, of, switchMap } from 'rxjs';

const APP_NAME = 'Strata';

/**
 * Keeps the browser tab title as "page - repository | Strata".
 * The page comes as a translation key, so the title follows the language.
 */
@Service()
export class PageTitleService {
  private readonly title = inject(Title);
  private readonly transloco = inject(TranslocoService);

  private readonly pageKey = signal<string | null>(null);
  private readonly repoName = signal<string | null>(null);

  constructor() {
    const page$ = toObservable(this.pageKey).pipe(
      switchMap((key) => (key ? this.transloco.selectTranslate<string>(key) : of(null))),
    );
    combineLatest([page$, toObservable(this.repoName)]).subscribe(([page, repo]) =>
      this.title.setTitle(pageTitle(page, repo)),
    );
  }

  setPage(key: string | null): void {
    this.pageKey.set(key);
  }

  setRepoName(name: string | null): void {
    this.repoName.set(name || null);
  }
}

export function pageTitle(page: string | null, repo: string | null): string {
  const parts = [page, repo].filter(Boolean).join(' - ');
  return parts ? `${parts} | ${APP_NAME}` : APP_NAME;
}
