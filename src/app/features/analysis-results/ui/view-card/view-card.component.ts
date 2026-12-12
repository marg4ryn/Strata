import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslocoPipe } from '@jsverse/transloco';

/** A link to a page that shows what the page is for: an illustration on the left, text on the right. */
@Component({
  selector: 'app-view-card',
  imports: [RouterLink, TranslocoPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './view-card.component.html',
  styleUrl: './view-card.component.scss',
})
export class ViewCardComponent {
  link = input.required<string>();
  image = input.required<string>();
  titleKey = input.required<string>();
  questionKey = input.required<string>();
  descriptionKey = input.required<string>();
}
