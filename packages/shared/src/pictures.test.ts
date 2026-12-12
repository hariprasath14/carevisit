import { expect, it } from 'vitest';
import { initialsOf, tintFor } from './pictures';

it('always picks the same colours for the same person', () => {
  expect(tintFor('client-42')).toEqual(tintFor('client-42'));
});

it('writes at most two initials', () => {
  expect(initialsOf('Robert Johnson')).toBe('RJ');
  expect(initialsOf('Ana Maria Lopez')).toBe('AM');
  expect(initialsOf('Cher')).toBe('C');
});
