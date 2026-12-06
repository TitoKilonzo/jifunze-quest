import { Component, type ReactNode } from "react";

/** A 3D failure must never take the lesson page down with it. */
export class SafeScene extends Component<{ fallback: ReactNode; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}
