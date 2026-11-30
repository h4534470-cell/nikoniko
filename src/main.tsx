import React, { Component, ErrorInfo, ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import { apiFetch, isGasRuntime } from './utils/apiRoute';
import { getSettings } from './utils/storage';

if (typeof window !== 'undefined' && isGasRuntime() && typeof window.fetch === 'function') {
  const nativeFetch = window.fetch.bind(window);
  (window as any).__zeroNativeFetch = nativeFetch;
  window.fetch = (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    try {
      const rawUrl =
        typeof input === 'string'
          ? input
          : input instanceof URL
            ? input.toString()
            : typeof Request !== 'undefined' && input instanceof Request
              ? input.url
              : '';
      let apiPath = '';
      if (rawUrl.startsWith('/api/')) {
        apiPath = rawUrl;
      } else if (rawUrl && window.location?.origin && rawUrl.startsWith(`${window.location.origin}/api/`)) {
        apiPath = rawUrl.slice(window.location.origin.length);
      }
      if (apiPath) {
        const mergedInit: RequestInit =
          typeof Request !== 'undefined' && input instanceof Request
            ? {
                method: init?.method || input.method,
                headers: init?.headers || input.headers,
                signal: init?.signal || input.signal,
                ...init
              }
            : init || {};
        return apiFetch(apiPath, mergedInit, getSettings().apiRouteMethod || 'auto');
      }
    } catch {}
    return nativeFetch(input, init);
  };
}

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  error?: Error;
}

class RootErrorBoundary extends Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('App runtime error caught:', error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div style={{
          minHeight: '100vh',
          backgroundColor: '#181818',
          color: '#ffffff',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '20px',
          fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
          textAlign: 'center'
        }}>
          <div style={{ fontSize: '24px', fontWeight: 'bold', marginBottom: '12px' }}>
            ZERO-ニコ動
          </div>
          <p style={{ color: '#aaa', fontSize: '14px', maxWidth: '400px', marginBottom: '20px' }}>
            ページの表示中に問題が発生しました。
          </p>
          <button
            onClick={() => window.location.reload()}
            style={{
              padding: '10px 20px',
              backgroundColor: '#0088cc',
              color: '#fff',
              border: 'none',
              borderRadius: '20px',
              fontSize: '13px',
              fontWeight: 'bold',
              cursor: 'pointer'
            }}
          >
            再読み込みする
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

const rootElement = document.getElementById('root');
if (rootElement) {
  createRoot(rootElement).render(
    <RootErrorBoundary>
      <App />
    </RootErrorBoundary>
  );
}
