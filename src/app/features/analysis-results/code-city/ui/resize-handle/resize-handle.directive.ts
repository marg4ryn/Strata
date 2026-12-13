import { Directive, computed, input, model, signal } from '@angular/core';

/** 'vertical' for a bar between panes side by side, dragged sideways; 'horizontal' for one between panes one above the other. */
export type ResizeHandleOrientation = 'vertical' | 'horizontal';

/**
 * A bar between two panes that sets the size of one of them: dragged with the pointer, moved
 * with the arrow keys, set to its least or greatest size with Home and End, and back to its
 * default with Enter or a double click. Screen readers read it as a separator with its value.
 */
@Directive({
  selector: '[appResizeHandle]',
  host: {
    role: 'separator',
    tabindex: '0',
    '[attr.aria-orientation]': 'orientation()',
    '[attr.aria-valuenow]': 'roundedValue()',
    '[attr.aria-valuemin]': 'min()',
    '[attr.aria-valuemax]': 'max()',
    '[class.resize-handle--dragging]': 'dragging()',
    '(pointerdown)': 'startDrag($event)',
    '(pointermove)': 'drag($event)',
    '(pointerup)': 'endDrag($event)',
    '(pointercancel)': 'endDrag($event)',
    '(keydown)': 'handleKeydown($event)',
    '(dblclick)': 'reset()',
  },
})
export class ResizeHandleDirective {
  readonly orientation = input.required<ResizeHandleOrientation>();
  readonly value = model.required<number>();
  readonly min = input.required<number>();
  readonly max = input.required<number>();
  readonly defaultValue = input.required<number>();
  /** How far the pointer moves for one unit of the value. */
  readonly pixelsPerUnit = input(1);
  /** How much an arrow key changes the value. */
  readonly step = input(1);

  protected readonly roundedValue = computed(() => Math.round(this.value()));
  protected readonly dragging = signal(false);

  private dragStart: { position: number; value: number } | null = null;

  protected startDrag(event: PointerEvent): void {
    if (event.button !== 0) return;
    // Keeps the text from being selected and the panes below from reacting while dragging.
    event.preventDefault();
    (event.currentTarget as HTMLElement).setPointerCapture?.(event.pointerId);
    this.dragStart = { position: this.position(event), value: this.value() };
    this.dragging.set(true);
  }

  protected drag(event: PointerEvent): void {
    if (this.dragStart === null) return;
    const moved = (this.position(event) - this.dragStart.position) / this.pixelsPerUnit();
    this.set(this.dragStart.value + moved);
  }

  protected endDrag(event: PointerEvent): void {
    if (this.dragStart === null) return;
    (event.currentTarget as HTMLElement).releasePointerCapture?.(event.pointerId);
    this.dragStart = null;
    this.dragging.set(false);
  }

  protected handleKeydown(event: KeyboardEvent): void {
    const [decrease, increase] =
      this.orientation() === 'vertical' ? ['ArrowLeft', 'ArrowRight'] : ['ArrowUp', 'ArrowDown'];
    switch (event.key) {
      case decrease:
        this.set(this.value() - this.step());
        break;
      case increase:
        this.set(this.value() + this.step());
        break;
      case 'Home':
        this.set(this.min());
        break;
      case 'End':
        this.set(this.max());
        break;
      case 'Enter':
        this.reset();
        break;
      default:
        return;
    }
    event.preventDefault();
  }

  protected reset(): void {
    this.set(this.defaultValue());
  }

  private set(value: number): void {
    this.value.set(Math.min(Math.max(value, this.min()), this.max()));
  }

  private position(event: PointerEvent): number {
    return this.orientation() === 'vertical' ? event.clientX : event.clientY;
  }
}
