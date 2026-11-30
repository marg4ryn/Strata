import { registerLocaleData } from '@angular/common';
import localePl from '@angular/common/locales/pl';
import { TestBed } from '@angular/core/testing';
import { TranslocoService } from '@jsverse/transloco';

import { getTranslocoModule } from '@app/core/transloco';
import { LocalizedNumberPipe } from './localized-number.pipe';

describe('LocalizedNumberPipe', () => {
  let pipe: LocalizedNumberPipe;

  beforeAll(() => {
    registerLocaleData(localePl);
  });

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [getTranslocoModule()],
      providers: [LocalizedNumberPipe],
    });

    pipe = TestBed.inject(LocalizedNumberPipe);
  });

  it.each([null, undefined])('returns an empty string for %s', (value) => {
    expect(pipe.transform(value)).toBe('');
  });

  it.each([
    [0, '0'],
    [1234, '1,234'],
    [1234.5, '1,234.5'],
    [1234.5678, '1,234.57'],
    [-42.5, '-42.5'],
  ])('formats %d as "%s" with up to two decimal places by default', (value, expected) => {
    expect(pipe.transform(value)).toBe(expected);
  });

  it.each([
    ['1.2-2', '1,234.50'],
    ['1.0-0', '1,235'],
  ])('applies digitsInfo "%s"', (digitsInfo, expected) => {
    expect(pipe.transform(1234.5, digitsInfo)).toBe(expected);
  });

  it('formats a value expressed in percent points as a percentage', () => {
    expect(pipe.transform(42.5, '1.0-1', 'percent')).toBe('42.5%');
  });

  it('follows the active language', () => {
    TestBed.inject(TranslocoService).setActiveLang('pl');

    // Polish groups thousands with a non-breaking space and uses a decimal comma.
    expect(pipe.transform(1234.5)).toBe('1 234,5');
    expect(pipe.transform(42.5, '1.0-1', 'percent')).toBe('42,5%');
  });
});
