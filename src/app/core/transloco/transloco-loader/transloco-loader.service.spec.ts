import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { firstValueFrom } from 'rxjs';

import { TranslocoLoaderService } from './transloco-loader.service';

describe('TranslocoLoaderService', () => {
  let service: TranslocoLoaderService;
  let backend: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });

    service = TestBed.inject(TranslocoLoaderService);
    backend = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    backend.verify();
  });

  it.each(['en', 'pl'])('loads the "%s" translation file from the assets', async (lang) => {
    const translation = { hello: 'world' };

    const result = firstValueFrom(service.getTranslation(lang));
    const request = backend.expectOne(`/assets/i18n/${lang}.json`);
    expect(request.request.method).toBe('GET');
    request.flush(translation);

    await expect(result).resolves.toEqual(translation);
  });

  it('propagates a failed load', async () => {
    const result = firstValueFrom(service.getTranslation('en'));

    backend
      .expectOne('/assets/i18n/en.json')
      .flush('Not found', { status: 404, statusText: 'Not Found' });

    await expect(result).rejects.toMatchObject({ status: 404 });
  });
});
