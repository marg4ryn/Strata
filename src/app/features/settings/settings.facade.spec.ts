import { TestBed } from '@angular/core/testing';
import { MockService } from 'ng-mocks';

import { ContextLogger, LoggerService } from '@app/core/logger';
import { SettingsFacade } from './settings.facade';

/** The settings state is tested through the facade; the store and service inside are real. */
describe('SettingsFacade', () => {
  let facade: SettingsFacade;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        {
          provide: LoggerService,
          useValue: MockService(LoggerService, { withContext: () => MockService(ContextLogger) }),
        },
      ],
    });

    facade = TestBed.inject(SettingsFacade);
  });

  it('starts with the panel closed', () => {
    expect(facade.showPanel()).toBe(false);
  });

  it('opens the panel', () => {
    facade.openPanel();

    expect(facade.showPanel()).toBe(true);
  });

  it('closes the panel', () => {
    facade.openPanel();
    facade.closePanel();

    expect(facade.showPanel()).toBe(false);
  });

  it('keeps the panel open when opened twice', () => {
    facade.openPanel();
    facade.openPanel();

    expect(facade.showPanel()).toBe(true);
  });
});
