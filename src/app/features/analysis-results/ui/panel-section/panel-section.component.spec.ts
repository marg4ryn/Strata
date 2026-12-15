import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import type { ComponentFixture } from '@angular/core/testing';

import { getTranslocoModule } from '@app/core/transloco';
import { PanelSectionComponent } from './panel-section.component';

@Component({
  imports: [PanelSectionComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-panel-section titleKey="analysisResults.navbar.hotspots" [infoKey]="infoKey()">
      <p class="content">Content</p>
    </app-panel-section>
  `,
})
class HostComponent {
  readonly infoKey = signal<string | undefined>(undefined);
}

describe('PanelSectionComponent', () => {
  let fixture: ComponentFixture<HostComponent>;

  beforeEach(() => {
    TestBed.configureTestingModule({ imports: [getTranslocoModule()] });
    fixture = TestBed.createComponent(HostComponent);
  });

  function element(): HTMLElement {
    fixture.detectChanges();
    return fixture.nativeElement;
  }

  it('shows its title, in full on hover, above the projected content', () => {
    const title = element().querySelector('.panel-section__heading-label')!;

    expect(title.textContent!.trim()).toBe('Hotspots');
    expect(title.getAttribute('title')).toBe('Hotspots');
    expect(element().querySelector('.panel-section .content')).not.toBeNull();
  });

  it('shows the info icon only when there is an explanation', () => {
    expect(element().querySelector('app-info-tooltip')).toBeNull();

    fixture.componentInstance.infoKey.set('analysisResults.navbar.hotspots');

    expect(element().querySelector('app-info-tooltip')).not.toBeNull();
  });
});
