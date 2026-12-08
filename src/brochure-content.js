export const brochureURL = 'https://moolmangroup.co.za/wp-content/uploads/2026/08/7385-MALL-AT-NEWMARKET-BROCHURE-2026-V5.pdf';
export const brochureMedia = name => '/public/media/brochure/' + name + '.webp';

export const courts = [
  { id: '1', name: 'Nedbank Court', gate: 'Gate 1', daily: 1760, point: [41, 57.6], landmark: 'Near Nedbank and the southern concourse' },
  { id: '2', name: 'Dis-Chem Court', gate: 'Gate 3', daily: 1760, point: [50.4, 40.8], landmark: 'On the concourse by Dis-Chem' },
  { id: '3', name: 'Incredible Court', daily: 1600, point: [46.5, 48], landmark: 'On the central concourse' },
  { id: '4', name: 'Woolworths Court', daily: 1600, point: [48.8, 65.2], landmark: 'Near Woolworths and the fashion stores' },
];

export const weeklyCourtRate = 5500;
export const anchorIds = ['checkers-hyper', 'food-lovers-market', 'virgin-active', 'builders-warehouse', 'dis-chem'];
export const approachLabels = ['Voortrekker Road', 'Heidelberg Road', 'Ascot Road', 'Ring Road East', 'Ring Road West'];
export const mainEntrances = [[82.4,46.1], [20.8,47.3], [32.9,30.6], [92.4,49.7], [65.0,8.5]];
export const precinctFeatures = [
  ['Makro', [6.5,62], 'Standalone store and parking'],
  ['Tiger Wheel & Tyre', [20.7,63.3], 'Precinct landmark on the brochure plan'],
  ['Pegasus', [28,58.2], 'Reference parcel'],
  ['Town Square', [56.8,88.7], 'Reference parcel'],
  ['Nupay', [94.6,70.8], 'Precinct landmark'],
  ['Netcare Alberton Hospital', [68.7,12], 'Precinct landmark'],
  ['Bay Wash', [36.9,44], 'Car wash'],
  ['WeBuyCars pod', [63.8,49.4], 'Parking area destination'],
];
export const driveThruArea = [
  ['burger-king', 'Burger King'], ['kfc', 'KFC'], ['nandos', 'Nando’s'], ['steers', 'Steers'],
  ['fishaways', 'Fishaways'], ['debonairs-pizza', 'Debonairs Pizza'],
];
export const distanceGroups = {
  'Roads and regional destinations': [['N12', '3.2 km'], ['N3', '5.5 km'], ['Alberton CBD', '5.7 km'],
    ['Germiston CBD', '9.4 km'], ['Johannesburg CBD', '12.6 km'], ['Vosloorus', '13.8 km'], ['Katlehong', '16.7 km']],
  'Nearby retail': [['Alberton Mall', '700 m'], ['Lemon Tree Shopping Centre', '800 m'], ['Alberton City Shopping Centre', '1.2 km'],
    ['Randhart Shopping Centre', '2 km'], ['Jacqueline Mall', '2.7 km'], ['Lifestyle Centre Alberton', '2.8 km'],
    ['New Redruth Village', '2.9 km'], ['Meyersdal Mall', '5.1 km']],
  'Primary schools': ['Alberton Primary School', 'Alberview Primary School', 'Kenton Primary', 'Laerskool Generaal Alberts',
    'Laerskool President Steyn', 'Laerskool Randhart', 'Brackenhurst Primary School', 'Glenview Primary School'],
  'High schools': ['Cosmo Private', 'Glenbrack High School', 'Alberton High School', 'Hoërskool Dinamika',
    'Marais Viljoen High School', 'Parklands High School', 'Royal Schools Alberton', 'Sparrows Private School', 'Hoërskool Alberton'],
  'Area landmarks': ['Netcare Alberton Hospital', 'SAPS', 'The Glen Shopping Centre', 'Alberton Fire Station',
    'Alberton Licensing Department', 'Mall of the South', 'Rand Airport'],
  'Suburbs on the regional map': ['New Redruth', 'Wadeville', 'Alrode', 'Alberton', 'Meyersdal', 'Germiston',
    'Boksburg', 'Vosloorus', 'Brackendowns', 'Naturena', 'Rosettenville'],
};
export const exhibitionRules = [
  'Exhibitions can run on any day. The brochure advises a minimum of four days.',
  'A completed contract is required for confirmation. Full payment is due before setup.',
  'Set up and dismantle outside centre trading hours.',
  'Keep the stand staffed during trading hours.',
  'Keep displays within the allocated area and at or below 1.5 metres.',
  'Parking-lot solicitation and leaflet distribution are prohibited.',
  'Keep the stand tidy, presentable and well stocked.',
  'Music and loud noise are prohibited.',
];
