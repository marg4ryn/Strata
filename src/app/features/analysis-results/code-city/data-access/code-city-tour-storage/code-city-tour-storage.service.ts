import { Service, inject } from '@angular/core';

import { StorageService } from '@app/core/storage';

/** Whether the user has already been through the tour of the Code City, for every analysis. */
@Service()
export class CodeCityTourStorageService {
  private readonly storage = inject(StorageService);

  private readonly seenKey = 'codeCityTourSeen';

  wasSeen(): boolean {
    return this.storage.getItem<boolean>(localStorage, this.seenKey) === true;
  }

  markSeen(): void {
    this.storage.setItem<boolean>(localStorage, this.seenKey, true);
  }
}
