import { Component, ErrorInfo, ReactNode } from 'react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error.message || 'An unexpected error occurred.',
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Application ErrorBoundary caught:', error, info);
  }

  render() {
    if (this.state.hasError) {
      let friendlyMessage =
        'Something went wrong while loading this view. Please refresh or return to the home page.';
      try {
        const parsed = JSON.parse(this.state.message) as { error?: string };
        if (parsed.error && parsed.error.toLowerCase().includes('permission')) {
          friendlyMessage =
            'Permission denied for this action. Please sign in with an authorized account and verify your Firestore rules.';
        }
      } catch {
        // Keep friendly fallback
      }

      return (
        <div className="min-h-screen bg-light-surface dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface flex items-center justify-center p-6">
          <div className="max-w-lg w-full bg-light-surface-card dark:bg-dark-surface-card border border-light-outline-variant dark:border-dark-outline-variant rounded-lg p-8 flex flex-col gap-4">
            <h1 className="font-headline text-headline-md text-light-primary dark:text-gold-on-dark">
              Unable to complete request
            </h1>
            <p className="text-body-md text-light-on-surface dark:text-dark-on-surface">
              {friendlyMessage}
            </p>
            <div className="flex flex-wrap gap-3 pt-2">
              <button
                type="button"
                onClick={() => {
                  this.setState({ hasError: false, message: '' });
                  const cleanPath = window.location.pathname.replace(
                    /\/(library|quran|bookmarks|login|admin-login|admin)\/?$/,
                    '/'
                  );
                  window.location.href = cleanPath || '/';
                }}
                className="inline-flex items-center justify-center min-h-[44px] px-5 py-2.5 rounded-DEFAULT bg-light-primary text-light-on-primary font-label text-label-lg cursor-pointer"
              >
                Return to Home
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
