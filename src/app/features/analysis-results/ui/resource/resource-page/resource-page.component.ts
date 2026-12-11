import { ChangeDetectionStrategy, Component, computed, contentChild, input } from '@angular/core';
import type { ResourceRef, TemplateRef } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { NgTemplateOutlet } from '@angular/common';

import { delayedLoading } from '@app/shared/utils';
import { AnalysisErrorComponent } from '../analysis-error/analysis-error.component';
import { AnalysisLoadingComponent } from '../analysis-loading/analysis-loading.component';
import { AnalysisNotFoundComponent } from '../analysis-not-found/analysis-not-found.component';

@Component({
  selector: 'app-resource-page',
  imports: [
    NgTemplateOutlet,
    AnalysisErrorComponent,
    AnalysisLoadingComponent,
    AnalysisNotFoundComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './resource-page.component.html',
  styleUrl: './resource-page.component.scss',
})
export class ResourcePageComponent<T> {
  data = input.required<ResourceRef<T>>();
  delay = input<number>(200);
  minDisplay = input<number>(300);
  content = contentChild.required<TemplateRef<{ $implicit: T }>>('content');

  showLoading = delayedLoading(() => this.data().isLoading(), this.delay, this.minDisplay);

  isNotFound = computed(() => {
    const err = this.data().error();
    return err instanceof HttpErrorResponse && err.status === 404;
  });

  retry(): void {
    // The loader replaces the error at once, without the delay.
    this.showLoading.showNow();
    this.data().reload();
  }
}
