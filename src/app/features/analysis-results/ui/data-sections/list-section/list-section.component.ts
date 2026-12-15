import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';

import { InfoTooltipComponent, LocalizedNumberPipe } from '@app/shared/ui';
import { DataSectionComponent } from '../data-section/data-section.component';

export type ListItemValueType = 'number' | 'percent' | 'text';

export interface DataListItem {
  labelKey: string;
  tooltipKey?: string;
  value: unknown;
  valueType: ListItemValueType;
}

@Component({
  selector: 'app-list-section',
  imports: [DataSectionComponent, InfoTooltipComponent, TranslocoPipe, LocalizedNumberPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './list-section.component.html',
  styleUrl: './list-section.component.scss',
})
export class ListSectionComponent {
  items = input.required<DataListItem[]>();

  hasValue(value: unknown): boolean {
    return value !== null && value !== undefined && value !== '';
  }

  asNumericValue(value: unknown): number | null | undefined {
    return value as number | null | undefined;
  }
}
