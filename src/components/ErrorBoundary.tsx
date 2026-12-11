import React from 'react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  {children: React.ReactNode},
  ErrorBoundaryState
> {
  constructor(props: {children: React.ReactNode}) {
    super(props);
    this.state = {hasError: false, message: ''};
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error.message || 'An unexpected error occurred.',
    };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div
          className="min-h-screen flex items-center justify-center p-6"
          style={{backgroundColor: 'var(--bg-canvas)', color: 'var(--text-primary)'}}
        >
          <div
            className="max-w-md w-full rounded-xl border p-6 space-y-4"
            style={{backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-strong)'}}
          >
            <h1 className="font-display text-base font-semibold">Something went wrong</h1>
            <p className="text-xs leading-relaxed break-words" style={{color: 'var(--text-secondary)'}}>
              {this.state.message}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-4 py-2 rounded-lg text-xs font-semibold"
              style={{backgroundColor: 'var(--accent-bg)', color: 'var(--accent-fg)'}}
            >
              Reload App
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
