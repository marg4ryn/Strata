import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { getTranslocoModule } from '@app/core/transloco';
import { SettingsSectionComponent } from './settings-section.component';

@Component({
  imports: [SettingsSectionComponent],
  template: `
    <app-settings-section headerKey="settings.language.header">
      <button class="projected">Projected control</button>
    </app-settings-section>
  `,
})
class HostComponent {}

describe('SettingsSectionComponent', () => {
  let section: HTMLElement;

  beforeEach(async () => {
    TestBed.configureTestingModule({ imports: [getTranslocoModule()] });

    const fixture = TestBed.createComponent(HostComponent);
    fixture.detectChanges();
    await fixture.whenStable();
    section = fixture.nativeElement.querySelector('section');
  });

  it('shows the translated header as a heading', () => {
    expect(section.querySelector('h2')!.textContent).toBe('Language');
  });

  it('renders the projected content inside the section', () => {
    expect(section.querySelector('.settings-section__content .projected')).not.toBeNull();
  });
});
