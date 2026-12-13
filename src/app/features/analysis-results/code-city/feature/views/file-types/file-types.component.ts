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
import { groupColorData } from '../../../utils/group-highlight/group-highlight.utils';

@Component({
  selector: 'app-file-types',
  imports: [CodeCityTemplateDirective, CodeCityGroupListComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './file-types.component.html',
})
export class FileTypesComponent {
  private readonly facade = inject(AnalysisResultsFacade);
  private readonly transloco = inject(TranslocoService);
  readonly state = inject(CodeCityStateService);

  readonly titleKey = marker('analysisResults.fileTypes.title');

  /** The type clicked, and the type hovered, whose files the city highlights. */
  readonly selectedGroup = signal<string | null>(null);
  readonly hoveredGroup = signal<string | null>(null);

  id = input.required<string>();

  resource = pageResource(
    () => this.facade.getFileExtensions(this.id()),
    () => this.id(),
  );

  private readonly activeLang = toSignal(this.transloco.langChanges$, {
    initialValue: this.transloco.getActiveLang(),
  });

  colorData = computed<PathColorData[]>(() =>
    groupColorData(
      (this.resource.hasValue() ? this.resource.value() : []).map((item) => ({
        path: item.path,
        group: item.type ?? NO_TYPE,
        color: TYPE_COLORS[item.type] ?? FALLBACK_COLOR,
      })),
      this.hoveredGroup() ?? this.selectedGroup(),
    ),
  );

  fileTypeItems = computed<CodeCityGroupItem[]>(() => {
    if (!this.resource.hasValue()) return [];

    const counts = new Map<string, number>();

    for (const item of this.resource.value()) {
      counts.set(item.type ?? NO_TYPE, (counts.get(item.type ?? NO_TYPE) ?? 0) + 1);
    }

    return Array.from(counts, ([name, count]) => ({
      key: name,
      name,
      value: count,
      color: toHex(TYPE_COLORS[name] ?? FALLBACK_COLOR),
    })).sort((a, b) => b.value - a.value || a.name.localeCompare(b.name, this.activeLang()));
  });

  constructor() {
    effect((onCleanup) => {
      this.state.colorData.set(this.colorData());
      onCleanup(() => this.state.colorData.set([]));
    });
  }
}

const FALLBACK_COLOR = 0x808080;

/** The group of the files whose type is not known. */
const NO_TYPE = '-';

const TYPE_COLORS: Record<string, number> = {
  // Frontend & Web
  JavaScript: 0xf7df1e,
  TypeScript: 0x3178c6,
  'Vuejs Component': 0x41b883,
  Svelte: 0xff3e00,
  HTML: 0xe34c26,
  CSS: 0x1572b6,
  Sass: 0xcc6699,
  SCSS: 0xcc6699,
  LESS: 0x1d365d,
  JSON: 0x292929,
  XML: 0x0060ac,
  YAML: 0xcb171e,
  Markdown: 0x083fa1,
  GraphQL: 0xe10098,

  // Backend & General Purpose
  Java: 0xb07219,
  Python: 0x3572a5,
  'C#': 0x178600,
  'C++': 0xf34b7d,
  C: 0x555555,
  'C/C++ Header': 0xf34b7d,
  Go: 0x00add8,
  Rust: 0xdea584,
  Ruby: 0x701516,
  PHP: 0x4f5d95,
  Swift: 0xf05138,
  Kotlin: 0xa97bff,
  Dart: 0x00b4ab,
  Scala: 0xc22d40,
  Elixir: 0x6e4a7e,
  Clojure: 0xdb5855,
  Groovy: 0x4298b8,

  // Scripts and Others
  'Bourne Again Shell': 0x89e051,
  'Bourne Shell': 0x89e051,
  'DOS Batch': 0xb1b1b1,
  PowerShell: 0x012456,
  SQL: 0xe38c00,
  Dockerfile: 0x384d54,
  Makefile: 0x427819,
  Assembly: 0x6e4c13,
  Lua: 0x000080,
  Perl: 0x0298c3,
};
