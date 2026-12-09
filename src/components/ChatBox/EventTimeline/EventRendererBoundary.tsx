// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import { Component, type ErrorInfo, type ReactNode } from 'react';

interface EventRendererErrorDetails {
  nodeId: string;
  nodeKind: string;
}

type EventRendererErrorHandler = (
  error: Error,
  details: EventRendererErrorDetails,
  errorInfo: ErrorInfo
) => void;

interface EventRendererBoundaryProps {
  children: ReactNode;
  details: EventRendererErrorDetails;
  fallback: ReactNode;
  onError?: EventRendererErrorHandler;
  resetKey: string;
}

interface EventRendererBoundaryState {
  error: Error | null;
}

/** Keeps a broken renderer from taking down the rest of the chat timeline. */
export class EventRendererBoundary extends Component<
  EventRendererBoundaryProps,
  EventRendererBoundaryState
> {
  state: EventRendererBoundaryState = { error: null };

  static getDerivedStateFromError(error: Error): EventRendererBoundaryState {
    return { error };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    this.props.onError?.(error, this.props.details, errorInfo);
  }

  componentDidUpdate(previousProps: EventRendererBoundaryProps) {
    if (this.state.error && previousProps.resetKey !== this.props.resetKey) {
      this.setState({ error: null });
    }
  }

  render() {
    if (this.state.error) return this.props.fallback;
    return this.props.children;
  }
}

export type {
  EventRendererBoundaryProps,
  EventRendererErrorDetails,
  EventRendererErrorHandler,
};
