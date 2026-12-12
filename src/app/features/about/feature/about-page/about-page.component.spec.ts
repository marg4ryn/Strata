import { Component } from '@angular/core';
import type { ComponentFixture } from '@angular/core/testing';
import { TestBed } from '@angular/core/testing';
import { Location } from '@angular/common';
import { provideLocationMocks } from '@angular/common/testing';
import { Router, provideRouter } from '@angular/router';

import { getTranslocoModule } from '@app/core/transloco';
import en from '../../../../../assets/i18n/en.json';
import { AboutPageComponent } from './about-page.component';

@Component({ template: '' })
class BlankPageComponent {}

describe('AboutPageComponent', () => {
  let fixture: ComponentFixture<AboutPageComponent>;

  beforeEach(async () => {
    TestBed.configureTestingModule({
      imports: [getTranslocoModule()],
      providers: [
        provideRouter([
          { path: '', component: BlankPageComponent },
          { path: 'previous', component: BlankPageComponent },
          { path: 'about', component: AboutPageComponent },
        ]),
        provideLocationMocks(),
      ],
    });

    fixture = TestBed.createComponent(AboutPageComponent);
    fixture.detectChanges();
    await fixture.whenStable();
  });

  function page(): HTMLElement {
    return fixture.nativeElement;
  }

  function closeButton(): HTMLButtonElement {
    return page().querySelector('button')!;
  }

  describe('close button', () => {
    it('has a translated accessible name and tooltip', () => {
      expect(closeButton().getAttribute('aria-label')).toBe('Close');
      expect(closeButton().title).toBe('Close');
    });

    it('receives focus when the page opens', () => {
      expect(document.activeElement).toBe(closeButton());
    });

    it('returns to the previous page', async () => {
      const router = TestBed.inject(Router);
      await router.navigateByUrl('/previous');
      await router.navigateByUrl('/about');

      closeButton().click();
      await fixture.whenStable();

      expect(TestBed.inject(Location).path()).toBe('/previous');
    });

    it('goes to the start page when the page was opened directly', async () => {
      const router = TestBed.inject(Router);
      await router.navigateByUrl('/about');
      const back = vi.spyOn(TestBed.inject(Location), 'back');

      closeButton().click();
      await fixture.whenStable();

      expect(back).not.toHaveBeenCalled();
      expect(router.url).toBe('/');
    });
  });

  describe('scroll to top button', () => {
    let scrollTo: ReturnType<typeof vi.fn>;

    function scrollTopButton(): HTMLButtonElement {
      return page().querySelector('.about__footer button')!;
    }

    function prefersReducedMotion(reduce: boolean): void {
      vi.stubGlobal(
        'matchMedia',
        vi.fn((query: string) => ({
          matches: reduce && query === '(prefers-reduced-motion: reduce)',
        })),
      );
    }

    beforeEach(() => {
      scrollTo = vi.fn();
      vi.stubGlobal('scrollTo', scrollTo);
    });

    afterEach(() => {
      vi.unstubAllGlobals();
    });

    it('is the last element of the page and has a translated label', () => {
      const buttons = page().querySelectorAll('button');

      expect(buttons[buttons.length - 1]).toBe(scrollTopButton());
      expect(scrollTopButton().textContent!.trim()).toBe(en.common.scrollToTop);
    });

    it('smoothly scrolls the window to the top', () => {
      prefersReducedMotion(false);

      scrollTopButton().click();

      expect(scrollTo).toHaveBeenCalledWith({ top: 0, behavior: 'smooth' });
    });

    it('jumps to the top without animation when the user prefers reduced motion', () => {
      prefersReducedMotion(true);

      scrollTopButton().click();

      expect(scrollTo).toHaveBeenCalledWith({ top: 0, behavior: 'auto' });
    });

    it('moves focus to the close button at the top of the page', () => {
      prefersReducedMotion(false);
      scrollTopButton().focus();

      scrollTopButton().click();

      expect(document.activeElement).toBe(closeButton());
    });
  });

  it('shows the translated section titles in order', () => {
    const titles = Array.from(page().querySelectorAll('h3')).map((h3) => h3.textContent!.trim());

    expect(titles).toEqual([
      en.about.codeHistory.title,
      en.about.cityBuiltFromCode.title,
      en.about.applications.title,
      en.about.peopleBehindCode.title,
      en.about.targetAudience.title,
      en.about.limitations.title,
      en.about.technologies.title,
      en.about.team.title,
    ]);
  });

  it('links every team member to their GitHub profile', () => {
    const members = Array.from(
      page().querySelectorAll<HTMLAnchorElement>('.about__member-link'),
    ).map((link) => [link.textContent!.trim(), link.href]);

    expect(members).toEqual([
      ['Wiktor Piekarski', 'https://github.com/Vixoner'],
      ['Jan Powęski', 'https://github.com/marg4ryn'],
      ['Michał Sosnowski', 'https://github.com/SosnowskiMichal'],
      ['Michał Wąsiński', 'https://github.com/micwasi15'],
    ]);
  });

  it('opens every external link safely in a new tab', () => {
    const links = Array.from(page().querySelectorAll<HTMLAnchorElement>('a[href^="http"]'));

    expect(links.length).toBeGreaterThan(0);
    for (const link of links) {
      expect({ href: link.href, target: link.target, rel: link.rel }).toEqual({
        href: link.href,
        target: '_blank',
        rel: 'noopener noreferrer',
      });
    }
  });
});
