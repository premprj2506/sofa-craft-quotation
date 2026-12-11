export function num(v) {
  const n = Number(v);
  return isNaN(n) ? 0 : n;
}

/**
 * Strips characters other than digits, decimals, operators (+, -, *, /, ×, ÷), parentheses, and spaces.
 */
export function sanitizeMathExprInput(val) {
  return String(val ?? '').replace(/[^0-9+\-*/×÷().\s]/g, '');
}

/**
 * Checks whether a value looks like an arithmetic expression rather than a plain number.
 */
export function isMathExpression(val) {
  const raw = String(val ?? '').trim();
  if (!raw) return false;
  return /[+\-*/×÷()]/.test(raw.replace(/^-/, ''));
}

/**
 * Evaluates a safe arithmetic expression supporting +, -, *, / (and ×, ÷) plus parentheses.
 * Returns 0 for empty/invalid expressions or division by zero.
 */
export function evalMathExpr(val) {
  if (typeof val === 'number') {
    return Number.isFinite(val) ? Math.round(val * 100) / 100 : 0;
  }
  const normalized = String(val ?? '')
    .trim()
    .replace(/×/g, '*')
    .replace(/÷/g, '/')
    .replace(/,/g, '')
    .replace(/\s+/g, '')
    // Gracefully evaluate partial expressions typed mid-entry (e.g. "16+" -> "16")
    .replace(/[+\-*/(.]+$/g, '');

  if (!normalized) return 0;
  if (/[^0-9+\-*/().]/.test(normalized)) return 0;

  let pos = 0;

  function parseExpression() {
    let left = parseTerm();
    while (pos < normalized.length && (normalized[pos] === '+' || normalized[pos] === '-')) {
      const op = normalized[pos++];
      const right = parseTerm();
      left = op === '+' ? left + right : left - right;
    }
    return left;
  }

  function parseTerm() {
    let left = parseFactor();
    while (pos < normalized.length && (normalized[pos] === '*' || normalized[pos] === '/')) {
      const op = normalized[pos++];
      const right = parseFactor();
      if (op === '/') {
        if (right === 0) throw new Error('Division by zero');
        left = left / right;
      } else {
        left = left * right;
      }
    }
    return left;
  }

  function parseFactor() {
    if (pos >= normalized.length) return 0;
    if (normalized[pos] === '+') {
      pos++;
      return parseFactor();
    }
    if (normalized[pos] === '-') {
      pos++;
      return -parseFactor();
    }
    if (normalized[pos] === '(') {
      pos++;
      const inner = parseExpression();
      if (normalized[pos] === ')') pos++;
      return inner;
    }
    const start = pos;
    let dotSeen = false;
    while (
      pos < normalized.length &&
      ((normalized[pos] >= '0' && normalized[pos] <= '9') ||
        (normalized[pos] === '.' && !dotSeen))
    ) {
      if (normalized[pos] === '.') dotSeen = true;
      pos++;
    }
    if (start === pos) throw new Error('Unexpected token');
    const parsed = Number(normalized.slice(start, pos));
    if (!Number.isFinite(parsed)) throw new Error('Invalid number');
    return parsed;
  }

  try {
    const result = parseExpression();
    if (pos !== normalized.length || !Number.isFinite(result)) return 0;
    return Math.round(result * 100) / 100;
  } catch {
    return 0;
  }
}

/**
 * Evaluates a labour (મજૂરી) amount or arithmetic expression, clamped to >= 0.
 */
export function evalLabour(val) {
  return Math.max(0, evalMathExpr(val));
}

export function roundToCustomFeet(value) {
  const val = Math.max(0, num(value));
  const floor = Math.floor(val + 1e-9);
  const decimal = Math.max(0, val - floor);
  if (decimal <= 1e-9) return floor;
  if (decimal <= 0.5 + 1e-9) return floor + 0.5;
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
