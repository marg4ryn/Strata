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
import type { Hotspot } from '../../../../models/hotspots.model';
import { toHex } from '../../../utils/color/color.utils';
import { HOTSPOT_COLOR, topHotspots } from '../../../utils/top-hotspots/top-hotspots.utils';

const MIN_INTENSITY = 0.1;

@Component({
  selector: 'app-hotspots',
  imports: [CodeCityTemplateDirective, CodeCityListComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './hotspots.component.html',
})
export class HotspotsComponent {
  private readonly facade = inject(AnalysisResultsFacade);
  private readonly transloco = inject(TranslocoService);
  readonly state = inject(CodeCityStateService);

  readonly titleKey = marker('analysisResults.hotspots.title');
  readonly infoKey = marker('analysisResults.hotspots.info');

  id = input.required<string>();

  private readonly activeLang = toSignal(this.transloco.langChanges$, {
    initialValue: this.transloco.getActiveLang(),
  });

  resource = pageResource<Hotspot[]>(
    () => this.facade.getHotspots(this.id()),
    () => this.id(),
  );

  private readonly topHotspots = computed<Hotspot[]>(() =>
    topHotspots(this.resource.hasValue() ? this.resource.value() : [], this.activeLang()),
  );

  /** The top hotspots with their color intensity, the fainter the less likely they are. */
  private readonly shownHotspots = computed(() => {
    const top = this.topHotspots();
    if (top.length === 0) return [];

    const max = top[0].normalizedValue;
    const min = top[top.length - 1].normalizedValue;
    const range = max - min;

    return top.map((item) => {
      const t = range === 0 ? 1 : (item.normalizedValue - min) / range;
      return { ...item, intensity: MIN_INTENSITY + t * (1 - MIN_INTENSITY) };
    });
  });

  hotspotItems = computed<CodeCityListItem[]>(() =>
    this.shownHotspots().map((item) => ({
      path: item.path,
      name: item.path.replace(/^.*[\\/]/, ''),
      value: item.normalizedValue,
      color: toHex(HOTSPOT_COLOR),
      colorIntensity: item.intensity,
    })),
  );

  colorData = computed<PathColorData[]>(() =>
    this.shownHotspots().map((item) => ({
      path: item.path,
      color: HOTSPOT_COLOR,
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
