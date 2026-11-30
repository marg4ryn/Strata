import { booleanAttribute, computed, Directive, input } from '@angular/core';

export type NavLinkTone = 'default' | 'muted';

@Directive({
  selector: 'a[navLink], button[navLink]',
  host: { '[class]': 'classes()' },
})
export class NavLinkDirective {
  tone = input<NavLinkTone, NavLinkTone | ''>('default', {
    alias: 'navLink',
    transform: (value) => value || 'default',
  });
  active = input(false, { transform: booleanAttribute });

  classes = computed(() => {
    const classes = ['nav-link'];
    if (this.tone() === 'muted') classes.push('nav-link--muted');
    if (this.active()) classes.push('nav-link--active');
    return classes.join(' ');
  });
}
