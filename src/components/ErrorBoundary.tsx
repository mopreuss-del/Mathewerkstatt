import {Component} from 'react';
import type {ErrorInfo, ReactNode} from 'react';
import {AlertTriangle, RefreshCw} from 'lucide-react';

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
    const message = (error?.message || '').toLowerCase();
    const isQuota =
      message.includes('resource-exhausted') || message.includes('quota exceeded');
    return {hasError: true, isQuota};
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Application ErrorBoundary caught:', error, info.componentStack);
  }

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div className="min-h-screen bg-canvas grid place-items-center p-6">
        <section className="w-full max-w-md bg-white border border-border rounded-2xl p-6 text-center space-y-4 shadow-sm">
          <div className="w-11 h-11 rounded-xl bg-amber-soft text-amber-hint grid place-items-center mx-auto">
            <AlertTriangle className="w-5 h-5" aria-hidden="true" />
          </div>
          <div className="space-y-1.5">
            <h1 className="font-display font-extrabold text-lg text-ink">
              {this.state.isQuota
                ? 'Cloud-Kontingent vorübergehend erreicht'
                : 'Unerwarteter Fehler aufgetreten'}
            </h1>
            <p className="text-xs text-ink-muted leading-relaxed">
              {this.state.isQuota
                ? 'Die Datenbank hat das tägliche Nutzungslimit erreicht. Bitte versuche es später erneut – dein bisheriger Lernstand bleibt gespeichert.'
                : 'Die Ansicht konnte nicht geladen werden. Lade die Seite bitte einmal neu.'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="h-10 px-4 rounded-xl bg-ink text-white hover:bg-ink/90 text-xs font-semibold inline-flex items-center gap-2 transition-colors"
          >
            <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Seite neu laden</span>
          </button>
        </section>
      </div>
    );
  }
}
