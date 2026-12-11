import { ChangeDetectionStrategy, Component, computed, inject, input, effect } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { TranslocoService, TranslocoPipe } from '@jsverse/transloco';

import { LocalizedNumberPipe } from '@app/shared/ui';
import { pageResource } from '../../../../utils/page-resource/page-resource.utils';
import { CodeCityStateService } from '../../../data-access/code-city-state/code-city-state.service';
import { SidebarResourceComponent } from '../../../ui/sidebar-resource/sidebar-resource.component';
import { CodeCityTemplateDirective } from '../../../ui/code-city-template/code-city-template.directive';
import { AnalysisResultsFacade } from '../../../../analysis-results.facade';
import type { PathColorData } from '../../../ui/scene/scene.model';
import { toHex } from '../../../utils/color/color.utils';
import {
  countLeadAuthors,
  developerColors,
  FALLBACK_DEVELOPER_COLOR,
  NO_AUTHOR,
} from '../../../utils/developer-colors/developer-colors.utils';

interface LeadAuthorItem {
  name: string;
  count: number;
  color: string;
}

@Component({
  selector: 'app-lead-authors',
  imports: [
    SidebarResourceComponent,
    CodeCityTemplateDirective,
    LocalizedNumberPipe,
    TranslocoPipe,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './lead-authors.component.scss',
  templateUrl: './lead-authors.component.html',
})
export class LeadAuthorsComponent {
  private readonly facade = inject(AnalysisResultsFacade);
  private readonly transloco = inject(TranslocoService);
  readonly state = inject(CodeCityStateService);

  id = input.required<string>();

  resource = pageResource(
    () => this.facade.getLeadAuthorsDetails(this.id()),
    () => this.id(),
  );

  private readonly activeLang = toSignal(this.transloco.langChanges$, {
    initialValue: this.transloco.getActiveLang(),
  });

  private readonly authorCounts = computed(() =>
    countLeadAuthors(this.resource.hasValue() ? this.resource.value() : []),
  );

  private readonly developerColorMap = computed(() =>
    developerColors(this.authorCounts(), this.activeLang()),
  );

  colorData = computed<PathColorData[]>(() => {
    if (!this.resource.hasValue()) return [];

    const colors = this.developerColorMap();

    return this.resource.value().map((item) => ({
      path: item.path,
      color: colors.get(item.leadAuthor ?? NO_AUTHOR) ?? FALLBACK_DEVELOPER_COLOR,
      intensity: 1,
    }));
  });

  leadAuthorItems = computed<LeadAuthorItem[]>(() => {
    const colors = this.developerColorMap();

    return Array.from(this.authorCounts(), ([name, count]) => ({
      name,
      count,
      color: toHex(colors.get(name) ?? FALLBACK_DEVELOPER_COLOR),
    })).sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, this.activeLang()));
  });

  constructor() {
    effect((onCleanup) => {
      this.state.colorData.set(this.colorData());
      onCleanup(() => this.state.colorData.set([]));
    });
  }
}
