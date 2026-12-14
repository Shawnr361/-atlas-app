import React from 'react';

// If one page breaks, show a short message instead of a blank black screen,
// and keep the rest of ATLAS working. Moving to another page clears it.
export default class PageErrorBoundary extends React.Component {
  constructor(props) { super(props); this.state = { error: null }; }
  static getDerivedStateFromError(error) { return { error }; }
  componentDidCatch(error) { try { console.error('[page error]', error?.message || error); } catch {} }
  componentDidUpdate(prev) { if (prev.resetKey !== this.props.resetKey && this.state.error) this.setState({ error: null }); }
  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="min-h-screen flex items-center justify-center px-6 text-center">
        <div className="glass-card rounded-xl p-6 max-w-sm space-y-3">
          <p className="text-sm text-cyan-50">This page ran into a problem and couldn't open.</p>
          <p className="text-xs text-slate-500 break-words">{String(this.state.error?.message || this.state.error).slice(0, 200)}</p>
          <button onClick={() => this.setState({ error: null })} className="text-xs font-mono text-cyan-400 tracking-wider">TRY AGAIN</button>
        </div>
      </div>
    );
  }
}
