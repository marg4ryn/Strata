/** A color of the city's scene (0xRRGGBB) as a CSS color. */
export function toHex(color: number): string {
  return `#${color.toString(16).padStart(6, '0')}`;
}
