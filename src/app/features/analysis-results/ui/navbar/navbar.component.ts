import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  effect,
  inject,
  input,
  signal,
  viewChild,
} from '@angular/core';
import type { TemplateRef } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { CdkMenuModule } from '@angular/cdk/menu';
import type { CdkMenuTrigger } from '@angular/cdk/menu';
import { Overlay } from '@angular/cdk/overlay';
import type { ConnectedPosition } from '@angular/cdk/overlay';
import { Dialog } from '@angular/cdk/dialog';
import type { DialogRef } from '@angular/cdk/dialog';
import { BreakpointObserver } from '@angular/cdk/layout';
import {
  Router,
  NavigationEnd,
  NavigationStart,
  RouterLink,
  RouterLinkActive,
} from '@angular/router';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { filter, map, startWith } from 'rxjs/operators';
import { TranslocoPipe } from '@jsverse/transloco';

import { IconButtonDirective, NavLinkDirective } from '@app/shared/ui';

export interface NavLinkGroup {
  icon: TemplateRef<void>;
  labelKey: string;
  links: NavLink[];
}

export interface NavLink {
  labelKey: string;
  path: string;
  /** The page's illustration, as the overview shows it. */
  image?: string;
}

@Component({
  selector: 'app-navbar',
  imports: [
    CdkMenuModule,
    NgTemplateOutlet,
    RouterLink,
    RouterLinkActive,
    TranslocoPipe,
    NavLinkDirective,
    IconButtonDirective,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './navbar.component.scss',
  templateUrl: './navbar.component.html',
})
export class NavbarComponent {
  private readonly breakpointObserver = inject(BreakpointObserver);
  private readonly router = inject(Router);
  private readonly dialog = inject(Dialog);
  private readonly overlay = inject(Overlay);

  groups = input.required<NavLinkGroup[]>();

  private readonly drawerTemplate = viewChild<TemplateRef<void>>('drawer');
  private drawerRef: DialogRef<unknown, void> | null = null;
  /** Whether the menu of all pages is open on a narrow screen. */
  readonly drawerOpen = signal(false);

  private readonly currentUrl = toSignal(
    this.router.events.pipe(
      filter((e): e is NavigationEnd => e instanceof NavigationEnd),
      map((e) => e.urlAfterRedirects),
      startWith(this.router.url),
    ),
    { initialValue: this.router.url },
  );

  /** The link of the page shown now, named next to the menu button on a narrow screen. */
  readonly currentLink = computed(() => {
    const path = this.currentUrl().split(/[?#]/)[0];
    return this.groups()
      .flatMap((group) => group.links)
      .find((link) => path.endsWith(`/${link.path}`));
  });

  private hoverCloseTimeout: ReturnType<typeof setTimeout> | null = null;

  readonly menuPositions: ConnectedPosition[] = [
    {
      originX: 'start',
      originY: 'bottom',
      overlayX: 'start',
      overlayY: 'top',
      offsetY: 3,
    },
  ];

  readonly isMobile = toSignal(
    this.breakpointObserver.observe('(max-width: 600px)').pipe(map((result) => result.matches)),
    { initialValue: false },
  );

  constructor() {
    // Going to another page, even with the browser's back button, closes the menu.
    this.router.events
      .pipe(
        filter((event) => event instanceof NavigationStart),
        takeUntilDestroyed(),
      )
      .subscribe(() => this.closeDrawer());

    // The menu belongs to the narrow screen only.
    effect(() => {
      if (!this.isMobile()) this.closeDrawer();
    });

    inject(DestroyRef).onDestroy(() => this.closeDrawer());
  }

  isGroupActive(group: NavLinkGroup): boolean {
    const url = this.currentUrl();
    return group.links.some((link) => url.includes(link.path));
  }

  openDrawer(): void {
    const template = this.drawerTemplate();
    if (this.drawerRef || !template) return;

    const drawerRef = this.dialog.open(template, {
      ariaLabelledBy: 'navbar-drawer-title',
      width: 'min(320px, 85vw)',
      height: '100%',
      maxHeight: '100%',
      positionStrategy: this.overlay.position().global().left('0').top('0'),
    });
    this.drawerRef = drawerRef;
    this.drawerOpen.set(true);
    drawerRef.closed.subscribe(() => {
      this.drawerRef = null;
      this.drawerOpen.set(false);
    });
  }

  closeDrawer(): void {
    this.drawerRef?.close();
  }

  onTriggerHover(event: PointerEvent, trigger: CdkMenuTrigger): void {
    if (event.pointerType === 'touch') return;
    this.clearHoverTimeout();
    if (!trigger.isOpen()) {
      trigger.open();
    }
  }

  onTriggerLeave(event: PointerEvent, trigger: CdkMenuTrigger): void {
    if (event.pointerType === 'touch') return;
    this.hoverCloseTimeout = setTimeout(() => trigger.close(), 200);
  }

  clearHoverTimeout(): void {
    if (this.hoverCloseTimeout) {
      clearTimeout(this.hoverCloseTimeout);
      this.hoverCloseTimeout = null;
    }
  }
}
