import { InjectionToken } from '@angular/core';

/**
 * Which look each component under study shows. Change a value here and rebuild to show another
 * variant; every place that uses the component follows. Variant 'a' is the look before the study.
 */
export const UI_VARIANTS = {
  metricScale: 'a',
  developerList: 'a',
} as const satisfies Record<string, UiVariant>;

export type UiVariant = 'a' | 'b' | 'c';

export type UiVariants = { readonly [Name in keyof typeof UI_VARIANTS]: UiVariant };

/** The variants of UI_VARIANTS, for components that inject them; tests can provide others. */
export const UI_VARIANTS_TOKEN = new InjectionToken<UiVariants>('UI_VARIANTS', {
  providedIn: 'root',
  factory: () => UI_VARIANTS,
});
