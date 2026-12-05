import {Component} from 'react';
import type {ErrorInfo, ReactNode} from 'react';
import {AlertCircle, RefreshCw} from 'lucide-react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  isQuota: boolean;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = {hasError: false, isQuota: false};
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    const msg = error?.message || '';
    const isQuota =
      msg.includes('Quota exceeded') ||
      msg.includes('resource-exhausted') ||
      msg.includes('RESOURCE_EXHAUSTED');
    return {hasError: true, isQuota};
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('Application error caught by ErrorBoundary:', error, info.componentStack);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-canvas text-ink flex items-center justify-center p-6">
          <div className="w-full max-w-md bg-white border border-border rounded-2xl p-6 text-center space-y-4">
            <div className="w-11 h-11 rounded-xl bg-coral-soft text-coral-err mx-auto grid place-items-center">
              <AlertCircle className="w-5 h-5" aria-hidden="true" />
            </div>
            <div className="space-y-1.5">
              <h1 className="font-display font-bold text-lg text-ink">
                {this.state.isQuota
                  ? 'Tageslimit der Cloud-Datenbank erreicht'
                  : 'Es ist ein unerwarteter Fehler aufgetreten'}
              </h1>
              <p className="text-xs text-ink-muted leading-relaxed">
                {this.state.isQuota
                  ? 'Das kostenlose Tageskontingent der Cloud-Datenbank ist heute ausgeschöpft und wird morgen automatisch zurückgesetzt.'
                  : 'Bitte lade die Seite kurz neu. Deine bereits gespeicherten Cloud-Daten bleiben erhalten.'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="h-10 px-4 rounded-xl bg-ink text-white hover:bg-ink/90 text-xs font-semibold inline-flex items-center gap-2"
            >
              <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Seite neu laden</span>
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
