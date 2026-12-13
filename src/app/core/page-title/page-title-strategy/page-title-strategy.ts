import { Injectable, inject } from '@angular/core';
import { TitleStrategy } from '@angular/router';
import type { RouterStateSnapshot } from '@angular/router';

import { PageTitleService } from '../page-title/page-title.service';

/** Reads the route `title` as a translation key of the page name. */
@Injectable({ providedIn: 'root' })
export class PageTitleStrategy extends TitleStrategy {
  private readonly pageTitle = inject(PageTitleService);

  override updateTitle(snapshot: RouterStateSnapshot): void {
    this.pageTitle.setPage(this.buildTitle(snapshot) ?? null);
  }
}
