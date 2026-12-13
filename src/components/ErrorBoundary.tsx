import { Component } from 'react';
import type { ErrorInfo, ReactNode } from 'react';
import { Button } from './Button';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
}

/** Catches render errors and shows a recoverable fallback. */
export class ErrorBoundary extends Component<
  ErrorBoundaryProps,
  ErrorBoundaryState
> {
  state: ErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('Unhandled UI error:', error, info.componentStack);
  }

  private handleReload = (): void => {
    window.location.reload();
  };

  render(): ReactNode {
    if (this.state.hasError) {
      return (
        <div
          role="alert"
          className="mx-auto w-full max-w-2xl px-4 py-16 text-center"
        >
          <h1
            tabIndex={-1}
            className="text-2xl font-semibold text-ink focus:outline-none"
          >
            Something went wrong
          </h1>
          <p className="mt-2 text-muted">
            The page hit an unexpected error. Reloading usually fixes it.
          </p>
          <div className="mt-6">
            <Button onClick={this.handleReload}>Reload page</Button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
