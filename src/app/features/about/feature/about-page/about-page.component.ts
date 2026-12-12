import type { AfterViewInit } from '@angular/core';
import { Component, inject, ViewChild, ElementRef } from '@angular/core';
import { Location } from '@angular/common';
import { Router } from '@angular/router';
import { TranslocoPipe } from '@jsverse/transloco';

import { IconButtonDirective, ScrollToTopComponent } from '@app/shared/ui';

interface TeamMember {
  name: string;
  link: string;
}

@Component({
  selector: 'app-about-page',
  imports: [TranslocoPipe, IconButtonDirective, ScrollToTopComponent],
  templateUrl: './about-page.component.html',
  styleUrl: './about-page.component.scss',
})
export class AboutPageComponent implements AfterViewInit {
  @ViewChild('backBtn', { read: ElementRef }) backBtn!: ElementRef<HTMLButtonElement>;

  private readonly location = inject(Location);
  private readonly router = inject(Router);

  ngAfterViewInit() {
    this.backBtn.nativeElement.focus();
  }

  readonly teamMembers: TeamMember[] = [
    { name: 'Wiktor Piekarski', link: 'https://github.com/Vixoner' },
    { name: 'Jan Powęski', link: 'https://github.com/marg4ryn' },
    { name: 'Michał Sosnowski', link: 'https://github.com/SosnowskiMichal' },
    { name: 'Michał Wąsiński', link: 'https://github.com/micwasi15' },
  ];

  /** After scrolling back to the top, the focus goes there too. */
  focusCloseButton(): void {
    this.backBtn.nativeElement.focus({ preventScroll: true });
  }

  close(): void {
    if (this.router.lastSuccessfulNavigation()?.previousNavigation) {
      this.location.back();
    } else {
      void this.router.navigateByUrl('/');
    }
  }
}
