import { TestBed } from '@angular/core/testing';
import { TranslocoService } from '@jsverse/transloco';

import { getTranslocoModule } from '@app/core/transloco';
import { LocalizedDatePipe } from './localized-date.pipe';

describe('LocalizedDatePipe', () => {
  let pipe: LocalizedDatePipe;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [getTranslocoModule()],
      providers: [LocalizedDatePipe],
    });

    pipe = TestBed.inject(LocalizedDatePipe);
  });

  it.each([null, undefined, ''])('returns an empty string for %j', (value) => {
    expect(pipe.transform(value)).toBe('');
  });

  it.each([
    ['a Date', new Date(2024, 0, 15)],
    ['a local timestamp', new Date(2024, 0, 15).getTime()],
    ['an ISO local date-time', '2024-01-15T10:30:00'],
  ])('formats %s as a medium date', (_, value) => {
    expect(pipe.transform(value)).toBe('Jan 15, 2024');
  });

  it('formats an ISO date as that calendar day in every time zone', () => {
    // new Date('2024-01-15') would be UTC midnight, i.e. Jan 14 west of Greenwich.
    expect(pipe.transform('2024-01-15')).toBe('Jan 15, 2024');
  });

  it('applies custom format options', () => {
    expect(pipe.transform('2024-01-15T10:30:00', { dateStyle: 'short', timeStyle: 'short' })).toBe(
      '1/15/24, 10:30 AM',
    );
  });

  it('follows the active language', () => {
    TestBed.inject(TranslocoService).setActiveLang('pl');

    expect(pipe.transform('2024-01-15')).toBe('15 sty 2024');
  });
});
