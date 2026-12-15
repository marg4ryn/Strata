import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

import { UI_VARIANTS } from '@app/core/ui-variants';
import type { UiVariant } from '@app/core/ui-variants';

export type MetricScaleTone = 'neutral' | 'risk' | 'age';

/**
 * A value as a place on a scale, so it can be read as low or high rather than as a bare number.
 * A risk scale goes from safe to risky; an age scale from long ago to recently, in the blue of
 * the code age; a neutral one only from low to high. A reference, such
 * as the repository's average, can be marked on it.
 */
@Component({
  selector: 'app-metric-scale',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './metric-scale.component.html',
  styleUrl: './metric-scale.component.scss',
  host: {
    '[class]': "'metric-scale--variant-' + variant()",
  },
})
export class MetricScaleComponent {
  /** From 0 to 1; values beyond are kept at the ends. */
  readonly position = input.required<number>();
  readonly reference = input<number | null>(null);
  readonly tone = input<MetricScaleTone>('neutral');
  /** What the scale measures, for screen readers. */
  readonly label = input.required<string>();
  /** The value as it is read out, e.g. "Higher than 72% of files". */
  readonly valueText = input.required<string>();
  readonly startLabel = input('');
  readonly endLabel = input('');
  /** What the reference stands for, shown on hover. */
  readonly referenceLabel = input('');
  /** The look under study; set in UI_VARIANTS, given here only to override it. */
  readonly variant = input<UiVariant>(UI_VARIANTS.metricScale);

  protected readonly percent = computed(() => toPercent(this.position()));
  protected readonly referencePercent = computed(() => {
    const reference = this.reference();
    return reference === null ? null : toPercent(reference);
  });
}

function toPercent(value: number): number {
  return Math.round(Math.min(Math.max(value, 0), 1) * 100);
}
