import { Component } from 'react';
import { ArrowLeftIcon, RestoreIcon } from './Icons';
import { logError } from '../../utils/logger';

function isModuleOrChunkError(error) {
  const msg = String(error?.message || error || '');
  return (
    error?.name === 'ChunkLoadError' ||
    /dynamically imported module|does not provide an export|Loading chunk|Importing a module script failed/i.test(
      msg
    )
  );
}

export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, isModuleError: false };
  }

  static getDerivedStateFromError(error) {
    return {
      hasError: true,
      isModuleError: isModuleOrChunkError(error),
    };
  }

  componentDidCatch(error) {
    logError('Route/UI ErrorBoundary caught', error);
  }

  handleRetry = () => {
    if (this.state.isModuleError && typeof window !== 'undefined') {
      window.location.reload();
      return;
    }
    this.setState({ hasError: false, isModuleError: false });
    if (this.props.onRetry) this.props.onRetry();
  };

  handleGoHome = () => {
    this.setState({ hasError: false, isModuleError: false });
    if (this.props.onGoHome) this.props.onGoHome();
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="empty-state" role="alert" style={{ marginTop: '16px' }}>
          <p style={{ fontWeight: 600, color: 'var(--text)', marginBottom: '6px' }}>
            પેજ લોડ કરવામાં સમસ્યા આવી (Failed to load view)
          </p>
          <p style={{ fontSize: '12.5px', color: 'var(--text3)', marginBottom: '16px' }}>
            જો તમે ઓફલાઇન હોવ, તો ઇન્ટરનેટ ચકાસો અથવા ફરી પ્રયાસ કરો.
          </p>
          <div style={{ display: 'flex', gap: '10px', justifyContent: 'center', flexWrap: 'wrap' }}>
            <button type="button" className="btn btn-primary" onClick={this.handleRetry}>
              <RestoreIcon size={16} />
              <span>ફરી પ્રયાસ કરો</span>
            </button>
            {this.props.onGoHome && (
              <button type="button" className="btn btn-outline" onClick={this.handleGoHome}>
                <ArrowLeftIcon size={16} />
                <span>હોમ પર જાઓ</span>
              </button>
            )}
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
