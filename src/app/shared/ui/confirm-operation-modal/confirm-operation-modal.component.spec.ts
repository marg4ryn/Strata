import type { ComponentFixture } from '@angular/core/testing';
import { TestBed } from '@angular/core/testing';
import { InteractivityChecker } from '@angular/cdk/a11y';

import { getTranslocoModule } from '@app/core/transloco';
import type { ModalType } from '../confirm-operation/confirm-operation.service';
import { ConfirmOperationModalComponent } from './confirm-operation-modal.component';

type Inputs = Partial<{ labelKey: string; params: Record<string, unknown>; type: ModalType }>;

describe('ConfirmOperationModalComponent', () => {
  let fixture: ComponentFixture<ConfirmOperationModalComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [getTranslocoModule()],
      providers: [
        // jsdom has no layout, so CDK would consider every element non-focusable.
        {
          provide: InteractivityChecker,
          useValue: { isFocusable: () => true, isTabbable: () => true },
        },
      ],
    }).compileComponents();
  });

  async function create(inputs: Inputs = {}): Promise<void> {
    fixture = TestBed.createComponent(ConfirmOperationModalComponent);
    for (const [name, value] of Object.entries(inputs)) {
      fixture.componentRef.setInput(name, value);
    }
    fixture.detectChanges();
    await fixture.whenStable();
  }

  function title(): string {
    return fixture.nativeElement.querySelector('.modal__title').textContent.trim();
  }

  function button(label: 'Cancel' | 'Confirm'): HTMLButtonElement {
    const buttons = Array.from<HTMLButtonElement>(fixture.nativeElement.querySelectorAll('button'));
    return buttons.find((candidate) => candidate.textContent?.trim() === label)!;
  }

  it('is announced as a modal dialog', async () => {
    await create();

    const dialog = fixture.nativeElement.querySelector('.modal');
    expect(dialog.getAttribute('role')).toBe('dialog');
    expect(dialog.getAttribute('aria-modal')).toBe('true');
  });

  describe('question', () => {
    it('asks the default question', async () => {
      await create();

      expect(title()).toBe('This operation cannot be undone. Are you sure?');
    });

    it('asks a custom question with interpolated params', async () => {
      await create({ labelKey: 'confirmations.loadAnalysis', params: { repoName: 'strata' } });

      expect(title()).toBe('Load the strata analysis?');
    });
  });

  describe('actions', () => {
    it('emits dismissEvent when the user cancels', async () => {
      await create();
      const dismissed = vi.fn();
      fixture.componentInstance.dismissEvent.subscribe(dismissed);

      button('Cancel').click();

      expect(dismissed).toHaveBeenCalledOnce();
    });

    it('emits confirmEvent when the user confirms', async () => {
      await create();
      const confirmed = vi.fn();
      fixture.componentInstance.confirmEvent.subscribe(confirmed);

      button('Confirm').click();

      expect(confirmed).toHaveBeenCalledOnce();
    });
  });

  describe('type', () => {
    it('defaults to a dangerous operation with focus on the safe choice', async () => {
      await create();

      expect(button('Confirm').classList).toContain('btn--danger');
      expect(document.activeElement).toBe(button('Cancel'));
    });

    it('presents a regular confirmation with focus on the confirm button', async () => {
      await create({ type: 'confirm' });

      expect(button('Confirm').classList).toContain('btn--primary');
      expect(document.activeElement).toBe(button('Confirm'));
    });

    it.each<ModalType>(['danger', 'confirm'])(
      'always renders cancel as a secondary button for type=%s',
      async (type) => {
        await create({ type });

        expect(button('Cancel').classList).toContain('btn--secondary');
      },
    );
  });
});
