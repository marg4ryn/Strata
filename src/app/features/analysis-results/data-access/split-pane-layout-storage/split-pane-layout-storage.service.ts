import { Service, inject } from '@angular/core';

import { StorageService } from '@app/core/storage';

/** How the user has sized a column of panels, kept for every analysis. */
export interface SplitPaneLayout {
  /** In pixels. Below the least width of an open column, the column is closed. */
  sidebarWidth: number;
  /**
   * The upper panel's share of the column's height, in percent. Near 0 or 100, one of the panels
   * is closed.
   */
  upperPanelShare: number;
}

/** Keeps the layout of each column of panels under its own key. */
@Service()
export class SplitPaneLayoutStorageService {
  private readonly storage = inject(StorageService);

  getLayout(key: string): Partial<SplitPaneLayout> | null {
    return this.storage.getItem<Partial<SplitPaneLayout>>(localStorage, key);
  }

  saveLayout(key: string, layout: SplitPaneLayout): void {
    this.storage.setItem<SplitPaneLayout>(localStorage, key, layout);
  }
}
