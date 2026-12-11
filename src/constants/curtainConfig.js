import { evalLabour } from '../utils/formatters';

export const CURTAIN_LABOUR_FIELD_KEYS = new Set([
  'beltRate',
  'sewingRate',
  'fittingCost',
]);

function roundCurtainMoney(val) {
  return Math.round(val * 100) / 100;
}

function calcCurtainWindow(v, meta) {
  const width = Math.max(0, Number(v.width) || 0);
  const height = Math.max(0, Number(v.height) || 0);
  const fullness = Math.max(0, Number(v.fullness) || meta.defaultFullness);
  const Wft = width / 12;

  const rodCost = roundCurtainMoney(Wft * Math.max(0, Number(v[meta.rodRateKey]) || 0));
  const hardwareCost = roundCurtainMoney(
    Math.max(0, Number(v[meta.hwRateKey]) || 0) * Math.max(0, Number(v[meta.hwQtyKey]) || 0)
  );
  const beltFeet = Wft * fullness;
  const beltCost = roundCurtainMoney(beltFeet * evalLabour(v.beltRate));
  const rawPano = Number(v.panoWidth);
  const pano = rawPano > 0 ? rawPano : 54;
  const panels = width > 0 ? Math.ceil((width * fullness) / pano) : 0;
  const meter = pano > 0 ? (panels * height) / 39.37 : 0;
  const fabricCost = roundCurtainMoney(meter * Math.max(0, Number(v.fabricRate) || 0));
  const sewingFeet = Wft * 1.5;
  const sewingCost = roundCurtainMoney(sewingFeet * evalLabour(v.sewingRate));
  const fittingCost = roundCurtainMoney(evalLabour(v.fittingCost));

  return [
    { label: meta.rodLabel, value: rodCost },
    { label: meta.hwLabel, value: hardwareCost },
    { label: meta.beltLabel, value: beltCost },
    {
      label: `કાપડ ખર્ચ (${meter.toFixed(2)} મીટર, ${panels} પાટ)`,
      value: fabricCost,
      meter,
      panels,
    },
    { label: meta.sewingLabel, value: sewingCost },
    { label: meta.fittingLabel, value: fittingCost },
  ];
}

export const CURTAIN_CONFIG = {
  eyelet: {
    id: 'eyelet',
    name: 'આઇલેટ પડદા',
    englishName: 'Eyelet Curtains',
    fullness: 2,
    fields: [
      { key: 'pipeRate', label: 'પાઇપ નો દર (₹/ફૂટ)', def: 30 },
      { key: 'socketRate', label: 'શોકેટ જોડી નો ભાવ (₹)', def: 150 },
      { key: 'socketQty', label: 'શોકેટ જોડી સંખ્યા', def: 1 },
      { key: 'beltRate', label: 'બેલ્ટ (₹/ફૂટ)', def: 40 },
      { key: 'panoWidth', label: 'કાપડ નો પનો (ઇંચ)', def: 54 },
      { key: 'fabricRate', label: 'કાપડનો દર (₹/મીટર)', def: 240 },
      { key: 'sewingRate', label: 'સિલાઈ કરવાની મજૂરી (₹/ફૂટ)', def: 60 },
      { key: 'fittingCost', label: 'પડદા લાગવાની મજૂરી (₹)', def: 200 },
    ],
    calc: (v) =>
      calcCurtainWindow(v, {
        defaultFullness: 2,
        rodRateKey: 'pipeRate',
        hwRateKey: 'socketRate',
        hwQtyKey: 'socketQty',
        rodLabel: 'પાઇપ ખર્ચ',
        hwLabel: 'શોકેટ ખર્ચ',
        beltLabel: 'બેલ્ટ મજૂરી',
        sewingLabel: 'સિલાઈ મજૂરી',
        fittingLabel: 'પડદા લાગવાની મજૂરી',
      }),
  },
  arabian: {
    id: 'arabian',
    name: 'અરેબિયન પડદા',
    englishName: 'Arabian Curtains',
    fullness: 2,
    fields: [
      { key: 'channelRate', label: 'ચેનલ નો દર (₹/ફૂટ)', def: 200 },
      { key: 'clampRate', label: 'કલેમ્પ નો ભાવ (₹)', def: 50 },
      { key: 'clampQty', label: 'કલેમ્પ સંખ્યા', def: 1 },
      { key: 'beltRate', label: 'બેલ્ટ (₹/ફૂટ)', def: 65 },
      { key: 'panoWidth', label: 'કાપડ નો પનો (ઇંચ)', def: 54 },
      { key: 'fabricRate', label: 'કાપડનો દર (₹/મીટર)', def: 240 },
      { key: 'sewingRate', label: 'સિલાઈ કરવાની મજૂરી (₹/ફૂટ)', def: 60 },
      { key: 'fittingCost', label: 'પડદા લાગવાની મજૂરી (₹)', def: 200 },
    ],
    calc: (v) =>
      calcCurtainWindow(v, {
        defaultFullness: 2,
        rodRateKey: 'channelRate',
        hwRateKey: 'clampRate',
        hwQtyKey: 'clampQty',
        rodLabel: 'ચેનલ ખર્ચ',
        hwLabel: 'કલેમ્પ ખર્ચ',
        beltLabel: 'બેલ્ટ મજૂરી',
        sewingLabel: 'સિલાઈ મજૂરી',
        fittingLabel: 'પડદા લાગવાની મજૂરી',
      }),
  },
  flatPleat: {
    id: 'flatPleat',
    name: 'ચપટીવાળા અરેબિયન પડદા',
    englishName: 'Flat Pleat Arabian Curtains',
    fullness: 2.25,
    fields: [
      { key: 'channelRate', label: 'હેવી ડ્યુટી ચેનલ નો દર (₹/ફૂટ)', def: 220 },
      { key: 'runnerRate', label: 'રનર/કલેમ્પ નો ભાવ (₹)', def: 55 },
      { key: 'runnerQty', label: 'રનર/કલેમ્પ સંખ્યા', def: 1 },
      { key: 'beltRate', label: 'સ્પેશિયલ ફ્લેટ પ્લીટ બેલ્ટ મજૂરી (₹/ફૂટ)', def: 75 },
      { key: 'panoWidth', label: 'કાપડ નો પનો (ઇંચ)', def: 54 },
      { key: 'fabricRate', label: 'કાપડનો દર (₹/મીટર)', def: 240 },
      { key: 'sewingRate', label: 'પ્રીમિયમ સિલાઈ મજૂરી (₹/ફૂટ)', def: 25 },
      { key: 'fittingCost', label: 'ઇન્સ્ટોલેશન મજૂરી (₹)', def: 250 },
    ],
    calc: (v) =>
      calcCurtainWindow(v, {
        defaultFullness: 2.25,
        rodRateKey: 'channelRate',
        hwRateKey: 'runnerRate',
        hwQtyKey: 'runnerQty',
        rodLabel: 'હેવી ડ્યુટી ચેનલ ખર્ચ',
        hwLabel: 'રનર/કલેમ્પ ખર્ચ',
        beltLabel: 'સ્પેશિયલ બેલ્ટ મજૂરી',
        sewingLabel: 'પ્રીમિયમ સિલાઈ મજૂરી',
        fittingLabel: 'ઇન્સ્ટોલેશન મજૂરી',
      }),
  },
};
