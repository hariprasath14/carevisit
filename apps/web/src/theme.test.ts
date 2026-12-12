import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { colors } from '@carevisit/shared';

it('uses the shared colours', () => {
  const css = readFileSync(new URL('./index.css', import.meta.url), 'utf8');
  for (const [name, value] of Object.entries(colors)) {
    const variable = `--color-${name.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`)}`;
    expect(css).toContain(`${variable}: ${value};`);
  }
});
