export function num(v) {
  const n = Number(v);
  return isNaN(n) ? 0 : n;
}

export function roundToCustomFeet(value) {
  const val = num(value);
  const floor = Math.floor(val);
  const decimal = val - floor;
  if (decimal === 0) return floor;
  if (decimal <= 0.5) return floor + 0.5;
  return floor + 1;
}

export function fmt(n) {
  return (Math.round(num(n) * 100) / 100).toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export function fmtRaw(n) {
  return (Math.round(num(n) * 100) / 100).toString();
}

export function feetToInches(feet) {
  return Math.round(Math.max(0, num(feet)) * 12 * 100) / 100;
}

export function inchesToFeet(inches, decimals = 4) {
  const factor = Math.pow(10, decimals);
  return Math.round((Math.max(0, num(inches)) / 12) * factor) / factor;
}

export function formatFeetAndInches(totalInches) {
  const total = Math.max(0, Math.round(num(totalInches) * 100) / 100);
  const wholeFt = Math.floor(total / 12 + 1e-9);
  const remIn = Math.round((total - wholeFt * 12) * 100) / 100;
  return `${wholeFt}' ${remIn}"`;
}

export function formatDimHint(val, unit = 'ft') {
  const v = num(val);
  if (!v) return '';
  if (unit === 'in') {
    const ft = Math.round((v / 12) * 100) / 100;
    return `= ${ft} ફૂટ (${formatFeetAndInches(v)})`;
  }
  return `= ${feetToInches(v)}"`;
}

export function fmtCurtain(n) {
  if (isNaN(n)) n = 0;
  return '₹' + Math.round(n).toLocaleString('en-IN');
}

/**
 * Returns local calendar date as YYYY-MM-DD (avoids UTC midnight date shifts in IST).
 */
export function getLocalDateStr(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}
