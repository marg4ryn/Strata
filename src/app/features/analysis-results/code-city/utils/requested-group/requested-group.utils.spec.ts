import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter, withComponentInputBinding } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';

import { requestedGroup } from './requested-group.utils';

/** A page whose selected group a link can set with the `type` query parameter. */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<p>{{ selected() }}</p>`,
})
class PageComponent {
  readonly type = input<string>();
  readonly selected = requestedGroup(this.type, 'type');
}

describe('requestedGroup', () => {
  let harness: RouterTestingHarness;
  let router: Router;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([{ path: 'page', component: PageComponent }], withComponentInputBinding()),
      ],
    });
    router = TestBed.inject(Router);
  });

  afterEach(() => {
    harness?.fixture.destroy();
  });

  async function open(url: string): Promise<PageComponent> {
    harness = await RouterTestingHarness.create(url);
    await settle();
    return harness.routeDebugElement!.componentInstance;
  }

  async function settle(): Promise<void> {
    await harness.fixture.whenStable();
    harness.detectChanges();
  }

  it('selects nothing without the parameter', async () => {
    const page = await open('/page');

    expect(page.selected()).toBeNull();
    expect(router.url).toBe('/page');
  });

  it('selects the group in the parameter and removes it from the address, keeping the others', async () => {
    const page = await open('/page?type=TypeScript&other=1');

    expect(page.selected()).toBe('TypeScript');
    expect(router.url).toBe('/page?other=1');
  });

  it('selects the group again when a link sets it after it was let go on the page', async () => {
    const page = await open('/page?type=TypeScript');
    page.selected.set(null);

    await router.navigateByUrl('/page?type=TypeScript');
    await settle();

    expect(page.selected()).toBe('TypeScript');
    expect(router.url).toBe('/page');
  });

  it('selects another group when a link sets it', async () => {
    const page = await open('/page?type=TypeScript');

    await router.navigateByUrl('/page?type=CSS');
    await settle();

    expect(page.selected()).toBe('CSS');
  });
});
