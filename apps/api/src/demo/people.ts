import type { CareTask, ServiceType, SpokenLanguage } from '@carevisit/shared';

// Everyone here is made up. The names match the approved mockups.

export const demoAgencyName = 'Sunrise Home Care';
export const coordinators = ['Nina Brooks', 'Karen Wells'];
/** The account that opens from "Open the demo agency". */
export const demoOfficeEmail = 'nina.brooks@example.com';

/** The photos are in `apps/api/photos`. They only decorate the demo and do not show these people. */
export const caregivers: { name: string; language: SpokenLanguage; photo?: string }[] = [
  { name: 'Priya Raman', language: 'ta-IN', photo: '/caregivers/priya-raman.jpg' },
  { name: 'Anita Sharma', language: 'hi-IN' },
  { name: 'Maria Lopez', language: 'es-US' },
  { name: 'Grace Santos', language: 'tl-PH' },
  { name: 'David Kim', language: 'en-US', photo: '/caregivers/david-kim.jpg' },
  { name: 'Leela Nair', language: 'ta-IN' },
  { name: 'Elena Torres', language: 'es-US' },
  { name: 'Sunita Rao', language: 'hi-IN' },
];

export const careTasks: CareTask[] = [
  { key: 'bath', label: 'Help with bath' },
  { key: 'meal', label: 'Make breakfast' },
  { key: 'walk', label: 'Short walk' },
  { key: 'medicine', label: 'Remind about medicine' },
];

interface DemoClient {
  name: string;
  address: string;
  service: ServiceType;
  /** Metres north and east of the demo point. */
  north: number;
  east: number;
  goodToKnow?: string;
  photo?: string;
}

// The first three are close together, so a real check-in can be tried on foot.
// Helen is exactly at the demo point, because her visit is the first one still to come.
export const clients: DemoClient[] = [
  {
    name: 'Robert Johnson',
    address: '214 Maple Street',
    service: 'personal_care',
    north: 160,
    east: -210,
    photo: '/clients/robert-johnson.jpg',
    goodToKnow: 'Knock loudly, Robert is hard of hearing. Keep Biscuit the cat inside.',
  },
  {
    name: 'Helen Carter',
    address: '58 Oak Avenue',
    photo: '/clients/helen-carter.jpg',
    service: 'personal_care',
    north: 0,
    east: 0,
  },
  {
    name: 'Samuel Lee',
    address: '9 Birch Lane',
    service: 'companion_care',
    north: -240,
    east: 190,
  },
  { name: 'Rosa Diaz', address: '131 Cedar Road', service: 'meal_help', north: 1200, east: -200 },
  {
    name: 'George Miller',
    photo: '/clients/george-miller.jpg',
    address: '77 Elm Court',
    service: 'personal_care',
    north: 360,
    east: 900,
  },
  {
    name: 'Ruth Cohen',
    address: '302 Park Place',
    service: 'personal_care',
    north: 1380,
    east: 1600,
  },
  {
    name: 'Walter Hughes',
    address: '18 Mill Road',
    photo: '/clients/walter-hughes.jpg',
    service: 'companion_care',
    north: 480,
    east: 2500,
  },
  {
    name: 'Dorothy Evans',
    address: '45 Hill Street',
    service: 'meal_help',
    north: -2040,
    east: 300,
  },
  {
    name: 'Frank Rossi',
    address: '160 Lake Drive',
    service: 'personal_care',
    north: -1200,
    east: 1400,
  },
  {
    name: 'Arthur Bell',
    address: '23 Station Road',
    service: 'personal_care',
    north: -960,
    east: 2700,
  },
  {
    name: 'Joan Fisher',
    address: '88 Garden Way',
    service: 'companion_care',
    north: 1200,
    east: 3000,
  },
  { name: 'Ida Novak', address: '12 River Walk', service: 'meal_help', north: -2280, east: -1700 },
  {
    name: 'Louis Grant',
    address: '5 Church Lane',
    service: 'personal_care',
    north: 480,
    east: -3500,
  },
  {
    name: 'Clara Boyd',
    address: '219 North Street',
    service: 'personal_care',
    north: 1920,
    east: -1200,
  },
  {
    name: 'Edward Price',
    address: '34 Orchard Road',
    service: 'companion_care',
    north: 1920,
    east: -3000,
  },
  {
    name: 'Nancy Ortiz',
    address: '67 Spring Street',
    service: 'meal_help',
    north: -2400,
    east: 2200,
  },
  {
    name: 'Peter Lang',
    address: '140 West Avenue',
    service: 'personal_care',
    north: 1980,
    east: 700,
  },
  {
    name: 'Sylvia Stone',
    address: '26 Meadow Close',
    service: 'personal_care',
    north: 2040,
    east: 2600,
  },
  {
    name: 'Harold Dunn',
    address: '91 Bridge Street',
    service: 'companion_care',
    north: -700,
    east: -500,
  },
  { name: 'Mabel Reed', address: '7 Rose Terrace', service: 'meal_help', north: -360, east: -2500 },
];
