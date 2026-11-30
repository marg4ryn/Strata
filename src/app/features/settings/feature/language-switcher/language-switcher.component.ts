import { ChangeDetectionStrategy, Component, inject, output } from '@angular/core';
import { marker } from '@jsverse/transloco-keys-manager/marker';

import { LanguageFacade, LANGUAGES, SYSTEM_PREFERENCE } from '@app/core/language';
import type { LangPreference } from '@app/core/language';
import { DropdownComponent } from '@app/shared/ui';
import type { DropdownOption } from '@app/shared/ui';

@Component({
  selector: 'app-language-switcher',
  imports: [DropdownComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './language-switcher.component.html',
})
export class LanguageSwitcherComponent {
  private readonly facade = inject(LanguageFacade);

  readonly openedChange = output<boolean>();

  readonly ariaLabelKey = marker('settings.language.ariaLabel');
  readonly current = this.facade.langPreference;

  readonly options: DropdownOption<LangPreference>[] = [
    { value: SYSTEM_PREFERENCE, labelKey: marker('settings.language.system') },
    ...LANGUAGES,
  ];

  // The dropdown closes itself and emits only when the selection actually changes.
  select(value: LangPreference): void {
    this.facade.setPreference(value);
  }
}
