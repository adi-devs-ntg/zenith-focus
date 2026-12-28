import React, { Component, ErrorInfo, ReactNode } from 'react';

interface Props {
    children: ReactNode;
}

interface State {
    hasError: boolean;
    error: Error | null;
    errorInfo: ErrorInfo | null;
    copied: boolean;
}

export class ErrorBoundary extends Component<Props, State> {
    public state: State = {
        hasError: false,
        error: null,
        errorInfo: null,
        copied: false
    };

    public static getDerivedStateFromError(error: Error): Partial<State> {
        return { hasError: true, error, errorInfo: null, copied: false };
    }

    public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
        console.error('Uncaught error:', error, errorInfo);
        this.setState({ errorInfo });
    }

    private formatDetails(): string {
        return [
            this.state.error?.toString() || 'Unknown error',
            '',
            '--- JS Stack ---',
            this.state.error?.stack || '(no stack trace)',
            '',
            '--- Component Stack ---',
            this.state.errorInfo?.componentStack || '(no component stack)'
        ].join('\n');
    }

    private handleCopy = async () => {
        const text = this.formatDetails();
        try {
            await navigator.clipboard.writeText(text);
            this.setState({ copied: true });
            setTimeout(() => this.setState({ copied: false }), 2000);
        } catch {
            // Fallback for restricted clipboard contexts
            const el = document.createElement('textarea');
            el.value = text;
            document.body.appendChild(el);
            el.select();
            document.execCommand('copy');
            document.body.removeChild(el);
            this.setState({ copied: true });
            setTimeout(() => this.setState({ copied: false }), 2000);
        }
    };

    private handleReload = () => {
        window.location.reload();
    };

    public render() {
        if (this.state.hasError) {
            return (
                <div
                    style={{
                        padding: '24px',
                        color: '#f4f4f5',
                        backgroundColor: '#0c0a09',
                        height: '100vh',
                        overflow: 'auto',
                        fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace'
                    }}
                >
                    <h1 style={{ color: '#fb7185', fontSize: '20px', fontWeight: 700, margin: '0 0 8px' }}>
                        Something went wrong.
                    </h1>
                    <p style={{ color: '#fda4af', fontSize: '14px', margin: '0 0 16px' }}>
                        {this.state.error?.toString()}
                    </p>

                    <div style={{ display: 'flex', gap: '10px', marginBottom: '20px' }}>
                        <button
                            type="button"
                            onClick={this.handleReload}
                            style={{
                                padding: '8px 14px',
                                borderRadius: '8px',
                                border: 'none',
                                backgroundColor: '#FF5B1F',
                                color: '#ffffff',
                                fontWeight: 600,
                                fontSize: '12px',
                                cursor: 'pointer'
                            }}
                        >
                            Reload App
                        </button>
                        <button
                            type="button"
                            onClick={this.handleCopy}
                            style={{
                                padding: '8px 14px',
                                borderRadius: '8px',
                                border: '1px solid rgba(255,255,255,0.2)',
                                backgroundColor: 'rgba(255,255,255,0.08)',
                                color: '#f4f4f5',
                                fontWeight: 600,
                                fontSize: '12px',
                                cursor: 'pointer'
                            }}
                        >
                            {this.state.copied ? 'Copied!' : 'Copy Error Details'}
                        </button>
                    </div>

                    <details open style={{ marginBottom: '16px' }}>
                        <summary style={{ cursor: 'pointer', color: '#a1a1aa', fontSize: '12px', marginBottom: '8px' }}>
                            JS Stack Trace
                        </summary>
                        <pre
                            style={{
                                whiteSpace: 'pre-wrap',
                                wordBreak: 'break-word',
                                backgroundColor: '#18181b',
                                border: '1px solid rgba(255,255,255,0.1)',
                                borderRadius: '8px',
                                padding: '12px',
                                fontSize: '12px',
                                lineHeight: 1.5,
                                color: '#e4e4e7',
                                margin: 0
                            }}
                        >
                            {this.state.error?.stack || '(no JS stack trace available)'}
                        </pre>
                    </details>

                    <details open>
                        <summary style={{ cursor: 'pointer', color: '#a1a1aa', fontSize: '12px', marginBottom: '8px' }}>
                            Component Stack
                        </summary>
                        <pre
                            style={{
                                whiteSpace: 'pre-wrap',
                                wordBreak: 'break-word',
                                backgroundColor: '#18181b',
                                border: '1px solid rgba(255,255,255,0.1)',
                                borderRadius: '8px',
                                padding: '12px',
                                fontSize: '12px',
                                lineHeight: 1.5,
                                color: '#d4d4d8',
                                margin: 0
                            }}
                        >
                            {this.state.errorInfo?.componentStack || '(no component stack available)'}
                        </pre>
                    </details>
                </div>
            );
        }

        return this.props.children;
    }
}
