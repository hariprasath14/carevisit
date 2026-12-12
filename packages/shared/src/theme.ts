/** The approved CareVisit colours. The phone app and dashboard both use these. */
export const colors = {
  /** Main buttons, selected items, the recorder and the location dot only. */
  brand: '#5b5bff',
  ink: '#191922',
  soft: '#666674',
  hair: '#ebebf0',
  /** The edge of a text box. */
  line: '#cfcfd8',
  fill: '#f5f5f7',
  white: '#ffffff',
  alert: '#a8321a',
  alertFill: '#ffe3da',
  review: '#7d4b00',
  reviewFill: '#fff0d6',
} as const;

export type ColorName = keyof typeof colors;
