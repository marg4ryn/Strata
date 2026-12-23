import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  signal,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { TranslocoService } from '@jsverse/transloco';
import { marker } from '@jsverse/transloco-keys-manager/marker';

import { pageResource } from '../../../../utils/page-resource/page-resource.utils';
import { CodeCityStateService } from '../../../data-access/code-city-state/code-city-state.service';
import { CodeCityGroupListComponent } from '../../../ui/code-city-group-list/code-city-group-list.component';
import type { CodeCityGroupItem } from '../../../ui/code-city-group-list/code-city-group-list.component';
import { CodeCityTemplateDirective } from '../../../ui/code-city-template/code-city-template.directive';
import { AnalysisResultsFacade } from '../../../../analysis-results.facade';
import type { PathColorData } from '../../../ui/scene/scene.model';
import { toHex } from '../../../utils/color/color.utils';
import {
  countLeadAuthors,
  developerColors,
  NO_AUTHOR,
} from '../../../../utils/developer-colors/developer-colors.utils';
import { groupColorData } from '../../../utils/group-highlight/group-highlight.utils';

@Component({
  selector: 'app-lead-authors',
  imports: [CodeCityTemplateDirective, CodeCityGroupListComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './lead-authors.component.html',
})
export class LeadAuthorsComponent {
  private readonly facade = inject(AnalysisResultsFacade);
  private readonly transloco = inject(TranslocoService);
  readonly state = inject(CodeCityStateService);

  readonly titleKey = marker('analysisResults.leadAuthors.title');

  /** The author clicked, and the author hovered, whose files the city highlights. */
  readonly selectedGroup = signal<string | null>(null);
  readonly hoveredGroup = signal<string | null>(null);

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
    const colors = this.developerColorMap();

    return groupColorData(
      (this.resource.hasValue() ? this.resource.value() : []).map((item) => {
        const author = item.leadAuthor ?? NO_AUTHOR;
        return {
          path: item.path,
          group: author,
          // Every author of the files has a color, the files without one included.
          color: colors.get(author)!,
        };
      }),
      this.hoveredGroup() ?? this.selectedGroup(),
    );
  });

  /** The authors with the number of files they lead, those with the most first. */
  leadAuthorItems = computed<CodeCityGroupItem[]>(() => {
    const colors = this.developerColorMap();

    return Array.from(this.authorCounts(), ([name, count]) => ({
      key: name,
      name,
      value: count,
      color: toHex(colors.get(name)!),
    })).sort((a, b) => b.value - a.value || a.name.localeCompare(b.name, this.activeLang()));
  });

  constructor() {
    effect((onCleanup) => {
      this.state.colorData.set(this.colorData());
      onCleanup(() => this.state.colorData.set([]));
    });
  }
}
