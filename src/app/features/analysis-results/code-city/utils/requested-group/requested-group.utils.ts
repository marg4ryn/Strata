import { effect, inject, signal, untracked } from '@angular/core';
import type { WritableSignal } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';

/**
 * The selected group of a page, which a link from elsewhere, such as the summary or the
 * repository explorer, can set with a query parameter. Must be called in an injection context.
 *
 * The parameter is removed from the address once it is read, and the group stays selected.
 * Otherwise a link to the group already in the address would not change it, so it would do
 * nothing after the group was let go on the page.
 *
 * @param param The value of the query parameter, bound to an input of the page.
 * @param name The name of the query parameter.
 */
export function requestedGroup(
  param: () => string | undefined,
  name: string,
): WritableSignal<string | null> {
  const router = inject(Router);
  const route = inject(ActivatedRoute);

  const selected = signal<string | null>(null);

  effect(() => {
    const requested = param();
    if (requested === undefined) return;
    untracked(() => {
      selected.set(requested);
      void router.navigate([], {
        relativeTo: route,
        queryParams: { [name]: null },
        queryParamsHandling: 'merge',
        replaceUrl: true,
      });
    });
  });

  return selected;
}
