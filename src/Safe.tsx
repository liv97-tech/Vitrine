import { Component, ReactNode } from 'react';
import { Part, failed } from './guard';
import { report } from './report';

/** Nothing to show yet: no games played so far, or Steam still filling its list. Not a failure, so safe mode doesn't count it. */
export class Empty extends Error {}

const AGAIN = 3000;
/** Any failure puts Steam's own page back rather than leaving an empty screen. With nothing to show it does too, until there is something. */
export class Safe extends Component<{ part: Part; fallback: ReactNode; ready: () => boolean; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  private timer: ReturnType<typeof setInterval> | undefined;
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch(e: Error) {
    if (!(e instanceof Empty)) { failed(this.props.part, e); return; }
    report('Nothing to show yet', this.props.part);
    clearInterval(this.timer);
    this.timer = setInterval(() => {
      try { if (!this.props.ready()) return; } catch { return; }
      clearInterval(this.timer);
      this.setState({ failed: false });
    }, AGAIN);
  }
  componentWillUnmount() { clearInterval(this.timer); }
  render() { return this.state.failed ? this.props.fallback : this.props.children; }
}
