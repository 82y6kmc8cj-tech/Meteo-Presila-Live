import React, { ErrorInfo, ReactNode } from 'react';
import { AlertTriangle, RefreshCw, Trash2 } from 'lucide-react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  error: Error | null;
}

export class ErrorBoundary extends React.Component<Props, State> {
  override state: State = {
    hasError: false,
    error: null
  };

  public static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('Uncaught error in component tree:', error, errorInfo);
  }

  private handleResetCache = () => {
    try {
      localStorage.removeItem('meteo_bulletin_morning_v1');
      localStorage.removeItem('meteo_bulletin_cache_v2');
      sessionStorage.clear();
      window.location.reload();
    } catch {
      window.location.reload();
    }
  };

  private handleReload = () => {
    window.location.reload();
  };

  public render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-neutral-950 text-neutral-100 flex items-center justify-center p-6">
          <div className="max-w-lg w-full p-8 rounded-3xl bg-neutral-900 border border-neutral-800 shadow-2xl text-center space-y-6">
            <div className="w-16 h-16 mx-auto rounded-2xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-400">
              <AlertTriangle className="w-8 h-8" />
            </div>

            <div className="space-y-2">
              <h1 className="text-xl font-bold text-neutral-100">
                Meteo Celico Live
              </h1>
              <p className="text-sm text-neutral-400 leading-relaxed">
                Si è verificato un temporaneo inconveniente nel caricamento dei dati meteo. È possibile riavviare la visualizzazione o reimpostare la cache locale.
              </p>
            </div>

            {this.state.error && (
              <div className="p-3.5 rounded-xl bg-neutral-950 border border-neutral-800 text-left overflow-auto max-h-32 text-xs font-mono text-rose-400">
                {this.state.error.message || String(this.state.error)}
              </div>
            )}

            <div className="flex flex-col sm:flex-row gap-3 justify-center pt-2">
              <button
                onClick={this.handleReload}
                className="px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-neutral-950 font-bold text-sm flex items-center justify-center gap-2 transition-all cursor-pointer shadow-lg shadow-amber-500/20"
              >
                <RefreshCw className="w-4 h-4" />
                Ricarica Applicazione
              </button>

              <button
                onClick={this.handleResetCache}
                className="px-4 py-2.5 rounded-xl bg-neutral-800 hover:bg-neutral-700 text-neutral-300 font-medium text-sm flex items-center justify-center gap-2 transition-all cursor-pointer"
              >
                <Trash2 className="w-4 h-4 text-neutral-400" />
                Ripristina Cache
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
