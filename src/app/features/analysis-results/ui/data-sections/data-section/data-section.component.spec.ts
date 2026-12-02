import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { DataSectionComponent } from './data-section.component';

@Component({
  imports: [DataSectionComponent],
  template: `<app-data-section>
    <span slot="header">Statistics</span>
    <p slot="content">Ten commits</p>
    <p>Not in a slot</p>
  </app-data-section>`,
})
class HostComponent {}

describe('DataSectionComponent', () => {
  it('shows the header slot as the heading and the content slot below it', () => {
    const fixture = TestBed.createComponent(HostComponent);
    fixture.detectChanges();
    const section: HTMLElement = fixture.nativeElement.querySelector('section');

    expect(section.querySelector('h2')!.textContent!.trim()).toBe('Statistics');
    expect(section.querySelector('.data-section__content')!.textContent!.trim()).toBe(
      'Ten commits',
    );
    expect(section.textContent).not.toContain('Not in a slot');
  });
});
