import { expect, it } from 'vitest';
import { hashPassword, verifyPassword } from './password';

it('accepts the right password and rejects a wrong one', async () => {
  const saved = await hashPassword('a made-up password');
  expect(saved).not.toContain('made-up');
  expect(await verifyPassword('a made-up password', saved)).toBe(true);
  expect(await verifyPassword('something else', saved)).toBe(false);
});

it('saves the same password differently each time', async () => {
  expect(await hashPassword('same')).not.toBe(await hashPassword('same'));
});

it('rejects a damaged saved value', async () => {
  expect(await verifyPassword('anything', 'broken')).toBe(false);
});
