import { computed, Directive, input } from '@angular/core';

export type IconButtonVariant = 'close' | 'delete';
export type IconButtonSize = 'sm' | 'lg' | 'text';

@Directive({
  selector: 'button[iconBtn]',
  host: { '[class]': 'classes()' },
})
export class IconButtonDirective {
  variant = input<IconButtonVariant, IconButtonVariant | ''>('close', {
    alias: 'iconBtn',
    transform: (value) => value || 'close',
  });
  size = input<IconButtonSize>('sm');
  classes = computed(() => `icon-btn icon-btn--${this.variant()} icon-btn--${this.size()}`);
}
