import { Component } from 'react';
import { ErrorState } from './ErrorState.jsx';

export class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  handleReset = () => {
    this.setState({ hasError: false });
    this.props.onReset?.();
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="p-6">
          <ErrorState
            title="Unexpected display error"
            message="An unexpected UI error occurred. Reload or retry to continue safely."
            onRetry={this.handleReset}
          />
        </div>
      );
    }

    return this.props.children;
  }
}
