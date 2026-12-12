import { TestBed } from '@angular/core/testing';
import type { ComponentFixture } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { getTranslocoModule } from '@app/core/transloco';
import { ViewCardComponent } from './view-card.component';

describe('ViewCardComponent', () => {
  let fixture: ComponentFixture<ViewCardComponent>;
  let element: HTMLElement;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [getTranslocoModule()],
      providers: [provideRouter([])],
    });
    fixture = TestBed.createComponent(ViewCardComponent);
    fixture.componentRef.setInput('link', '/analysis/a/code-city/hotspots');
    fixture.componentRef.setInput('image', 'images/hotspots.svg');
    fixture.componentRef.setInput('titleKey', 'analysisResults.navbar.hotspots');
    fixture.componentRef.setInput(
      'questionKey',
      'analysisResults.overview.views.hotspots.question',
    );
    fixture.componentRef.setInput(
      'descriptionKey',
      'analysisResults.overview.views.hotspots.description',
    );
    fixture.detectChanges();
    element = fixture.nativeElement;
  });

  function text(selector: string): string {
    return element.querySelector(selector)!.textContent!.trim();
  }

  it('links the whole card to the page', () => {
    const link = element.querySelector('a')!;

    expect(link.getAttribute('href')).toBe('/analysis/a/code-city/hotspots');
    expect(link.querySelector('h2')).not.toBeNull();
  });

  it('shows the title, the question the page answers and its description', () => {
    expect(text('h2')).toBe('Hotspots');
    expect(text('.view-card__question')).toBe('Which code needs attention first?');
    expect(text('.view-card__description')).toMatch(/^Highlights complex files/);
  });

  it('shows the illustration as decoration, described by the text next to it', () => {
    const image = element.querySelector('img')!;

    expect(image.getAttribute('src')).toBe('images/hotspots.svg');
    expect(image.getAttribute('alt')).toBe('');
  });
});
