import { ChangeDetectionStrategy, Component, output } from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';

import { ButtonDirective } from '../button/button.directive';

/** Scrolls the window back to the top, without animation when the user prefers reduced motion. */
@Component({
  selector: 'app-scroll-to-top',
  imports: [TranslocoPipe, ButtonDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './scroll-to-top.component.html',
  styleUrl: './scroll-to-top.component.scss',
})
export class ScrollToTopComponent {
  /** Emits once the window starts scrolling, so the page can move focus to its top. */
  readonly scrolled = output<void>();

  scrollToTop(): void {
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    window.scrollTo({ top: 0, behavior: reduceMotion ? 'auto' : 'smooth' });
    this.scrolled.emit();
  }
}
