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
    sub: 'મટિરિયલ + મજૂરી',
    icon: '🛏️',
    desc: 'કાપડ/લેધર, સ્પંચ, ફેવિકોલ, પિન અને મજૂરીની વિગતવાર ગણતરી.',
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
    sub: 'બેડ · ટેકો · બંને સાથે',
    icon: '🛏️',
    desc: 'બેડ અને હેડબોર્ડ (ટેકા) માટે કાપડ/લેધર (મીટર), ૧"/૨" સ્પંચ શીટ, ફેવિકોલ અને સ્ટેપલર પિન.',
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
      { id: '10year', label: '10 વર્ષ', rate4: 260, rate6: 330 },
      { id: '15year', label: '15 વર્ષ', rate4: 320, rate6: 390 },
    ],
  },
  {
    id: 'kurlon',
    name: 'Kurlon',
    warranties: [
      { id: '10year', label: '10 વર્ષ', rate4: 240, rate6: 310 },
      { id: '15year', label: '15 વર્ષ', rate4: 290, rate6: 360 },
    ],
  },
];

export const REUPHOLSTERY_ITEMS = [
  { key: 'sponge4', label: '4" સ્પંચ', unit: 'ફૂટ' },
  { key: 'sponge2', label: '2" ની સીટ (3×6)', unit: 'નંગ' },
  { key: 'sponge1', label: '1" ની સીટ (3×6)', unit: 'નંગ' },
  { key: 'stanzo', label: '15mm સ્ટેન્ઝો (પેડિંગ)', unit: 'મીટર' },
  { key: 'fevicol', label: 'ફેવિકોલ', unit: 'લિટર' },
  { key: 'madarpate', label: 'માદરપાટ', unit: 'મીટર' },
  { key: 'kapad', label: 'કાપડ', unit: 'મીટર' },
  { key: 'recron', label: 'રેકરોન', unit: 'મીટર' },
  { key: 'stapler', label: 'સ્ટેપલર પિન બોક્સ', unit: 'નંગ' },
];

export const BED_MATERIAL_ITEMS = [
  { key: 'kapad', label: 'કાપડ / લેધર', unit: 'મીટર' },
  { key: 'foam2', label: '2" ફોમ શીટ', unit: 'શીટ' },
  { key: 'foam1', label: '1" ની સીટ (3×6)', unit: 'શીટ' },
  { key: 'fevicol', label: 'ફેવિકોલ', unit: 'લિટર' },
  { key: 'stapler', label: 'સ્ટેપલર પિન બોક્સ', unit: 'નંગ' },
];

export const BED_FOAM2_SHEET_SIZES = [
  { id: '3x6', label: '3 × 6 શીટ', rateKey: 'foam2_3x6_rate' },
  { id: '6x5', label: '6 × 5 શીટ', rateKey: 'foam2_6x5_rate' },
  { id: '6x6', label: '6 × 6 શીટ', rateKey: 'foam2_6x6_rate' },
];

export const BED_WORK_TYPE_LABELS = {
  bed: 'બેડ',
  bedback: 'બેડ-બેક',
  combine: 'બેડ + બેડ-બેક (કમ્બાઇન)',
};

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
  bed: {
    workType: 'bed',
    sizeSummary: '',
    materialType: 'kapad',
    foam2SheetSize: '3x6',
    kapad_rate: 450,
    kapad_qty: '',
    foam2_rate: 1200,
    foam2_qty: '',
    foam1_rate: 600,
    foam1_qty: '',
    fevicol_rate: 350,
    fevicol_qty: '',
    stapler_rate: 40,
    stapler_qty: '',
    labour: 0,
  },
};
