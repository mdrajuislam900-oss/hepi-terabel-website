import { Component, ErrorInfo, ReactNode } from 'react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Application boundary caught error:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-white text-[#111111] flex flex-col items-center justify-center px-6 text-center">
          <img
            src="/logo.png"
            alt="Hepi Terabel logo"
            className="w-14 h-14 rounded-2xl object-cover mb-5"
          />
          <h1 className="font-display text-2xl font-bold mb-2">Something went wrong</h1>
          <p className="text-neutral-600 max-w-md mb-6">
            Please refresh the page to continue using Hepi Terabel.
          </p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="px-6 py-3 rounded-xl bg-[#111111] text-white font-semibold hover:bg-neutral-800 transition-colors cursor-pointer"
          >
            Reload page
          </button>
        </div>
      );
    }

    return this.props.children;
  }
}
