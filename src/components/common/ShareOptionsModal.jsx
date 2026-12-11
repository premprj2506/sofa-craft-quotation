import { useEffect, useState } from 'react';
import {
  registerShareSheetHandler,
  shareOnWhatsApp,
} from '../../utils/whatsappShare';
import {
  CopyIcon,
  DownloadIcon,
  MailIcon,
  ShareIcon,
  SmsIcon,
  WhatsAppIcon,
} from './Icons';

async function copyTextSafe(text) {
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fallback below
    }
  }
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.top = '-9999px';
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(ta);
    return ok;
  } catch {
    return false;
  }
}

export default function ShareOptionsModal({ showToast }) {
  const [payload, setPayload] = useState(null);

  useEffect(() => {
    return registerShareSheetHandler((nextPayload) => {
      setPayload(nextPayload || null);
    });
  }, []);

  useEffect(() => {
    if (!payload) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setPayload(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [payload]);

  if (!payload) return null;

  const { title, message, files, downloadFallback, showToast: itemToast } = payload;
  const toast = itemToast || showToast;
  const hasMessage = Boolean(message && message.trim());
  const hasDownload = typeof downloadFallback === 'function' || (Array.isArray(files) && files.length > 0);

  const close = () => setPayload(null);

  const handleWhatsApp = () => {
    if (hasMessage) {
      shareOnWhatsApp({ phone: '', message, showToast: toast });
    } else if (hasDownload) {
      if (typeof downloadFallback === 'function') downloadFallback();
      if (toast) toast('PDF ડાઉનલોડ થઈ — હવે WhatsApp માં અટેચ કરી શકો છો.');
    }
    close();
  };

  const handleCopy = async () => {
    const ok = await copyTextSafe(message || '');
    if (toast) {
      toast(ok ? 'માહિતી કોપી થઈ ગઈ!' : 'કોપી કરવામાં મુશ્કેલી આવી.');
    }
    close();
  };

  const handleSMS = () => {
    window.open(`sms:?body=${encodeURIComponent(message || '')}`, '_self');
    close();
  };

  const handleEmail = () => {
    const subject = encodeURIComponent(title || 'Sofa Nirman');
    const body = encodeURIComponent(message || '');
    window.open(`mailto:?subject=${subject}&body=${body}`, '_self');
    close();
  };

  const handleDownload = () => {
    if (typeof downloadFallback === 'function') {
      downloadFallback();
    } else if (Array.isArray(files) && files[0]) {
      const url = URL.createObjectURL(files[0]);
      const a = document.createElement('a');
      a.href = url;
      a.download = files[0].name || 'document.pdf';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      if (toast) toast('PDF ડાઉનલોડ થઈ!');
    }
    close();
  };

  return (
    <div
      className="cart-confirm-overlay no-print"
      role="dialog"
      aria-modal="true"
      aria-labelledby="share-sheet-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      <div className="cart-confirm-modal share-options-modal">
        <div className="share-modal-head">
          <ShareIcon size={18} />
          <h3 id="share-sheet-title">{title || 'શેર કરવાનો વિકલ્પ પસંદ કરો'}</h3>
        </div>

        {hasMessage && (
          <pre className="share-preview-box">{message}</pre>
        )}

        <div className="share-options-grid">
          {hasMessage && (
            <button
              type="button"
              className="share-option-tile share-wa"
              onClick={handleWhatsApp}
            >
              <WhatsAppIcon size={20} />
              <span>WhatsApp</span>
            </button>
          )}

          {hasMessage && (
            <button
              type="button"
              className="share-option-tile share-copy"
              onClick={handleCopy}
            >
              <CopyIcon size={20} />
              <span>ટેક્સ્ટ કોપી</span>
            </button>
          )}

          {hasMessage && (
            <button
              type="button"
              className="share-option-tile share-sms"
              onClick={handleSMS}
            >
              <SmsIcon size={20} />
              <span>SMS / મેસેજ</span>
            </button>
          )}

          {hasMessage && (
            <button
              type="button"
              className="share-option-tile share-mail"
              onClick={handleEmail}
            >
              <MailIcon size={20} />
              <span>ઈમેઇલ</span>
            </button>
          )}

          {hasDownload && (
            <button
              type="button"
              className="share-option-tile share-pdf"
              onClick={handleDownload}
            >
              <DownloadIcon size={20} />
              <span>PDF ડાઉનલોડ</span>
            </button>
          )}
        </div>

        <button
          type="button"
          className="btn btn-secondary btn-full"
          style={{ marginTop: '12px' }}
          onClick={close}
        >
          બંધ કરો
        </button>
      </div>
    </div>
  );
}
