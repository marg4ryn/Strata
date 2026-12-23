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
import { requestedGroup } from '../../../utils/requested-group/requested-group.utils';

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

  id = input.required<string>();
  /** The type to select, from the `type` query parameter, such as from the summary. */
  readonly type = input<string>();

  /**
   * The type clicked, and the type hovered, whose files the city highlights. The list scrolls to
   * the clicked type, so one given in the address is in view as soon as the list loads.
   */
  readonly selectedGroup = requestedGroup(this.type, 'type');
  readonly hoveredGroup = signal<string | null>(null);

  resource = pageResource(
    () => this.facade.getFileExtensions(this.id()),
    () => this.id(),
  );

  /** The name shown for the files whose type is not known. */
  private readonly unknownTypeName = toSignal(
    this.transloco.selectTranslate(marker('analysisResults.fileTypes.unknown')),
    { initialValue: '' },
  );

  private readonly activeLang = toSignal(this.transloco.langChanges$, {
    initialValue: this.transloco.getActiveLang(),
  });

  colorData = computed<PathColorData[]>(() =>
    groupColorData(
      (this.resource.hasValue() ? this.resource.value() : []).map((item) => {
        const type = item.type ?? NO_TYPE;
        return { path: item.path, group: type, color: TYPE_COLORS[type] ?? FALLBACK_COLOR };
      }),
      this.hoveredGroup() ?? this.selectedGroup(),
    ),
  );

  fileTypeItems = computed<CodeCityGroupItem[]>(() => {
    if (!this.resource.hasValue()) return [];

    const counts = new Map<string, number>();

    for (const item of this.resource.value()) {
      const type = item.type ?? NO_TYPE;
      counts.set(type, (counts.get(type) ?? 0) + 1);
    }

    return Array.from(counts, ([key, count]) => ({
      key,
      name: key === NO_TYPE ? this.unknownTypeName() : key,
      value: count,
      color: toHex(TYPE_COLORS[key] ?? FALLBACK_COLOR),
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

/**
 * The colour of each file type. The keys are the language names of cloc, which the backend uses to
 * tell the type of each file; most colours are the ones GitHub gives the language.
 */
const TYPE_COLORS: Record<string, number> = {
  // Frontend & Web
  JavaScript: 0xf7df1e,
  JSX: 0x61dafb,
  TypeScript: 0x3178c6,
  'Vuejs Component': 0x41b883,
  Svelte: 0xff3e00,
  Astro: 0xff5a03,
  CoffeeScript: 0x244776,
  HTML: 0xe34c26,
  CSS: 0x1572b6,
  Sass: 0xcc6699,
  SCSS: 0xcc6699,
  LESS: 0x1d365d,
  Stylus: 0xff6347,
  SVG: 0xff9900,
  GraphQL: 0xe10098,

  // Templates
  Handlebars: 0xf7931e,
  Mustache: 0x724b3b,
  EJS: 0xa91e50,
  Pug: 0xa86454,
  Haml: 0xece2a9,
  Twig: 0xc1d026,
  liquid: 0x67b8de,
  Nunjucks: 0x3d8137,
  Razor: 0x512be4,
  JSP: 0x2a6277,
  ERB: 0x701516,
  'Jinja Template': 0xa52a22,
  'Freemarker Template': 0x0050b2,

  // Data, Config & Docs
  JSON: 0x292929,
  JSON5: 0x267cb9,
  XML: 0x0060ac,
  XSD: 0x0060ac,
  XSLT: 0xeb8ceb,
  XAML: 0x0c54c2,
  YAML: 0xcb171e,
  TOML: 0x9c4221,
  INI: 0xd1dbe0,
  Properties: 0x2f74c0,
  CSV: 0x237346,
  Markdown: 0x083fa1,
  reStructuredText: 0x8e6e00,
  AsciiDoc: 0x73a0c5,
  TeX: 0x3d6117,
  Text: 0xa0a0a0,
  'Jupyter Notebook': 0xda5b0b,
  'Protocol Buffers': 0x4285f4,
  Thrift: 0xd12127,
  'Prisma Schema': 0x5a67d8,
  PlantUML: 0xfbbd16,
  diff: 0x88dddd,

  // Backend & General Purpose
  Java: 0xb07219,
  Python: 0x3572a5,
  Cython: 0xfedf5b,
  'C#': 0x178600,
  'F#': 0xb845fc,
  'Visual Basic .NET': 0x945db7,
  'C++': 0xf34b7d,
  C: 0x555555,
  'C/C++ Header': 0xf34b7d,
  'Objective-C': 0x438eff,
  'Objective-C++': 0x6866fb,
  Go: 0x00add8,
  Rust: 0xdea584,
  Zig: 0xec915c,
  Nim: 0xffc200,
  D: 0xba595e,
  Ruby: 0x701516,
  PHP: 0x4f5d95,
  Swift: 0xf05138,
  Kotlin: 0xa97bff,
  Dart: 0x00b4ab,
  Scala: 0xc22d40,
  Groovy: 0x4298b8,
  Elixir: 0x6e4a7e,
  'Elixir Script': 0x6e4a7e,
  Erlang: 0xb83998,
  Gleam: 0xffaff3,
  Clojure: 0xdb5855,
  ClojureScript: 0xdb5855,
  ClojureC: 0xdb5855,
  Haskell: 0x5e5086,
  OCaml: 0xef7a08,
  Elm: 0x60b5cc,
  Lisp: 0x3fb68b,
  Scheme: 0x1e4aec,
  Racket: 0x3c5caa,
  'Standard ML': 0xdc566d,
  Julia: 0xa270ba,
  R: 0x198ce7,
  Rmd: 0x198ce7,
  MATLAB: 0xe16737,
  'Fortran 77': 0x4d41b1,
  'Fortran 90': 0x4d41b1,
  'Fortran 95': 0x4d41b1,
  COBOL: 0x6a8ac4,
  Pascal: 0xe3f171,
  Ada: 0x02f88c,
  Prolog: 0x74283c,
  Smalltalk: 0x596706,
  Haxe: 0xdf7900,
  Solidity: 0xaa6746,
  'Apex Class': 0x1797c0,
  Lua: 0x000080,
  Luau: 0x00a2ff,
  Perl: 0x0298c3,
  Raku: 0x0000fb,
  'Tcl/Tk': 0xe4cc98,
  GDScript: 0x355570,
  'Arduino Sketch': 0x00979d,
  CUDA: 0x3a4e3a,
  GLSL: 0x5686a5,
  HLSL: 0xaace60,
  'Verilog-SystemVerilog': 0xdae1c2,
  VHDL: 0xadb2cb,
  Assembly: 0x6e4c13,

  // Shell & Scripts
  'Bourne Again Shell': 0x89e051,
  'Bourne Shell': 0x89e051,
  'Korn Shell': 0x89e051,
  'C Shell': 0x89e051,
  zsh: 0x89e051,
  'Fish Shell': 0x4aae47,
  Nushell: 0x4e9906,
  'DOS Batch': 0xb1b1b1,
  PowerShell: 0x012456,
  'Visual Basic Script': 0x15dcdc,
  awk: 0xc30e9b,
  sed: 0x64b970,
  'vim script': 0x199f4b,

  // Databases
  SQL: 0xe38c00,
  'SQL Data': 0xe38c00,
  'SQL Stored Procedure': 0xe38c00,
  'Oracle PL/SQL': 0xdad8d8,

  // Build & Infrastructure
  Dockerfile: 0x384d54,
  Containerfile: 0x384d54,
  make: 0x427819,
  CMake: 0xda3434,
  Gradle: 0x209bc4,
  Maven: 0xc71a36,
  Ant: 0xa9157e,
  'MSBuild script': 0x512be4,
  Bazel: 0x76d275,
  Starlark: 0x76d275,
  Meson: 0x007800,
  HCL: 0x844fba,
  Nix: 0x7e7eff,
  Jsonnet: 0x0064bd,
};
