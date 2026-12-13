import { ChangeDetectionStrategy, Component, computed, effect, inject, input } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { TranslocoService } from '@jsverse/transloco';
import { marker } from '@jsverse/transloco-keys-manager/marker';

import { pageResource } from '../../../../utils/page-resource/page-resource.utils';
import { CodeCityStateService } from '../../../data-access/code-city-state/code-city-state.service';
import { CodeCityTemplateDirective } from '../../../ui/code-city-template/code-city-template.directive';
import { CodeCityListComponent } from '../../../ui/code-city-list/code-city-list.component';
import type { CodeCityListItem } from '../../../ui/code-city-list/code-city-list.component';
import { AnalysisResultsFacade } from '../../../../analysis-results.facade';
import type { PathColorData } from '../../../ui/scene/scene.model';
import type { CodeAgeDetails } from '../../../../models/code-age.model';
import { toHex } from '../../../utils/color/color.utils';

/** The color of the files in the Code City, the stronger the more recently they changed. */
export const CODE_AGE_COLOR = 0x1e90ff;

/**
 * The Code City shows a building in full color at an intensity of 0.5, so the intensities go up
 * to it: the oldest file is barely tinted, the most recently changed one in full color.
 */
const MIN_INTENSITY = 0.05;
const MAX_INTENSITY = 0.5;

/** The most recently changed files listed; the city colors every file. */
const MAX_ITEMS = 50;

@Component({
  selector: 'app-code-age',
  imports: [CodeCityTemplateDirective, CodeCityListComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './code-age.component.html',
})
export class CodeAgeComponent {
  private readonly facade = inject(AnalysisResultsFacade);
  private readonly transloco = inject(TranslocoService);
  readonly state = inject(CodeCityStateService);

  readonly titleKey = marker('analysisResults.codeAge.title');
  readonly infoKey = marker('analysisResults.codeAge.info');

  id = input.required<string>();

  private readonly activeLang = toSignal(this.transloco.langChanges$, {
    initialValue: this.transloco.getActiveLang(),
  });

  resource = pageResource<CodeAgeDetails[]>(
    () => this.facade.getCodeAgeDetails(this.id()),
    () => this.id(),
  );

  /** Every file with its color intensity, the most recently changed first. */
  private readonly files = computed(() => {
    const all = this.resource.hasValue() ? this.resource.value() : [];
    if (all.length === 0) return [];

    const lang = this.activeLang();
    const days = all.map((item) => item.codeAgeDays);
    const newest = Math.min(...days);
    const range = Math.max(...days) - newest;

    return [...all]
      .sort((a, b) => a.codeAgeDays - b.codeAgeDays || a.path.localeCompare(b.path, lang))
      .map((item) => {
        const age = range === 0 ? 0 : (item.codeAgeDays - newest) / range;
        return { ...item, intensity: MAX_INTENSITY - age * (MAX_INTENSITY - MIN_INTENSITY) };
      });
  });

  codeAgeItems = computed<CodeCityListItem[]>(() =>
    this.files()
      .slice(0, MAX_ITEMS)
      .map((item) => ({
        path: item.path,
        name: item.path.replace(/^.*[\\/]/, ''),
        value: item.codeAgeDays,
        color: toHex(CODE_AGE_COLOR),
        colorIntensity: item.intensity,
      })),
  );

  colorData = computed<PathColorData[]>(() =>
    this.files().map((item) => ({
      path: item.path,
      color: CODE_AGE_COLOR,
      intensity: item.intensity,
    })),
  );

  constructor() {
    effect((onCleanup) => {
      this.state.colorData.set(this.colorData());
      onCleanup(() => this.state.colorData.set([]));
    });
  }
}
