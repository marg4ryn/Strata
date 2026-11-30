import { Component } from '@angular/core';
import type { ComponentFixture } from '@angular/core/testing';
import { TestBed } from '@angular/core/testing';
import type { ValidationError } from '@angular/forms/signals';

import { getTranslocoModule } from '@app/core/transloco';
import type { AnalysisTargetFormModel } from '../../analysis-run.model';
import { AnalysisTargetFormComponent } from './analysis-target-form.component';

const VALID_URL = 'https://github.com/owner/repo.git';

@Component({
  imports: [AnalysisTargetFormComponent],
  template: `<app-analysis-target-form (analysisTargetData)="submitted.push($event)" />`,
})
class HostComponent {
  readonly submitted: AnalysisTargetFormModel[] = [];
}

describe('AnalysisTargetFormComponent', () => {
  let fixture: ComponentFixture<HostComponent>;

  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 0, 15, 12, 0));

    TestBed.configureTestingModule({ imports: [getTranslocoModule()] });

    fixture = TestBed.createComponent(HostComponent);
    fixture.detectChanges();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  function form(): HTMLElement {
    return fixture.nativeElement;
  }

  function urlInput(): HTMLInputElement {
    return form().querySelector('#analysisTargetURL')!;
  }

  function limitRangeCheckbox(): HTMLInputElement {
    return form().querySelector('input[type="checkbox"]')!;
  }

  function dateInputs(): HTMLInputElement[] {
    return Array.from(form().querySelectorAll('input[type="date"]'));
  }

  function submitButton(): HTMLButtonElement {
    return form().querySelector('button[type="submit"]')!;
  }

  function errors(id: 'target-url-errors' | 'start-date-errors' | 'end-date-errors'): string[] {
    return Array.from(form().querySelectorAll(`#${id} li`)).map((li) => li.textContent!.trim());
  }

  /** Types a value and leaves the field, like a user does. */
  function type(input: HTMLInputElement, value: string): void {
    input.value = value;
    input.dispatchEvent(new Event('input'));
    input.dispatchEvent(new Event('blur'));
    fixture.detectChanges();
  }

  async function wait(ms: number): Promise<void> {
    await vi.advanceTimersByTimeAsync(ms);
    fixture.detectChanges();
  }

  async function submit(): Promise<void> {
    form().querySelector('form')!.requestSubmit();
    await wait(0);
  }

  function limitRange(): void {
    limitRangeCheckbox().click();
    fixture.detectChanges();
  }

  describe('repository URL', () => {
    it.each([
      ['', 'URL is required'],
      ['not-a-url', 'Enter a valid URL'],
      ['https://github.com/owner/repo', 'Enter a valid URL'],
    ])('rejects "%s" with "%s"', async (value, message) => {
      type(urlInput(), value);
      await wait(300);

      expect(errors('target-url-errors')).toEqual([message]);
      expect(urlInput().classList).toContain('invalid');
    });

    it('rejects a URL longer than 500 characters', async () => {
      type(urlInput(), `https://github.com/${'a'.repeat(500)}.git`);
      await wait(300);

      expect(errors('target-url-errors')).toHaveLength(1);
    });

    it('accepts a git repository URL', async () => {
      type(urlInput(), VALID_URL);
      await wait(300);

      expect(errors('target-url-errors')).toEqual([]);
      expect(urlInput().classList).not.toContain('invalid');
    });

    it('waits 300ms after typing before validating', async () => {
      // Leaving the field commits the value at once, so keep typing in an already touched field.
      type(urlInput(), VALID_URL);
      urlInput().value = 'not-a-url';
      urlInput().dispatchEvent(new Event('input'));
      fixture.detectChanges();

      await wait(299);
      expect(errors('target-url-errors')).toEqual([]);

      await wait(1);
      expect(errors('target-url-errors')).toEqual(['Enter a valid URL']);
    });

    it('shows no errors before the user leaves the field', () => {
      expect(errors('target-url-errors')).toEqual([]);
      expect(urlInput().classList).not.toContain('invalid');
    });
  });

  describe('date range', () => {
    it('is hidden until the range is limited', () => {
      expect(dateInputs()).toHaveLength(0);

      limitRange();

      expect(dateInputs()).toHaveLength(2);
    });

    it('requires both dates once the range is limited', async () => {
      type(urlInput(), VALID_URL);
      limitRange();

      await submit();

      expect(errors('start-date-errors')).toEqual(['Start date is required']);
      expect(errors('end-date-errors')).toEqual(['End date is required']);
    });

    describe('when limited', () => {
      beforeEach(() => limitRange());

      it('rejects dates before 1970', () => {
        type(dateInputs()[0], '1969-12-31');
        type(dateInputs()[1], '1969-12-31');

        expect(errors('start-date-errors')).toEqual(['Date cannot be earlier than 1/1/1970']);
        expect(errors('end-date-errors')).toContain('Date cannot be earlier than 1/1/1970');
      });

      it('rejects dates in the future', () => {
        type(dateInputs()[0], '2026-01-16');
        type(dateInputs()[1], '2026-01-16');

        expect(errors('start-date-errors')).toEqual(['Date cannot be in the future']);
        expect(errors('end-date-errors')).toEqual(['Date cannot be in the future']);
      });

      it('rejects an end date before the start date', () => {
        type(dateInputs()[0], '2024-06-15');
        type(dateInputs()[1], '2024-01-01');

        expect(errors('end-date-errors')).toEqual(['End date must be after start date']);
      });

      it('accepts a range from 1970 up to today', () => {
        type(dateInputs()[0], '1970-01-01');
        type(dateInputs()[1], '2026-01-15');

        expect(errors('start-date-errors')).toEqual([]);
        expect(errors('end-date-errors')).toEqual([]);
      });
    });
  });

  describe('submitting', () => {
    it('focuses the first invalid field instead of submitting', async () => {
      await submit();

      expect(document.activeElement).toBe(urlInput());
      expect(fixture.componentInstance.submitted).toEqual([]);
    });

    it('submits the whole history of a repository', async () => {
      type(urlInput(), VALID_URL);
      await wait(300);

      await submit();

      expect(fixture.componentInstance.submitted).toEqual([
        { targetURL: VALID_URL, limitRange: false, startDate: null, endDate: null },
      ]);
    });

    it('submits a limited range with the dates at UTC midnight', async () => {
      type(urlInput(), VALID_URL);
      limitRange();
      type(dateInputs()[0], '2024-01-01');
      type(dateInputs()[1], '2024-06-30');
      await wait(300);

      await submit();

      expect(fixture.componentInstance.submitted).toEqual([
        {
          targetURL: VALID_URL,
          limitRange: true,
          startDate: new Date('2024-01-01T00:00:00Z'),
          endDate: new Date('2024-06-30T00:00:00Z'),
        },
      ]);
    });

    it('clears the form after submitting', async () => {
      type(urlInput(), VALID_URL);
      limitRange();
      await wait(300);
      type(dateInputs()[0], '2024-01-01');
      type(dateInputs()[1], '2024-06-30');

      await submit();

      expect(urlInput().value).toBe('');
      expect(limitRangeCheckbox().checked).toBe(false);
      expect(dateInputs()).toHaveLength(0);
    });

    it('disables the submit button while submitting', async () => {
      type(urlInput(), VALID_URL);
      await wait(300);

      form().querySelector('form')!.requestSubmit();
      fixture.detectChanges();

      expect(submitButton().disabled).toBe(true);
      expect(submitButton().textContent).toContain('Loading');

      await wait(0);

      expect(submitButton().disabled).toBe(false);
      expect(submitButton().textContent).toContain('Start Analysis');
    });
  });

  // jsdom clears unparsable values of date inputs, so a parse error (which has no message)
  // cannot be produced through the DOM.
  it('falls back to a generic message for errors without one', () => {
    const component = TestBed.createComponent(AnalysisTargetFormComponent).componentInstance;

    expect(component.errorMessage({ kind: 'parse' } as ValidationError)).toBe(
      'analysisRun.form.dateInvalid',
    );
  });
});
