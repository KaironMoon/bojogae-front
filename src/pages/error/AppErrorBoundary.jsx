/* eslint-disable react/prop-types */
import { Component } from "react";

import AppErrorView from "@/pages/error/AppErrorView";
import {
  canAttemptChunkReload,
  isChunkLoadError,
  tryChunkReload,
} from "@/utils/chunk-recovery";

export default class AppErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { error: null, reloading: false };
  }

  static getDerivedStateFromError(error) {
    return {
      error,
      reloading: isChunkLoadError(error) && canAttemptChunkReload(),
    };
  }

  componentDidCatch(error) {
    if (isChunkLoadError(error)) {
      const didReload = tryChunkReload();
      if (!didReload && this.state.reloading) {
        this.setState({ reloading: false });
      }
    }
  }

  render() {
    if (this.state.error) {
      return (
        <AppErrorView
          error={this.state.error}
          isChunkError={isChunkLoadError(this.state.error)}
          reloading={this.state.reloading}
        />
      );
    }
    return this.props.children;
  }
}
