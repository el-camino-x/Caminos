import React from 'react';
import { RefreshCw, AlertTriangle } from 'lucide-react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    let readable = error.message || 'Terjadi kesalahan pada aplikasi.';
    try {
      const parsed = JSON.parse(error.message);
      if (parsed?.error) readable = parsed.error;
    } catch {
      // Keep original message
    }
    return { hasError: true, message: readable };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center p-6">
          <div className="pop-card max-w-md w-full p-7 text-center">
            <div className="w-14 h-14 mx-auto mb-4 rounded-2xl bg-[#FFE05E] border-2 border-[#18122B] flex items-center justify-center shadow-[0_3px_0_#18122B]">
              <AlertTriangle className="w-7 h-7 text-[#18122B]" />
            </div>
            <h1 className="font-display text-2xl font-extrabold mb-2">Ada kendala sebentar</h1>
            <p className="text-sm text-[#4F4863] mb-6 break-words">{this.state.message}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="pop-btn inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#6D4AFF] text-white font-bold text-sm cursor-pointer"
            >
              <RefreshCw className="w-4 h-4" />
              Muat Ulang
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
