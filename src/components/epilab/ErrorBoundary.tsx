'use client'

import React from 'react'

interface State { hasError: boolean; error: Error | null }

export class ErrorBoundary extends React.Component<{ children: React.ReactNode; label?: string }, State> {
  state: State = { hasError: false, error: null }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error }
  }

  componentDidCatch(error: Error, info: { componentStack: string }) {
    console.error('[ErrorBoundary]', this.props.label, error, info.componentStack)
  }

  reset = () => this.setState({ hasError: false, error: null })

  render() {
    if (this.state.hasError) {
      return (
        <div style={{ padding: 12, background: '#3b0a0a', color: '#fca5a5', fontSize: 11, fontFamily: 'monospace', whiteSpace: 'pre-wrap', overflow: 'auto', height: '100%', maxHeight: '100%' }}>
          <div style={{ fontWeight: 'bold', marginBottom: 8 }}>{this.props.label ?? 'Error'}</div>
          <div>{this.state.error?.message}</div>
          <pre style={{ marginTop: 8, fontSize: 10, opacity: 0.85 }}>{this.state.error?.stack}</pre>
          <button onClick={this.reset} style={{ marginTop: 8, padding: '4px 8px', background: '#7f1d1d', color: '#fee2e2', border: 'none', cursor: 'pointer' }}>Retry</button>
        </div>
      )
    }
    return this.props.children
  }
}
