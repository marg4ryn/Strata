import { ChangeDetectionStrategy, Component, computed, input, signal } from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';

import { LocalizedNumberPipe } from '@app/shared/ui';
import { fractalLayout } from '../../utils/fractal-layout/fractal-layout.utils';
import type { Owner } from '../../utils/file-metrics/file-metrics.utils';

/**
 * Who owns a file, as a fractal figure: each owner's rectangle is as large as their share of
 * the file's lines, and the owners who stopped committing are hatched. The list below names
 * them; pointing at an owner in either highlights them in both.
 */
@Component({
  selector: 'app-ownership-figure',
  imports: [LocalizedNumberPipe, TranslocoPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './ownership-figure.component.html',
  styleUrl: './ownership-figure.component.scss',
})
export class OwnershipFigureComponent {
  readonly owners = input.required<readonly Owner[]>();

  protected readonly rects = computed(() =>
    fractalLayout(this.owners().map((owner) => owner.percentage)),
  );

  protected readonly anyInactive = computed(() => this.owners().some((owner) => owner.inactive));

  protected readonly hovered = signal<number | null>(null);
}
