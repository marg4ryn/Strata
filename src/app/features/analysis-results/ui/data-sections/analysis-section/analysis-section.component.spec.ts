import { Component, signal, viewChild } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import type { ComponentFixture } from '@angular/core/testing';

import { getTranslocoModule } from '@app/core/transloco';
import type { RepositoryInfo } from '../../../models/repository-summary.model';
import { AnalysisSectionComponent } from './analysis-section.component';

const INFO: Partial<RepositoryInfo> = {
  id: '3f2b8c1e-9d4a-4e6b-8a7c-5d1e2f3a4b5c',
  repositoryUrl: 'https://github.com/example/repository',
  repositoryOwner: 'example',
  repositoryName: 'repository',
  repositoryPlatform: 'GitHub',
  analysisRangeStartDate: '2026-01-01',
  analysisRangeEndDate: '2026-01-31',
  analysisStartedAt: '2026-02-01T10:00:00.000',
  analysisFinishedAt: '2026-02-01T10:01:05.000',
  analysisTimeInSeconds: 65,
};

@Component({
  imports: [AnalysisSectionComponent],
  template: `<app-analysis-section [info]="info()">About the analysis</app-analysis-section>`,
})
class HostComponent {
  readonly info = signal<Partial<RepositoryInfo>>(INFO);
  readonly section = viewChild.required(AnalysisSectionComponent);
}

describe('AnalysisSectionComponent', () => {
  let fixture: ComponentFixture<HostComponent>;

  beforeEach(() => {
    TestBed.configureTestingModule({ imports: [getTranslocoModule()] });
    fixture = TestBed.createComponent(HostComponent);
  });

  async function render(info: Partial<RepositoryInfo> = INFO): Promise<HTMLElement> {
    fixture.componentInstance.info.set(info);
    fixture.detectChanges();
    await fixture.whenStable();
    return fixture.nativeElement;
  }

  /**
   * The text of an element, its pieces joined by spaces as they are shown apart, with whitespace
   * (also the narrow one before AM) collapsed.
   */
  function text(element: Element | null): string {
    const walker = document.createTreeWalker(element!, NodeFilter.SHOW_TEXT);
    const pieces: string[] = [];
    while (walker.nextNode()) pieces.push(walker.currentNode.textContent!);
    return pieces.join(' ').replace(/\s+/g, ' ').trim();
  }

  /** Each fact as its label and the text of its value. */
  function facts(element: HTMLElement): [string, string][] {
    return Array.from(element.querySelectorAll('.analysis-section__fact'), (fact) => [
      text(fact.querySelector('dt')),
      text(fact.querySelector('dd')),
    ]);
  }

  function link(element: HTMLElement): HTMLAnchorElement | null {
    return element.querySelector('.analysis-section__platform');
  }

  it('shows the title given as content', async () => {
    const element = await render();

    expect(text(element.querySelector('h2'))).toBe('About the analysis');
  });

  it('shows the repository, the analysed period, the start with the duration and the ID', async () => {
    const element = await render();

    expect(facts(element)).toEqual([
      ['Repository', 'example/repository GitHub'],
      ['Analysed period', 'Jan 1, 2026 – Jan 31, 2026'],
      ['Started', 'Feb 1, 2026, 10:00:00 AM Took 1m 5s'],
      ['Analysis ID', '3f2b8c1e-9d4a-4e6b-8a7c-5d1e2f3a4b5c'],
    ]);
  });

  it('links the platform to the repository, in a new tab', async () => {
    const element = await render();

    expect(link(element)!.href).toBe('https://github.com/example/repository');
    expect(link(element)!.title).toBe('Open repository example/repository');
    expect(link(element)!.target).toBe('_blank');
  });

  it.each([
    ['GitHub', 'analysis-section__platform--github'],
    ['GITLAB', 'analysis-section__platform--gitlab'],
    ['Bitbucket', 'analysis-section__platform--bitbucket'],
  ])('colours the badge of %s as the platform', async (platform, colour) => {
    const element = await render({ ...INFO, repositoryPlatform: platform });

    expect(link(element)!.classList).toContain(colour);
    expect(link(element)!.classList).toContain('analysis-section__platform');
  });

  it('keeps the colour of the app for another platform', async () => {
    const element = await render({ ...INFO, repositoryPlatform: 'Gitea' });

    expect(link(element)!.className).toBe('analysis-section__platform');
  });

  it('moves the focus to the link to the repository when asked', async () => {
    const element = await render();
    document.body.appendChild(element);

    fixture.componentInstance.section().focusRepositoryLink();

    expect(document.activeElement).toBe(link(element));
    element.remove();
  });

  it('shows that a value is missing without leaving out the others', async () => {
    const element = await render({
      repositoryOwner: 'example',
      repositoryName: 'repository',
      analysisRangeStartDate: '2026-01-01',
    });

    expect(facts(element)).toEqual([
      ['Repository', 'example/repository'],
      ['Analysed period', '— No data'],
      ['Started', '— No data'],
      ['Analysis ID', '— No data'],
    ]);
    expect(link(element)).toBeNull();
  });

  it('shows that the name of the repository is missing, keeping the link to it', async () => {
    const element = await render({ ...INFO, repositoryOwner: undefined });

    expect(facts(element)[0]).toEqual(['Repository', '— No data GitHub']);
    expect(link(element)!.href).toBe(INFO.repositoryUrl);
  });

  it('shows a duration of 0 seconds, not that it is missing', async () => {
    const element = await render({ ...INFO, analysisTimeInSeconds: 0 });

    expect(text(element.querySelector('.analysis-section__duration'))).toBe('Took 0s');
  });
});
