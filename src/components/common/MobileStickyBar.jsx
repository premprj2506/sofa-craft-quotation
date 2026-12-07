import { ShareIcon, WhatsAppIcon } from './Icons';

export default function MobileStickyBar({
  label,
  value,
  subText,
  subItems = [],
  actionLabel,
  onAction,
  secondaryActionLabel,
  onSecondaryAction,
  secondaryIcon = 'whatsapp',
  targetSideId,
  variant = 'accent',
}) {
  const handleJump = () => {
    if (!targetSideId) return;
    const el = document.getElementById(targetSideId);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  return (
    <div className={`mobile-sticky-bar ${variant} no-print`}>
      <div className="msb-top-row">
        <button
          type="button"
          className="msb-summary"
          onClick={handleJump}
          aria-label="પૂરી ગણતરી જુઓ"
        >
          <span className="msb-label">
            {label} <span className="msb-jump-hint">↓ વિગત</span>
          </span>
          <strong className="msb-value">{value}</strong>
          {subText && subItems.length === 0 && (
            <span className="msb-sub">{subText}</span>
          )}
        </button>

        <div className="msb-actions">
          {secondaryActionLabel && onSecondaryAction && (
            <button
              type="button"
              className={`btn ${
                secondaryIcon === 'share' ? 'btn-outline' : 'btn-whatsapp'
              } msb-sec-btn`}
              onClick={onSecondaryAction}
              title={secondaryActionLabel}
              aria-label={secondaryActionLabel}
            >
              {secondaryIcon === 'share' ? (
                <ShareIcon size={15} />
              ) : (
                <WhatsAppIcon size={15} />
              )}
              <span>{secondaryActionLabel}</span>
            </button>
          )}
          {actionLabel && onAction && (
            <button
              type="button"
              className={`btn ${
                variant === 'maroon'
                  ? 'btn-maroon'
                  : variant === 'teal'
                  ? 'btn-success'
                  : 'btn-primary'
              } msb-cta`}
              onClick={onAction}
            >
              <span>{actionLabel}</span>
            </button>
          )}
        </div>
      </div>

      {subItems.length > 0 && (
        <div className="msb-chips" aria-label="મટિરિયલ સારાંશ">
          {subItems.map((item) => (
            <span key={item.label} className="msb-chip">
              <span className="msb-chip-lbl">{item.label}</span>{' '}
              <strong className="msb-chip-val">{item.value}</strong>
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
