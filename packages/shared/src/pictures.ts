/** Calm colours behind a person's initials. Decoration only. */
const tints = [
  { back: '#dde7f3', ink: '#2f4a6b' },
  { back: '#f4e5d6', ink: '#6b4a2b' },
  { back: '#dbeae4', ink: '#2b5a4c' },
  { back: '#e8e1f4', ink: '#4d3d73' },
] as const;

/** Picks a person's colours from their ID, so they never change between screens. */
export function tintFor(id: string): { back: string; ink: string } {
  let sum = 0;
  for (const char of id) sum += char.charCodeAt(0);
  return tints[sum % tints.length] ?? tints[0];
}

/** "RJ" for "Robert Johnson". */
export const initialsOf = (name: string): string =>
  name
    .split(' ')
    .map((word) => word.charAt(0))
    .slice(0, 2)
    .join('');
