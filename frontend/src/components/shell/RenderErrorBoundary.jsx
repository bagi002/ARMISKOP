import { Component } from 'react';

// Granica za greške prikaza (REQ-SW-1206). Izuzetak tokom renderovanja ne ruši ostatak aplikacije: umjesto
// podstabla se prikazuje `fallback({ error, retry })`. Promjena `resetKey` (nova adresa) ponovo pokušava prikaz.
class RenderErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { error: null, resetKey: props.resetKey };
    this.retry = () => this.setState({ error: null });
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  static getDerivedStateFromProps(props, state) {
    return props.resetKey === state.resetKey ? null : { error: null, resetKey: props.resetKey };
  }

  componentDidCatch(error, info) {
    // Ide i u bafer konzole koji prijava kroz Podršku šalje (REQ-SW-636).
    console.error('Greška prikaza', error, info?.componentStack ?? '');
  }

  render() {
    if (this.state.error) return this.props.fallback({ error: this.state.error, retry: this.retry });
    return this.props.children;
  }
}

export default RenderErrorBoundary;
