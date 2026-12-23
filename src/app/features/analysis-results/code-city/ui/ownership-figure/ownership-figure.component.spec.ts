import { TestBed } from '@angular/core/testing';
import type { ComponentFixture } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { getTranslocoModule } from '@app/core/transloco';
import type { Owner } from '../../utils/file-metrics/file-metrics.utils';
import { OwnershipFigureComponent } from './ownership-figure.component';

function owner(name: string | null, percentage: number, overrides: Partial<Owner> = {}): Owner {
  return {
    name,
    othersCount: 0,
    percentage,
    color: '#00a8ff',
    inactive: false,
    link: name === null ? null : developerLink(name),
    ...overrides,
  };
}

function developerLink(name: string): Owner['link'] {
  return {
    path: 'developers',
    pageKey: 'analysisResults.navbar.developerList',
    queryParams: { developer: name },
  };
}

describe('OwnershipFigureComponent', () => {
  let fixture: ComponentFixture<OwnershipFigureComponent>;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [getTranslocoModule()],
      providers: [provideRouter([])],
    });
  });

  function render(owners: Owner[]): HTMLElement {
    fixture = TestBed.createComponent(OwnershipFigureComponent);
    fixture.componentRef.setInput('owners', owners);
    fixture.componentRef.setInput('analysisId', 'analysis-1');
    fixture.detectChanges();
    return fixture.nativeElement;
  }

  function rects(): HTMLElement[] {
    return Array.from(fixture.nativeElement.querySelectorAll('.ownership-figure__rect'));
  }

  function owners(): HTMLElement[] {
    return Array.from(fixture.nativeElement.querySelectorAll('.ownership-figure__owner'));
  }

  function text(element: Element): string {
    return element.textContent!.replace(/\s+/g, ' ').trim();
  }

  it('gives each owner a rectangle as large as their share, in their color', () => {
    render([owner('Anna', 75, { color: '#4cd137' }), owner('Bob', 25)]);

    const [anna, bob] = rects();
    expect(anna.style.width).toBe('75%');
    expect(anna.style.height).toBe('100%');
    expect(anna.style.getPropertyValue('--owner-color')).toBe('#4cd137');
    expect(bob.style.left).toBe('75%');
    expect(bob.style.width).toBe('25%');
  });

  it('lists the owners with their share', () => {
    render([owner('Anna', 75)]);

    expect(text(owners()[0])).toBe('Anna 75%');
  });

  it('names the owners taken together by their number', () => {
    render([owner('Anna', 90), owner(null, 10, { othersCount: 3 })]);

    expect(text(owners()[1].querySelector('.ownership-figure__name')!)).toBe('Others (3)');
  });

  it('hatches the owners who stopped committing, and explains it', () => {
    render([owner('Anna', 60), owner('Bob', 40, { inactive: true })]);

    expect(rects()[1].classList).toContain('ownership-figure__rect--inactive');
    expect(rects()[0].classList).not.toContain('ownership-figure__rect--inactive');
    const status = owners()[1].querySelector('.visually-hidden');
    expect(text(status!)).toBe('· no commits for 6 months');
    expect(owners()[0].querySelector('.visually-hidden')).toBeNull();
    expect(fixture.nativeElement.querySelector('.ownership-figure__note')).not.toBeNull();
  });

  it('does not explain the hatching when no owner is hatched', () => {
    render([owner('Anna', 100)]);

    expect(fixture.nativeElement.querySelector('.ownership-figure__note')).toBeNull();
  });

  it('highlights an owner in the figure and the list together', () => {
    render([owner('Anna', 60), owner('Bob', 40)]);

    owners()[1].dispatchEvent(new MouseEvent('mouseenter'));
    fixture.detectChanges();
    expect(rects()[0].classList).toContain('ownership-figure__rect--dimmed');
    expect(rects()[1].classList).not.toContain('ownership-figure__rect--dimmed');

    rects()[0].dispatchEvent(new MouseEvent('mouseenter'));
    fixture.detectChanges();
    expect(owners()[0].classList).toContain('ownership-figure__owner--hovered');

    rects()[0].dispatchEvent(new MouseEvent('mouseleave'));
    fixture.detectChanges();
    expect(rects().some((rect) => rect.classList.contains('ownership-figure__rect--dimmed'))).toBe(
      false,
    );

    owners()[1].dispatchEvent(new MouseEvent('mouseenter'));
    owners()[1].dispatchEvent(new MouseEvent('mouseleave'));
    fixture.detectChanges();
    expect(
      owners().some((item) => item.classList.contains('ownership-figure__owner--hovered')),
    ).toBe(false);
  });

  it('hides the figure from screen readers, which read the list', () => {
    render([owner('Anna', 100)]);

    expect(
      fixture.nativeElement.querySelector('.ownership-figure__figure').getAttribute('aria-hidden'),
    ).toBe('true');
  });

  it('shows nothing without owners', () => {
    expect(render([]).textContent!.trim()).toBe('');
  });

  it('links each developer to the list of developers, with the developer selected', () => {
    render([owner('Anna', 60), owner(null, 40, { othersCount: 2 })]);

    const links: HTMLAnchorElement[] = Array.from(
      fixture.nativeElement.querySelectorAll('.ownership-figure__link'),
    );
    expect(links.map((link) => link.textContent!.trim())).toEqual(['Anna']);
    expect(links[0].getAttribute('href')).toBe('/analysis/analysis-1/developers?developer=Anna');
  });
});
