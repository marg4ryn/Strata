import { Directive, TemplateRef, inject, input } from '@angular/core';
import type { OnDestroy, OnInit } from '@angular/core';
import { CodeCityStateService } from '../../data-access/code-city-state/code-city-state.service';

@Directive({ selector: '[shellTemplate]' })
export class CodeCityTemplateDirective implements OnInit, OnDestroy {
  private tpl = inject<TemplateRef<unknown>>(TemplateRef);
  private state = inject(CodeCityStateService);

  /** The explanation of the view's list, as a translation key. */
  readonly infoKey = input<string | null>(null);

  ngOnInit(): void {
    this.state.template.set(this.tpl);
    this.state.infoKey.set(this.infoKey());
  }

  ngOnDestroy(): void {
    this.state.template.set(null);
    this.state.infoKey.set(null);
  }
}
