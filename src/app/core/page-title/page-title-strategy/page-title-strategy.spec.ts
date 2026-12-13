import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Title } from '@angular/platform-browser';
import { provideRouter, TitleStrategy } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { TranslocoService } from '@jsverse/transloco';

import { getTranslocoModule } from '@app/core/transloco';

import { PageTitleService } from '../page-title/page-title.service';
import { PageTitleStrategy } from './page-title-strategy';

@Component({ template: '' })
class PageStubComponent {}

describe('PageTitleStrategy', () => {
  let harness: RouterTestingHarness;

  beforeEach(async () => {
    TestBed.configureTestingModule({
      imports: [getTranslocoModule()],
      providers: [
        provideRouter([
          { path: '', component: PageStubComponent },
          { path: 'about', component: PageStubComponent, title: 'footer.about.title' },
          {
            path: 'analysis',
            children: [
              {
                path: 'hotspots',
                component: PageStubComponent,
                title: 'analysisResults.navbar.hotspots',
              },
            ],
          },
        ]),
        { provide: TitleStrategy, useClass: PageTitleStrategy },
      ],
    });
    TestBed.inject(TranslocoService).setActiveLang('en');
    harness = await RouterTestingHarness.create();
  });

  function tabTitle(): string {
    TestBed.tick();
    return TestBed.inject(Title).getTitle();
  }

  it('shows only the app name on a page without a title', async () => {
    await harness.navigateByUrl('/');
    expect(tabTitle()).toBe('Strata');
  });

  it('shows the translated page name before the app name', async () => {
    await harness.navigateByUrl('/about');
    expect(tabTitle()).toBe('About the tool | Strata');
  });

  it('puts the repository after the page name', async () => {
    TestBed.inject(PageTitleService).setRepoName('owner/repo');
    await harness.navigateByUrl('/analysis/hotspots');
    expect(tabTitle()).toBe('Hotspots - owner/repo | Strata');
  });

  it('drops the repository once it is cleared', async () => {
    const pageTitle = TestBed.inject(PageTitleService);
    pageTitle.setRepoName('owner/repo');
    await harness.navigateByUrl('/analysis/hotspots');
    pageTitle.setRepoName(null);
    expect(tabTitle()).toBe('Hotspots | Strata');
  });

  it('follows the language', async () => {
    await harness.navigateByUrl('/analysis/hotspots');
    TestBed.inject(TranslocoService).setActiveLang('pl');
    expect(tabTitle()).toBe('Hotspoty | Strata');
  });
});
