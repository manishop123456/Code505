"use client";
import { Component, type ReactNode } from "react";

export default class ErrorBoundary extends Component<{ children: ReactNode }, { error: Error | null }> {
  state = { error: null as Error | null };
  static getDerivedStateFromError(error: Error) { return { error }; }
  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="m-4 rounded-2xl border border-border bg-surface p-6 text-center">
        <p className="text-lg font-semibold">Something went wrong on this screen</p>
        <p className="mt-2 text-sm text-muted">{this.state.error.message}</p>
        <button onClick={() => this.setState({ error: null })} className="mt-4 rounded-xl bg-surface-2 px-4 py-2 text-sm font-medium">
          Try again
        </button>
      </div>
    );
  }
}
