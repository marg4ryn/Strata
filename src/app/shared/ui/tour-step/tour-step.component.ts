import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  output,
  viewChild,
} from '@angular/core';
import type { ElementRef } from '@angular/core';
import { A11yModule } from '@angular/cdk/a11y';
import { TranslocoPipe } from '@jsverse/transloco';

import { ButtonDirective } from '../button/button.directive';

let nextId = 0;

/** The window of one step of a tour. */
@Component({
  selector: 'app-tour-step',
  imports: [A11yModule, ButtonDirective, TranslocoPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './tour-step.component.html',
  styleUrl: './tour-step.component.scss',
})
export class TourStepComponent {
  readonly titleKey = input.required<string>();
  readonly textKey = input.required<string>();
  /** Counted from 0. */
  readonly index = input.required<number>();
  readonly count = input.required<number>();

  readonly nextStep = output<void>();
  readonly previousStep = output<void>();
  readonly skipTour = output<void>();

  protected readonly isFirst = computed(() => this.index() === 0);
  protected readonly isLast = computed(() => this.index() === this.count() - 1);

  protected readonly titleId = `tour-step-title-${nextId}`;
  protected readonly textId = `tour-step-text-${nextId++}`;

  private readonly mainButton = viewChild.required<ElementRef<HTMLButtonElement>>('mainButton');

  /** Called on every step, since the buttons before it come and go. */
  focusMainButton(): void {
    this.mainButton().nativeElement.focus();
  }
}
