import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';

import { environment } from '@env/environment';
import type { HttpRequestOptions } from './http.service';
import { HttpService } from './http.service';

type Method = 'GET' | 'POST' | 'PUT' | 'DELETE';

const BODY = { name: 'value' };

describe('HttpService', () => {
  let service: HttpService;
  let backend: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });

    service = TestBed.inject(HttpService);
    backend = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    backend.verify();
  });

  function send(method: Method, path: string, options?: HttpRequestOptions): Promise<unknown> {
    switch (method) {
      case 'GET':
        return service.get(path, options);
      case 'POST':
        return service.post(path, BODY, options);
      case 'PUT':
        return service.put(path, BODY, options);
      case 'DELETE':
        return service.delete(path, options);
    }
  }

  const METHODS: Method[] = ['GET', 'POST', 'PUT', 'DELETE'];

  it.each(METHODS)(
    'sends %s requests to the API and resolves with the response',
    async (method) => {
      const response = send(method, '/users/1');

      const request = backend.expectOne(`${environment.apiUrl}/users/1`);
      expect(request.request.method).toBe(method);
      request.flush({ id: 1 });

      await expect(response).resolves.toEqual({ id: 1 });
    },
  );

  it.each(['/users/1', 'users/1'])(
    'joins the path "%s" to the API URL with one slash',
    async (path) => {
      const response = service.get(path);

      backend.expectOne(`${environment.apiUrl}/users/1`).flush({});

      await response;
    },
  );

  it.each<[Method, unknown]>([
    ['POST', BODY],
    ['PUT', BODY],
  ])('sends the body with %s requests', async (method, body) => {
    const response = send(method, '/users');

    const request = backend.expectOne(`${environment.apiUrl}/users`);
    expect(request.request.body).toEqual(body);
    request.flush({});

    await response;
  });

  it.each(METHODS)('serializes query params of %s requests', async (method) => {
    const response = send(method, '/users', { params: { page: 2, limit: 10, active: true } });

    backend.expectOne(`${environment.apiUrl}/users?page=2&limit=10&active=true`).flush({});

    await response;
  });

  it.each(METHODS)('sends custom headers with %s requests', async (method) => {
    const response = send(method, '/users', { headers: { 'X-Custom-Header': 'value' } });

    const request = backend.expectOne(`${environment.apiUrl}/users`);
    expect(request.request.headers.get('X-Custom-Header')).toBe('value');
    request.flush({});

    await response;
  });

  it.each(METHODS)('rejects %s requests with the HTTP error', async (method) => {
    const response = send(method, '/users/999');

    backend
      .expectOne(`${environment.apiUrl}/users/999`)
      .flush('Not found', { status: 404, statusText: 'Not Found' });

    await expect(response).rejects.toMatchObject({ status: 404 });
  });
});
