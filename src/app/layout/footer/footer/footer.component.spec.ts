import { Component } from '@angular/core';
import type { ComponentFixture } from '@angular/core/testing';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';

import { getTranslocoModule } from '@app/core/transloco';
import { FooterComponent } from './footer.component';

@Component({ template: '' })
class BlankPageComponent {}

describe('FooterComponent', () => {
  let fixture: ComponentFixture<FooterComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [getTranslocoModule()],
      providers: [
        provideRouter([
          { path: '', component: BlankPageComponent },
          { path: 'about', component: BlankPageComponent },
        ]),
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(FooterComponent);
    await navigate('/');
  });

  async function navigate(url: string): Promise<void> {
    await TestBed.inject(Router).navigateByUrl(url);
    fixture.detectChanges();
    await fixture.whenStable();
  }

  function aboutLink(): HTMLAnchorElement {
    return fixture.nativeElement.querySelector('a');
  }

  it('shows the copyright, hidden from assistive technology', () => {
    const copyright: HTMLElement = fixture.nativeElement.querySelector('.footer__copyright');

    expect(copyright.textContent).toBe('2026 Strata');
    expect(copyright.getAttribute('aria-hidden')).toBe('true');
  });

  it('links to the about page', () => {
    expect(aboutLink().getAttribute('href')).toBe('/about');
    expect(aboutLink().textContent?.trim()).toBe('About');
  });

  it('gives the link a translated accessible name and tooltip', () => {
    expect(aboutLink().getAttribute('aria-label')).toBe('About the tool');
    expect(aboutLink().title).toBe('About the tool');
  });

  it('highlights the link only while the about page is shown', async () => {
    expect(aboutLink().classList).not.toContain('footer__about-link--active');

    await navigate('/about');
    expect(aboutLink().classList).toContain('footer__about-link--active');

    await navigate('/');
    expect(aboutLink().classList).not.toContain('footer__about-link--active');
  });
});
