import { toHex } from './color.utils';

describe('toHex', () => {
  it('writes a scene color as a CSS color, with leading zeros', () => {
    expect(toHex(0xbf1b1b)).toBe('#bf1b1b');
    expect(toHex(0x00a8ff)).toBe('#00a8ff');
    expect(toHex(0)).toBe('#000000');
  });
});
