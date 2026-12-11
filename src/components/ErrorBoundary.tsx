import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';
import { UI_STRINGS } from '../lib/i18n';
import type { AppLanguage } from '../types';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode; lang?: AppLanguage },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode; lang?: AppLanguage }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || 'An unexpected application error occurred.',
    };
  }

  componentDidCatch(error: Error) {
    console.error('DooZ FIX PHONE boundary caught error:', error);
  }

  handleReset = () => {
    this.setState({ hasError: false, message: '' });
  };

  render() {
    if (this.state.hasError) {
      const lang = this.props.lang ?? 'ar';
      const t = UI_STRINGS[lang].errorBoundary;
      return (
        <div className="min-h-screen flex items-center justify-center p-5">
          <div className="w-full max-w-md glass-panel rounded-2xl p-6">
            <div className="flex items-center gap-3 text-amber-400 mb-3">
              <AlertTriangle className="w-5 h-5 shrink-0" />
              <h2 className="font-display text-lg font-semibold text-white">{t.title}</h2>
            </div>
            <p className="text-sm text-slate-300 leading-relaxed mb-5 break-words">
              {this.state.message}
            </p>
            <button
              type="button"
              onClick={this.handleReset}
              className="w-full min-h-[48px] px-5 py-2.5 rounded-xl bg-gradient-to-r from-blue-600 to-sky-500 text-white text-sm font-semibold hover:from-blue-500 hover:to-sky-400 transition-colors flex items-center justify-center gap-2 whitespace-nowrap"
            >
              <RotateCcw className="w-4 h-4 shrink-0" />
              <span>{t.recoverBtn}</span>
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
