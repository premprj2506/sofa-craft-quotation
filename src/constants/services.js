export const SERVICES = [
  {
    id: 'sofa',
    label: 'નવા સોફા',
    sub: '₹1950+ / ફૂટ',
    icon: '🪑',
    desc: 'Kurlon / Sleepwell — સ્ટ્રક્ચર અથવા માલસામાન મુજબ બિલ બનાવો.',
  },
  {
    id: 'reupholstery',
    label: 'જૂના સોફા રિપેર',
    sub: 'મટિરિયલ + મજૂરી',
    icon: '♻️',
    desc: 'સ્પંચ, કાપડ અને મજૂરીની વિગતવાર રિપેર ગણતરી.',
  },
  {
    id: 'bed',
    label: 'બેડ / હેડબોર્ડ',
    sub: 'કસ્ટમ માપ',
    icon: '🛏️',
    desc: 'બેડ અને બેડ-બેકના માપ પ્રમાણે બિલ અને કિંમત.',
  },
  {
    id: 'cover',
    label: 'સોફા કવર',
    sub: 'સાદું / સ્પંચ',
    icon: '🪢',
    desc: 'સાદા અથવા સ્પંચ પેડિંગવાળા સોફા કવરની ગણતરી.',
  },
  {
    id: 'mattress',
    label: 'કસ્ટમ ગાદલા',
    sub: '4" / 6" વોરંટી',
    icon: '🛌',
    desc: '10 અને 15 વર્ષ વોરંટી સાથે કસ્ટમ ગાદલાની કિંમત.',
    isMattress: true,
  },
  {
    id: 'curtains',
    label: 'પડદા એસ્ટિમેટ',
    sub: 'બારી માપ',
    icon: '🪟',
    desc: 'પડદાનું માપ નાખી કાપડ, પાઇપ અને મજૂરીનો કુલ ખર્ચ ગણો.',
    isCurtains: true,
  },
  {
    id: 'material',
    label: 'સોફા મટિરિયલ કેલ્ક્યુલેટર',
    sub: 'કાપડ · સ્પંચ · શીટ',
    icon: '📐',
    desc: 'સોફાના માપ પરથી કાપડ (મીટર), ફોમ અને કારીગર શીટની ઝડપી ગણતરી.',
    isMaterial: true,
  },
  {
    id: 'bedMaterial',
    label: 'બેડ અને હેડબોર્ડ મટિરિયલ કેલ્ક્યુલેટર',
    sub: 'બેડ · બેડ-બેક · કમ્બાઇન',
    icon: '🛏️',
    desc: 'બેડ, બેડ-બેક અને કમ્બાઇન માટે કાપડ/લેધર (મીટર), ૧"/૨" સ્પંચ શીટ, ફેવિકોલ અને સ્ટેપલર પિન.',
    isBedMaterial: true,
  },
];

export const MATTRESS_RATES = {
  '4inch': { '10year': 240, '15year': 290 },
  '6inch': { '10year': 310, '15year': 360 },
};

export const DEFAULT_SOFA_COMPANIES = [
  {
    id: 'kurlon',
    name: 'Kurlon',
    structureRate: 1950,
    upholsteryRate: 1250,
  },
  {
    id: 'sleepwell',
    name: 'Sleepwell',
    structureRate: 2150,
    upholsteryRate: 1450,
  },
];

export const DEFAULT_MATTRESS_COMPANIES = [
  {
    id: 'sleepwell',
    name: 'Sleepwell',
    warranties: [
      { id: '10year', label: '10 વર્ષ (10-Year)', rate4: 260, rate6: 330 },
      { id: '15year', label: '15 વર્ષ (15-Year)', rate4: 320, rate6: 390 },
    ],
  },
  {
    id: 'kurlon',
    name: 'Kurlon',
    warranties: [
      { id: '10year', label: '10 વર્ષ (10-Year)', rate4: 240, rate6: 310 },
      { id: '15year', label: '15 વર્ષ (15-Year)', rate4: 290, rate6: 360 },
    ],
  },
];

export const REUPHOLSTERY_ITEMS = [
  { key: 'sponge4', label: '4 inch સ્પંચ', unit: 'feet(ફૂટ)' },
  { key: 'sponge2', label: '2 inch ની સીટ', unit: 'qty(નંગ)' },
  { key: 'sponge1', label: '1 inch ની સીટ', unit: 'qty(નંગ)' },
  { key: 'stanzo', label: '15mm Stanzo(પેડિંગ)', unit: 'meter(મીટર)' },
  { key: 'fevicol', label: 'Fevicol(ફેવિકોલ)', unit: 'liter(લિટર)' },
  { key: 'madarpate', label: 'Madarpate(માદરપાટ)', unit: 'meter(મીટર)' },
  { key: 'kapad', label: 'Kapad(કાપડ)', unit: 'meter(મીટર)' },
  { key: 'recron', label: 'Recron(રેકરોન)', unit: 'meter(મીટર)' },
  { key: 'stapler', label: 'Stapler Pin Box(સ્ટેપલર પિન)', unit: 'qty(નંગ)' },
];

export const DEFAULTS = {
  structure: { rate: 1950, feet: '' },
  upholstery: { rate: 1250, feet: '' },
  reupholstery: {
    sponge4_rate: 210,
    sponge4_qty: '',
    sponge2_rate: 1200,
    sponge2_qty: '',
    sponge1_rate: 600,
    sponge1_qty: '',
    stanzo_rate: 260,
    stanzo_qty: '',
    fevicol_rate: 350,
    fevicol_qty: '',
    madarpate_rate: 130,
    madarpate_qty: '',
    kapad_rate: 450,
    kapad_qty: '',
    recron_rate: 120,
    recron_qty: '',
    stapler_rate: 40,
    stapler_qty: '',
    labour: 0,
  },
  cover_simple: { kapad_rate: 450, kapad_meter: '', labour: 1000 },
  cover_sponge: {
    kapad_rate: 450,
    kapad_meter: '',
    stanzo_rate: 260,
    stanzo_meter: '',
    fevicol_rate: 350,
    fevicol_qty: '',
    labour: 1000,
  },
};
