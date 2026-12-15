import { Service, inject } from '@angular/core';

import { StorageService } from '@app/core/storage';

/** How the user has sized the column of panels beside the Code City, kept for every analysis. */
export interface CodeCityLayout {
  /** In pixels. */
  sidebarWidth: number;
  /**
   * The upper panel's share of the column's height, in percent. Near 0 or 100, one of the panels
   * is closed.
   */
  upperPanelShare: number;
}

@Service()
export class CodeCityLayoutStorageService {
  private readonly storage = inject(StorageService);

  private readonly layoutKey = 'codeCityLayout';

  getLayout(): Partial<CodeCityLayout> | null {
    return this.storage.getItem<Partial<CodeCityLayout>>(localStorage, this.layoutKey);
  }

  saveLayout(layout: CodeCityLayout): void {
    this.storage.setItem<CodeCityLayout>(localStorage, this.layoutKey, layout);
  }
}
