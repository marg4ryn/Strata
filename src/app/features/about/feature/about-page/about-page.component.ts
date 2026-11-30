import type { AfterViewInit } from '@angular/core';
import { Component, inject, ViewChild, ElementRef } from '@angular/core';
import { Location } from '@angular/common';
import { Router } from '@angular/router';
import { TranslocoPipe } from '@jsverse/transloco';

import { ButtonDirective, IconButtonDirective } from '@app/shared/ui';

interface TeamMember {
  name: string;
  link: string;
}

@Component({
  selector: 'app-about-page',
  imports: [TranslocoPipe, ButtonDirective, IconButtonDirective],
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

  scrollToTop(): void {
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    window.scrollTo({ top: 0, behavior: reduceMotion ? 'auto' : 'smooth' });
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
