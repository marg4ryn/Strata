import { Component, signal } from '@angular/core';
import type { ComponentFixture } from '@angular/core/testing';
import { TestBed } from '@angular/core/testing';
import { OverlayContainer } from '@angular/cdk/overlay';

import { getTranslocoModule } from '@app/core/transloco';
import { LanguageFacade } from '@app/core/language';
import type { LangPreference } from '@app/core/language';
import { LanguageSwitcherComponent } from './language-switcher.component';

@Component({
  imports: [LanguageSwitcherComponent],
  template: `<app-language-switcher (openedChange)="openedChanges.push($event)" />`,
})
class HostComponent {
  readonly openedChanges: boolean[] = [];
}

describe('LanguageSwitcherComponent', () => {
  let fixture: ComponentFixture<HostComponent>;
  let overlay: HTMLElement;
  let preference: ReturnType<typeof signal<LangPreference>>;
  let setPreference: ReturnType<typeof vi.fn>;

  beforeEach(async () => {
    preference = signal<LangPreference>('en');
    setPreference = vi.fn((value: LangPreference) => preference.set(value));

    TestBed.configureTestingModule({
      imports: [getTranslocoModule()],
      providers: [
        { provide: LanguageFacade, useValue: { langPreference: preference, setPreference } },
      ],
    });

    fixture = TestBed.createComponent(HostComponent);
    overlay = TestBed.inject(OverlayContainer).getContainerElement();
    await render();
  });

  async function render(): Promise<void> {
    fixture.detectChanges();
    await fixture.whenStable();
  }

  function trigger(): HTMLButtonElement {
    return fixture.nativeElement.querySelector('button');
  }

  function options(): HTMLElement[] {
    return Array.from(overlay.querySelectorAll<HTMLElement>('[role="option"]'));
  }

  function option(label: string): HTMLElement {
    return options().find((candidate) => candidate.textContent?.trim() === label)!;
  }

  function isOpen(): boolean {
    return overlay.querySelector('[role="listbox"]') !== null;
  }

  async function open(): Promise<void> {
    trigger().click();
    await render();
  }

  async function choose(label: string): Promise<void> {
    await open();
    option(label).click();
    await render();
  }

  describe('trigger', () => {
    it('has a translated accessible name', () => {
      expect(trigger().getAttribute('aria-label')).toBe('Select language');
    });

    it.each<[LangPreference, string]>([
      ['en', 'English'],
      ['pl', 'Polski'],
      ['system', 'System'],
    ])('shows the "%s" preference as "%s"', async (value, label) => {
      preference.set(value);
      await render();

      expect(trigger().textContent?.trim()).toBe(label);
    });
  });

  it('offers the system preference and every language', async () => {
    await open();

    expect(options().map((candidate) => candidate.textContent?.trim())).toEqual([
      'System',
      'English',
      'Polski',
    ]);
  });

  it('switches to the chosen language and closes', async () => {
    await choose('Polski');

    expect(setPreference).toHaveBeenCalledExactlyOnceWith('pl');
    expect(trigger().textContent?.trim()).toBe('Polski');
    expect(isOpen()).toBe(false);
  });

  it('switches to following the system language', async () => {
    await choose('System');

    expect(setPreference).toHaveBeenCalledExactlyOnceWith('system');
  });

  it('only closes when the current language is chosen again', async () => {
    await choose('English');

    expect(setPreference).not.toHaveBeenCalled();
    expect(isOpen()).toBe(false);
  });

  it('reports when its list opens and closes', async () => {
    await choose('Polski');

    expect(fixture.componentInstance.openedChanges).toEqual([true, false]);
  });
});
