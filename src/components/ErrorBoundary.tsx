import React from 'react';
import { RefreshCw } from 'lucide-react';
import type { FirestoreErrorInfo } from '../lib/firebase';

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
  errorDetail: string | null;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = {
      hasError: false,
      errorMessage: '',
      errorDetail: null,
    };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    let errorMessage = error.message || 'An unexpected error occurred.';
    let errorDetail: string | null = null;

    try {
      const parsed = JSON.parse(error.message) as Partial<FirestoreErrorInfo>;
      if (parsed && typeof parsed.error === 'string' && parsed.operationType) {
        if (parsed.error.toLowerCase().includes('quota exceeded')) {
          errorMessage =
            'Daily cloud sync quota has been reached. Your quota resets tomorrow.';
        } else if (parsed.error.toLowerCase().includes('permission')) {
          errorMessage =
            'Unable to sync this action with your cloud workspace due to permissions.';
        } else {
          errorMessage = parsed.error;
        }
        errorDetail = `${parsed.operationType.toUpperCase()} · ${parsed.path ?? 'workspace'}`;
      }
    } catch {
      // Plain error message
    }

    return {
      hasError: true,
      errorMessage,
      errorDetail,
    };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error('Cadence ErrorBoundary caught:', error, info);
  }

  handleReload = () => {
    window.location.reload();
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#FAF8F4] text-[#1C1917] flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-white border border-[#E6DFD3] rounded-xl p-8">
            <p className="text-xs font-medium text-[#C2593E] mb-2">Workspace Recovery</p>
            <h1 className="font-serif text-2xl font-semibold text-[#1C1917] mb-3">
              Something interrupted your session
            </h1>
            <p className="text-sm text-[#57534E] leading-relaxed mb-4">
              {this.state.errorMessage}
            </p>
            {this.state.errorDetail && (
              <p className="font-mono text-xs text-[#8A8277] bg-[#FAF8F4] border border-[#E6DFD3] rounded-lg px-3 py-2 mb-6">
                {this.state.errorDetail}
              </p>
            )}
            <button
              type="button"
              onClick={this.handleReload}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-[#C2593E] hover:bg-[#A6472F] rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <RefreshCw className="w-4 h-4" />
              Reload Workspace
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
