/**
 * The house on both sign-in pages. The dashboard and the phone app draw the same shapes,
 * in order, so the picture only has to change here.
 */
export interface HouseShape {
  d: string;
  /** A colour, or the name of one of `houseGradients`. */
  fill?: string;
  stroke?: string;
  strokeWidth?: number;
  opacity?: number;
}

/** Each gradient runs from the top left corner of a shape to (x2, y2). */
export const houseGradients = {
  sky: { from: '#bcdcee', to: '#fff0dc', x2: 0, y2: 1 },
  glass: { from: '#e9f6fa', to: '#b5d5e2', x2: 1, y2: 1 },
  hall: { from: '#ffe6b0', to: '#ffc979', x2: 0, y2: 1 },
} as const;

export const isHouseGradient = (fill: string): fill is keyof typeof houseGradients =>
  fill in houseGradients;

const fill = (color: string, d: string, opacity = 1): HouseShape => ({ d, fill: color, opacity });
const line = (color: string, strokeWidth: number, d: string): HouseShape => ({
  d,
  stroke: color,
  strokeWidth,
});
const circle = (x: number, y: number, r: number) =>
  `M${x - r} ${y}a${r} ${r} 0 1 0 ${r * 2} 0a${r} ${r} 0 1 0 ${r * -2} 0z`;

const bush = (x: number, y: number, r: number): HouseShape[] => [
  fill('#5f9a74', circle(x, y, r)),
  fill(
    '#47805c',
    `M${x + r * 0.2} ${y - r * 0.98}a${r} ${r} 0 0 1 0 ${r * 1.96}c${r * 0.55} ${r * -0.5} ${r * 0.55} ${r * -1.46} 0 ${r * -1.96}z`,
  ),
];

const lamp = (x: number): HouseShape[] => [
  line('#2c2c37', 5, `M${x} 548v12`),
  fill('#2c2c37', `M${x - 13} 560h26l6 34h-38z`),
  fill('#ffe2a0', `M${x - 9} 566h18l4 22h-26z`),
];

const upperWindow = (x: number): HouseShape[] => {
  const [y, w, h] = [238, 86, 96];
  return [
    fill('#fff', `M${x - 9} ${y - 9}h${w + 18}v${h + 18}h-${w + 18}z`),
    fill('glass', `M${x} ${y}h${w}v${h}h-${w}z`),
    fill('#fff6ea', `M${x} ${y}h26c0 43-7 67-26 ${h}z`),
    fill('#fbe9d6', `M${x + w} ${y}h-26c0 43 7 67 26 ${h}z`),
    line('#fff', 6, `M${x + w / 2} ${y}v${h}M${x} ${y + h / 2}h${w}`),
    fill('#fff', `M${x - 16} ${y + h + 9}h${w + 32}v12h-${w + 32}z`),
    fill('#c97f63', `M${x - 16} ${y + h + 21}h${w + 32}v6h-${w + 32}z`, 0.55),
  ];
};

/** The lines between the boards, kept inside the sloping top of the wall. */
const boards = Array.from({ length: 28 }, (_, i) => {
  const y = 72 + i * 25;
  const half = Math.min(308, Math.round(((y - 46) * 308) / 168));
  return `M${400 - half} ${y}h${half * 2}`;
}).join('');

/** Everything except the front door itself. Behind the door is a lit hall with two coats. */
export const houseShapes: HouseShape[] = [
  fill('sky', 'M-600-500h2000v1300h-2000z'),
  fill('#fff6df', circle(96, 150, 46)),
  fill(
    '#b9d4c3',
    'M-600 560c180-80 300-70 420-30s180 10 260-20 380-40 620 0 360 10 700-40v400H-600z',
  ),
  fill(
    '#93bba2',
    circle(20, 470, 86) + circle(-70, 530, 90) + circle(800, 430, 110) + circle(890, 510, 100),
  ),
  fill('#8a6a54', 'M10 540h16v250H10zM796 520h18v270h-18z'),
  fill('#a9cb98', 'M-600 742h2000v500H-600z'),
  fill('#96bb86', 'M-600 742h2000v16H-600z'),

  // Wall and roof
  fill('#f3b49b', 'M92 776V214L400 46l308 168v562z'),
  line('#eaa488', 3, boards),
  fill('#c97f63', 'M92 250L400 82l308 168v-36L400 46 92 214z', 0.5),
  fill('#c97f63', 'M640 177l68 37v562h-68z', 0.16),
  line('#7b4038', 32, 'M42 240L400 44l358 196'),
  line('#9a574b', 8, 'M42 224L400 28l358 196'),
  fill('#fff', circle(400, 168, 43)),
  fill('glass', circle(400, 168, 33)),
  line('#fff', 6, 'M400 135v66M367 168h66'),
  ...upperWindow(165),
  ...upperWindow(549),
  fill('#8f4a39', 'M156 340h104v22H156z'),
  fill('#e2533c', circle(172, 334, 10) + circle(208, 331, 11) + circle(244, 334, 10)),
  fill('#5f9a74', circle(190, 337, 9) + circle(226, 337, 9)),

  // Porch roof
  fill('#c97f63', 'M196 412h408v46H196z', 0.45),
  fill('#7b4038', 'M166 404l44-52h380l44 52z'),
  fill('#9a574b', 'M166 404l44-52h60l-34 52z'),
  fill('#fff', 'M176 400h448v20H176z'),
  fill('#d9cfc9', 'M176 416h448v6H176z'),

  // Door frame and hall
  fill('#fff', 'M300 768V526a100 100 0 0 1 200 0v242z'),
  fill('#c97f63', 'M500 768V526a100 100 0 0 0-29-70l20-4a104 104 0 0 1 25 72v244z', 0.5),
  fill('hall', 'M318 768V528h164v240z'),
  fill('#c98c4e', 'M318 726h164v42H318z'),
  fill('#fff', 'M420 566h42v54h-42z'),
  fill('#b9d2e8', 'M427 573h28v40h-28z'),
  line('#8a5a34', 6, 'M372 640h70'),
  fill('#373b86', 'M390 643c-11 18-12 52-10 72h26c2-20 1-54-9-72z'),
  fill('#b83362', 'M428 643c-9 15-9 36-8 52h22c2-16 0-38-9-52z'),
  fill('glass', 'M318 524a82 82 0 0 1 164 0z'),
  line('#fff', 7, 'M400 524v-82M400 524l-58-58M400 524l58-58'),
  line('#fff', 12, 'M310 526h180'),

  // Lamps and house number
  ...lamp(264),
  ...lamp(536),
  fill('#fff', 'M522 612h36a7 7 0 0 1 7 7v18a7 7 0 0 1-7 7h-36a7 7 0 0 1-7-7v-18a7 7 0 0 1 7-7z'),
  line(
    '#191922',
    2.6,
    'M522 624.5a4.2 4.2 0 0 1 8.4 0.3c0 3.4-8.4 6.8-8.4 11.2h9M536 623.5l4-3.5v16M554 636v-16l-7.5 11h10.5',
  ),

  // Posts, steps and path
  fill('#fff', 'M200 420h20v356h-20zM580 420h20v356h-20z'),
  fill('#d9cfc9', 'M214 420h6v356h-6zM594 420h6v356h-6z'),
  fill('#f7f2ee', 'M178 766h444v18H178z'),
  fill('#cfc4bd', 'M178 784h444v12H178z'),
  fill('#f1ebe6', 'M282 784h236v18H282z'),
  fill('#c4b9b1', 'M282 802h236v10H282z'),
  fill('#f1ebe6', 'M262 812h276v16H262z'),
  fill('#bdb1a9', 'M262 828h276v9H262z'),
  fill('#eadfd6', 'M262 837h276c20 40 90 90 190 150H72c100-60 170-110 190-150z'),

  // Plants, care bag and mailbox
  ...bush(262, 698, 32),
  fill('#b9573a', 'M240 724h46l-7 44h-32z'),
  fill('#d0714f', 'M236 720h54v11h-54z'),
  line('#3d3dc4', 5, 'M508 722a20 20 0 0 1 40 0'),
  fill('#5b5bff', 'M498 722h60l5 46h-70z'),
  fill('#4343d9', 'M544 722h14l5 46h-13z'),
  fill('#fff', 'M519 738h14v7h-14zM522.5 734.5h7v14h-7z'),
  ...bush(120, 762, 50),
  ...bush(62, 778, 40),
  ...bush(688, 758, 54),
  ...bush(752, 778, 42),
  fill('#6b4d3b', 'M172 846h10v86h-10z'),
  fill('#e2533c', 'M146 806a24 24 0 0 1 24-24h34a24 24 0 0 1 24 24v42h-82z'),
  fill('#f0705a', 'M146 806a24 24 0 0 1 48 0v42h-48z'),
  fill('#7b4038', 'M206 826v-40h15v12h-10v28z'),
];

/** The front door. It swings on its left edge, at `houseDoor.left`. */
export const houseDoorShapes: HouseShape[] = [
  fill('#1d5a55', 'M318 532h164v236H318z'),
  fill('#143f3b', 'M474 532h8v236h-8z'),
  fill('#2b736c', 'M335 548h56v84h-56zM407 548h56v84h-56zM335 676h56v74h-56zM407 676h56v74h-56z'),
  fill('#143f3b', 'M335 548h56v5h-56zM407 548h56v5h-56zM335 676h56v5h-56zM407 676h56v5h-56z', 0.6),
  fill('#e8c573', 'M371 647h58v13h-58z'),
  fill('#e8c573', circle(466, 654, 8)),
];

export const houseDoor = { left: 318, top: 532, width: 164, height: 236 } as const;
