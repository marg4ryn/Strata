import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';

import { ButtonDirective } from '@app/shared/ui';

/** A failed load of a whole page, with its message and a way to try again. */
@Component({
  selector: 'app-analysis-error',
  imports: [ButtonDirective, TranslocoPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './analysis-error.component.html',
  styleUrl: './analysis-error.component.scss',
})
export class AnalysisErrorComponent {
  readonly error = input<Error>();
  /** The user asked to load the page again. */
  readonly retry = output<void>();
}
