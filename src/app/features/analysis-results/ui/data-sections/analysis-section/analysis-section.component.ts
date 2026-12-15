import { ChangeDetectionStrategy, Component, computed, input, viewChild } from '@angular/core';
import type { ElementRef } from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';

import { LocalizedDatePipe, LocalizedDurationPipe } from '@app/shared/ui';
import type { RepositoryInfo } from '../../../models/repository-summary.model';
import { DataSectionComponent } from '../data-section/data-section.component';

/** The platforms whose colours the badge takes; any other keeps the colour of the app. */
const KNOWN_PLATFORMS = ['github', 'gitlab', 'bitbucket'] as const;

/**
 * About the analysis: the repository and its platform, the period analysed, when the analysis
 * started and how long it took, and its ID. The title is given as content.
 */
@Component({
  selector: 'app-analysis-section',
  imports: [DataSectionComponent, TranslocoPipe, LocalizedDatePipe, LocalizedDurationPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './analysis-section.component.html',
  styleUrl: './analysis-section.component.scss',
})
export class AnalysisSectionComponent {
  /** Any of its values may be missing when the server could not send them. */
  readonly info = input.required<Partial<RepositoryInfo>>();

  private readonly repositoryLink = viewChild<ElementRef<HTMLElement>>('repositoryLink');

  /** The class that colours the badge as its platform, whatever the letter case of its name. */
  protected readonly platformClass = computed(() => {
    const name = this.info().repositoryPlatform?.toLowerCase().replace(/\s+/g, '');
    const platform = KNOWN_PLATFORMS.find((known) => known === name);
    return platform ? `analysis-section__platform--${platform}` : '';
  });

  /** Moves the focus to the link to the repository, without scrolling to it. */
  focusRepositoryLink(): void {
    this.repositoryLink()?.nativeElement.focus({ preventScroll: true });
  }

  protected hasValue(value: unknown): boolean {
    return value !== null && value !== undefined && value !== '';
  }
}
