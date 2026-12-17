import { ChangeDetectionStrategy, Component, computed, effect, inject, input } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { TranslocoService } from '@jsverse/transloco';
import { marker } from '@jsverse/transloco-keys-manager/marker';

import type { ChangeCoupling } from '../../../../models/change-coupling.model';
import { pageResource } from '../../../../utils/page-resource/page-resource.utils';
import { CodeCityStateService } from '../../../data-access/code-city-state/code-city-state.service';
import { CodeCityListComponent } from '../../../ui/code-city-list/code-city-list.component';
import type { CodeCityListItem } from '../../../ui/code-city-list/code-city-list.component';
import { CodeCityTemplateDirective } from '../../../ui/code-city-template/code-city-template.directive';
import { AnalysisResultsFacade } from '../../../../analysis-results.facade';
import type { PathColorData } from '../../../ui/scene/scene.model';
import { toHex } from '../../../utils/color/color.utils';

/** The name of the file at the end of a path, with either kind of slash. */
function fileName(path: string): string {
  return path.replace(/^.*[\\/]/, '');
}

function getGradientColor(value: number): number {
  const normalizedValue = Math.min(1, Math.max(0, value));

  const startR = 0xff,
    startG = 0xee,
    startB = 0x44;
  const endR = 0xbf,
    endG = 0x1b,
    endB = 0x1b;

  const r = Math.round(startR + (endR - startR) * normalizedValue);
  const g = Math.round(startG + (endG - startG) * normalizedValue);
  const b = Math.round(startB + (endB - startB) * normalizedValue);

  return (r << 16) | (g << 8) | b;
}

function getIntensityColorForFiles(files: number): number {
  const maxFiles = 5;
  const value = Math.min(files, maxFiles) / maxFiles;
  return getGradientColor(value);
}

function getIntensityColorForCommits(percentage: number): number {
  const maxPercentage = 80;
  const value = Math.min(percentage, maxPercentage) / maxPercentage;
  return getGradientColor(value);
}

@Component({
  selector: 'app-change-coupling',
  imports: [CodeCityTemplateDirective, CodeCityListComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './change-coupling.component.scss',
  templateUrl: './change-coupling.component.html',
})
export class ChangeCouplingComponent {
  private readonly facade = inject(AnalysisResultsFacade);
  private readonly transloco = inject(TranslocoService);
  readonly state = inject(CodeCityStateService);

  readonly filesTitleKey = marker('analysisResults.changeCoupling.filesWithCoupling');
  readonly coupledTitleKey = marker('analysisResults.changeCoupling.coupledFiles');

  id = input.required<string>();

  resource = pageResource(
    () => this.facade.getChangeCoupling(this.id()),
    () => this.id(),
  );

  private readonly activeLang = toSignal(this.transloco.langChanges$, {
    initialValue: this.transloco.getActiveLang(),
  });

  /** The files with coupled files, those with the most first. */
  fileCouplingItems = computed<CodeCityListItem[]>(() => {
    if (!this.resource.hasValue()) return [];

    return this.resource
      .value()
      .map((item) => ({
        path: item.path,
        name: fileName(item.path),
        value: item.coupledFiles.length,
        color: toHex(getIntensityColorForFiles(item.coupledFiles.length)),
        colorIntensity: 1,
      }))
      .sort((a, b) => b.value - a.value || a.path.localeCompare(b.path, this.activeLang()));
  });

  /** The files with coupled files by path, looked up on every hover. */
  private readonly filesByPath = computed(
    () => new Map((this.resource.hasValue() ? this.resource.value() : []).map((i) => [i.path, i])),
  );

  selectedFile = computed(() => this.fileAt(this.state.selectedNodePath()));

  /**
   * The file whose coupled files the city shows: the hovered one, while the pointer is over a file
   * with coupled files, so they can be seen without clicking; otherwise the selected one.
   */
  private readonly shownFile = computed(
    () => this.fileAt(this.state.hoveredNodePath()) ?? this.selectedFile(),
  );

  private fileAt(path: string | null): ChangeCoupling | null {
    return path === null ? null : (this.filesByPath().get(path) ?? null);
  }

  /** The files coupled with the selected one, with the share of its commits they were in. */
  coupledFileItems = computed<CodeCityListItem[]>(() =>
    (this.selectedFile()?.coupledFiles ?? []).map((item) => ({
      path: item.path,
      name: fileName(item.path),
      value: item.percentage / 100,
      color: toHex(getIntensityColorForCommits(item.percentage)),
      colorIntensity: 1,
    })),
  );

  /**
   * Asks to pick a file until something is selected. The data holds only files with coupled files,
   * so anything else selected, also in the city, has none.
   */
  coupledEmptyKey = computed(() =>
    this.state.selectedNodePath() !== null
      ? marker('analysisResults.changeCoupling.coupledFilesEmpty')
      : marker('analysisResults.changeCoupling.selectPrompt'),
  );

  colorData = computed<PathColorData[]>(() => {
    if (!this.resource.hasValue()) return [];

    const shownFile = this.shownFile();
    if (!shownFile) {
      return this.resource.value().map((item) => ({
        path: item.path,
        color: getIntensityColorForFiles(item.coupledFiles.length),
        intensity: 1,
      }));
    }

    return shownFile.coupledFiles
      .filter((item) => item.path !== shownFile.path)
      .map((item) => ({
        path: item.path,
        color: getIntensityColorForCommits(item.percentage),
        intensity: 1,
      }));
  });

  constructor() {
    effect((onCleanup) => {
      this.state.colorData.set(this.colorData());
      onCleanup(() => this.state.colorData.set([]));
    });
  }
}
