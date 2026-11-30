import { TestBed } from '@angular/core/testing';
import { TranslocoService } from '@jsverse/transloco';

import { getTranslocoModule } from '@app/core/transloco';
import { LocalizedDurationPipe } from './localized-duration.pipe';

describe('LocalizedDurationPipe', () => {
  let pipe: LocalizedDurationPipe;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [getTranslocoModule()],
      providers: [LocalizedDurationPipe],
    });

    pipe = TestBed.inject(LocalizedDurationPipe);
  });

  it.each([null, undefined])('returns an empty string for %s', (value) => {
    expect(pipe.transform(value)).toBe('');
  });

  it.each([
    [0, '0s'],
    [1, '1s'],
    [59, '59s'],
  ])('shows only seconds below a minute: %ds → "%s"', (seconds, expected) => {
    expect(pipe.transform(seconds)).toBe(expected);
  });

  it.each([
    [60, '1m 0s'],
    [120, '2m 0s'],
    [125, '2m 5s'],
    [3599, '59m 59s'],
  ])('shows minutes and seconds below an hour: %ds → "%s"', (seconds, expected) => {
    expect(pipe.transform(seconds)).toBe(expected);
  });

  it.each([
    [3600, '1h'],
    [3605, '1h'],
    [3725, '1h 2m'],
    [90125, '25h 2m'],
  ])('shows hours and minutes, dropping seconds: %ds → "%s"', (seconds, expected) => {
    expect(pipe.transform(seconds)).toBe(expected);
  });

  it('follows the active language', () => {
    TestBed.inject(TranslocoService).setActiveLang('pl');

    expect(pipe.transform(3725)).toBe('1 godz. 2 min');
    expect(pipe.transform(125)).toBe('2 min 5 s');
  });
});
