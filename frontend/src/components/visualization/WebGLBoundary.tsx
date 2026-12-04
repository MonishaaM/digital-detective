import { Component, type ErrorInfo, type ReactNode } from 'react';
import { Shield } from 'lucide-react';

interface Props {
  children: ReactNode;
  fallbackLabel?: string;
}

interface State {
  hasError: boolean;
}

export function isWebGLAvailable(): boolean {
  try {
    const canvas = document.createElement('canvas');
    return Boolean(
      window.WebGLRenderingContext &&
        (canvas.getContext('webgl') || canvas.getContext('experimental-webgl'))
    );
  } catch {
    return false;
  }
}

export class WebGLBoundary extends Component<Props, State> {
  state: State = { hasError: false };

  static getDerivedStateFromError(): State {
    return { hasError: true };
  }

  componentDidCatch(_error: Error, _info: ErrorInfo) {
    // Graceful fallback handled cleanly without breaking workspace
  }

  render() {
    if (this.state.hasError || !isWebGLAvailable()) {
      return (
        <div className="w-full h-full min-h-[260px] rounded-2xl bg-gradient-to-br from-[#070b1e] via-[#100926] to-[#040711] border border-cyan-500/25 flex flex-col items-center justify-center p-6 text-center">
          <div className="w-16 h-16 rounded-full border border-cyan-400/40 bg-cyan-500/10 flex items-center justify-center mb-3 shadow-[0_0_30px_rgba(0,240,255,0.2)]">
            <Shield className="w-7 h-7 text-cyan-300" />
          </div>
          <p className="text-xs font-mono uppercase tracking-widest text-cyan-300">
            {this.props.fallbackLabel || 'Holographic Spatial Viewport (2D Fallback Mode)'}
          </p>
        </div>
      );
    }
    return this.props.children;
  }
}