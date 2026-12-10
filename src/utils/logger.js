/**
 * Safe application logger that avoids noisy logs or sensitive payload dumps in production.
 */

const isDevEnvironment = Boolean(
  typeof import.meta !== 'undefined' && import.meta.env && import.meta.env.DEV
);

function formatSafeError(err) {
  if (!err) return '';
  if (typeof err === 'string') return err;
  const code = err.code ? `[${String(err.code)}] ` : '';
  const msg = err.message ? String(err.message) : String(err);
  return `${code}${msg}`.trim();
}

export function logWarn(context, err = null) {
  if (!isDevEnvironment) return;
  const detail = formatSafeError(err);
  if (detail) {
    console.warn(`${context}: ${detail}`);
  } else {
    console.warn(context);
  }
}

export function logError(context, err = null) {
  if (!isDevEnvironment) return;
  const detail = formatSafeError(err);
  if (detail) {
    console.error(`${context}: ${detail}`);
  } else {
    console.error(context);
  }
}
