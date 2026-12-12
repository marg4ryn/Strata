import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';

import { getTranslocoModule } from '@app/core/transloco';
import { OverviewComponent } from './overview.component';

/** The overview is shown on its route next to the other pages of the analysis, like in the app. */
describe('OverviewComponent', () => {
  let element: HTMLElement;

  beforeEach(async () => {
    TestBed.configureTestingModule({
      imports: [getTranslocoModule()],
      providers: [
        provideRouter([
          { path: 'analysis/:id', children: [{ path: 'overview', component: OverviewComponent }] },
        ]),
      ],
    });
    const harness = await RouterTestingHarness.create('/analysis/a/overview');
    element = harness.routeNativeElement!;
  });

  function text(element: Element): string {
    return element.textContent!.replace(/\s+/g, ' ').trim();
  }

  it('introduces every page of the analysis with the question it answers and links to it', () => {
    const cards = Array.from(element.querySelectorAll('app-view-card'), (card) => [
      text(card.querySelector('h2')!),
      text(card.querySelector('.view-card__question')!),
      card.querySelector('a')!.getAttribute('href'),
    ]);

    expect(cards).toEqual([
      ['Summary', 'How fast is the project developing?', '/analysis/a/summary'],
      ['Recent changes', 'What has changed in the project lately?', '/analysis/a/recent-changes'],
      ['Code age', 'Where has work been happening lately?', '/analysis/a/code-city/code-age'],
      [
        'File types',
        'Which technologies does the project use?',
        '/analysis/a/code-city/file-types',
      ],
      ['Hotspots', 'Which code needs attention first?', '/analysis/a/code-city/hotspots'],
      ['Change coupling', 'Which files change together?', '/analysis/a/code-city/change-coupling'],
      [
        'Code stability',
        'Which code has already stabilized, and which is still changing?',
        '/analysis/a/code-city/code-stability',
      ],
      [
        'Ownership risks',
        'Where is knowledge about the code at risk?',
        '/analysis/a/code-city/knowledge-risks',
      ],
      [
        'Abandoned code',
        'How much knowledge of the code has left the project?',
        '/analysis/a/code-city/abandoned-code',
      ],
      ['Developer list', 'Who works on the project?', '/analysis/a/developers'],
      ['Developer relationships', 'Who works with whom?', '/analysis/a/developer-relationships'],
      ['Code owners', 'Who knows this code best?', '/analysis/a/code-city/lead-authors'],
    ]);
  });

  it('shows an illustration of each page', () => {
    const images = Array.from(element.querySelectorAll('app-view-card img'), (image) =>
      image.getAttribute('src'),
    );

    expect(images).toHaveLength(12);
    expect(images[0]).toBe('images/summary.svg');
  });

  it('ends with a button that goes back to the top and moves the focus to the title', () => {
    vi.stubGlobal('scrollTo', vi.fn());
    vi.stubGlobal(
      'matchMedia',
      vi.fn(() => ({ matches: false })),
    );
    const buttons = element.querySelectorAll('button');
    const backToTop = buttons[buttons.length - 1];

    backToTop.click();

    expect(text(backToTop)).toBe('Back to top');
    expect(window.scrollTo).toHaveBeenCalledWith({ top: 0, behavior: 'smooth' });
    expect(document.activeElement).toBe(element.querySelector('h1'));
    vi.unstubAllGlobals();
  });
});
