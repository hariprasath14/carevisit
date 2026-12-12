import type { DoorPalette } from './doors';
import { circle, fill, line, type Shape } from './shapes';

/** The front door in the large picture. It swings on its left edge. */
export const sceneDoor = { left: 125, top: 155, width: 140, height: 219 } as const;

const boards = Array.from({ length: 22 }, (_, i) => `M-200 ${-209 + i * 27}h800`).join('');

const plants: [Shape[], Shape[], Shape[]] = [
  [
    line(
      '#2f6b4c',
      5,
      'M66 330C62 290 44 272 30 262M68 330C68 286 64 258 58 236M70 330C76 292 92 274 106 266',
    ),
    fill(
      '#3c8460',
      'M30 262c-16 2-22 14-20 24 14 2 24-8 20-24zM58 236c-14-8-14-24-4-34 14 6 16 24 4 34zM106 266c2-16 14-22 24-18 0 14-10 22-24 18zM66 300c-18 0-26-10-26-20 14-2 26 6 26 20zM70 294c16 0 24-10 24-20-14-2-24 6-24 20z',
    ),
  ],
  [
    fill('#3c8460', circle(68, 286, 42)),
    fill('#2f6b4c', 'M68 244a42 42 0 0 1 0 84c22-14 22-70 0-84z'),
    fill('#fff', circle(50, 276, 5) + circle(74, 262, 5) + circle(62, 302, 5) + circle(90, 292, 5)),
  ],
  [
    line('#2f6b4c', 5, 'M56 330V232M80 330V262'),
    fill(
      '#3c8460',
      'M56 300c-18 0-24-10-24-20 14 0 24 6 24 20zM80 306c16 0 22-10 22-18-12 0-22 4-22 18z',
    ),
    fill('#e2533c', circle(56, 218, 20) + circle(80, 250, 16)),
    fill('#7c2417', circle(56, 218, 7) + circle(80, 250, 6)),
  ],
];

/**
 * The large picture of a client's front door, without the door itself or the house number.
 * Behind the door is a lit hall. No person is drawn, so nobody's looks are guessed.
 */
export function doorSceneShapes(palette: DoorPalette): Shape[] {
  const { wall, siding, shade, door, panel } = palette;
  return [
    fill(wall, 'M-200-220h800v680h-800z'),
    line(siding, 3, boards),
    fill(shade, 'M277 372V134a82 82 0 0 0-50-76L300 96V372z', 0.55),
    fill('#fff', 'M111 374V134a84 84 0 0 1 168 0v240z'),

    // Hall, a little narrower than the door so no light shows around a closed one
    fill('#ffd793', 'M127 374V150h136v224z'),
    fill('#c98c4e', 'M127 340h136v34H127z'),
    fill('#fff', 'M212 186h36v44h-36z'),
    fill(wall, 'M218 192h24v32h-24z'),
    line('#8a5a34', 5, 'M176 250h66'),
    fill(door, 'M190 252c-8 14-9 42-8 58h22c1-18 0-44-8-58z'),
    fill(panel, 'M224 252c-7 12-7 30-6 42h19c1-14 0-30-7-42z'),

    // Window above the door
    fill('#dff0f5', 'M125 150V134a70 70 0 0 1 140 0v16z'),
    line('#fff', 6, 'M195 150V66M195 150L146 88M195 150L244 88'),
    line('#fff', 10, 'M119 150h152'),

    // Steps
    fill('#d8d3cf', 'M-200 372h800v90h-800z'),
    fill('#f1edea', 'M92 366h206v20H92z'),
    fill('#bdb6b1', 'M92 386h206v12H92z'),
    fill('#8a6a4f', 'M145 362h100a3 3 0 0 1 3 3v6H142v-6a3 3 0 0 1 3-3z'),

    // Plant and lamp
    ...plants[palette.plant],
    fill('#b9573a', 'M38 326h60l-8 48H46z'),
    fill('#a0472d', 'M70 326h28l-8 48H70z'),
    fill('#c96a4b', 'M34 320h68v13H34z'),
    line('#191922', 5, 'M338 136v16'),
    fill('#191922', 'M323 152h30l6 32h-42z'),
    fill('#ffe2a0', 'M327 158h22l4 21h-30z'),
  ];
}

export const sceneDoorShapes = ({ door, panel }: DoorPalette): Shape[] => [
  fill(door, 'M125 155h140v219H125z'),
  fill(panel, 'M141 171h48v78h-48zM201 171h48v78h-48zM141 291h48v67h-48zM201 291h48v67h-48z'),
  fill('#e8c573', 'M170 263h50v12h-50z'),
  fill('#e8c573', circle(250, 271, 7)),
  fill('#fff3d0', circle(248, 269, 2.5)),
];
