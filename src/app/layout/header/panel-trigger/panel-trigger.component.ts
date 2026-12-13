import type { AfterViewInit, OnDestroy } from '@angular/core';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ViewChild,
  ElementRef,
  Injector,
  input,
  inject,
  effect,
  untracked,
} from '@angular/core';
import { NavigationStart, Router } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { filter } from 'rxjs';
import { CdkPortal } from '@angular/cdk/portal';
import { Overlay } from '@angular/cdk/overlay';
import { FocusTrapFactory } from '@angular/cdk/a11y';

import { NavLinkDirective } from '@app/shared/ui';

import { PanelOverlayController } from '../panel-overlay/panel-overlay.controller';
import { PanelCoordinatorService } from '../panel-coordinator/panel-coordinator.service';
import type { PanelFacade } from '../panel-coordinator/panel-coordinator.service';

@Component({
  selector: 'app-panel-trigger',
  imports: [CdkPortal, NavLinkDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './panel-trigger.component.scss',
  templateUrl: './panel-trigger.component.html',
})
export class PanelTriggerComponent implements AfterViewInit, OnDestroy {
  facade = input.required<PanelFacade>();
  label = input.required<string>();

  @ViewChild('trigger', { read: ElementRef }) private triggerEl!: ElementRef<HTMLButtonElement>;
  @ViewChild('portalRef') private portalRef!: CdkPortal;

  private readonly overlay = inject(Overlay);
  private readonly focusTrapFactory = inject(FocusTrapFactory);
  private readonly injector = inject(Injector);
  private readonly coordinator = inject(PanelCoordinatorService);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  private controller!: PanelOverlayController;

  ngAfterViewInit(): void {
    // Listens only once the inputs are set: the first navigation starts before they are.
    this.router.events
      .pipe(
        filter((event) => event instanceof NavigationStart),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe(() => {
        if (this.facade().showPanel()) this.facade().closePanel();
      });

    this.coordinator.register(this.facade());

    this.controller = new PanelOverlayController({
      overlay: this.overlay,
      focusTrapFactory: this.focusTrapFactory,
      portal: this.portalRef,
      trigger: this.triggerEl,
      facade: this.facade(),
    });

    effect(
      () => {
        const open = this.facade().showPanel();
        untracked(() => {
          if (open) {
            this.coordinator.notifyOpened(this.facade());
            this.controller.attach();
          } else {
            this.controller.detach();
          }
        });
      },
      { injector: this.injector },
    );
  }

  toggle(): void {
    if (this.facade().showPanel()) {
      this.facade().closePanel();
      return;
    }

    window.scrollTo({ top: 0, behavior: 'auto' });
    this.facade().openPanel();
  }

  ngOnDestroy(): void {
    this.coordinator.unregister(this.facade());
    this.controller?.detach();
  }
}
