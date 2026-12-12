/** The approved CareVisit colours. The phone app and dashboard both use these. */
export const colors = {
  /** Main buttons, selected items, the recorder, the location dot and the tick of a saved check. */
  brand: '#5b5bff',
  /** Behind the tick of a saved check-in or check-out. */
  brandFill: '#e9e9ff',
  ink: '#191922',
  soft: '#666674',
  hair: '#ebebf0',
  /** The edge of a text box. */
  line: '#cfcfd8',
  fill: '#f5f5f7',
  white: '#ffffff',
  alert: '#a8321a',
  alertFill: '#ffe3da',
  /** Behind the words of a note that are a worry. */
  worry: '#ffd98a',
  review: '#7d4b00',
  reviewFill: '#fff0d6',
} as const;

export type ColorName = keyof typeof colors;
