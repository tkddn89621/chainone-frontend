import { Component, type ReactNode } from 'react';

/** 화면을 그리다 오류가 나면 흰 화면 대신 오류 내용을 보여 줍니다 */
export class ErrorBoundary extends Component<{ children: ReactNode }, { error: Error | null }> {
  state: { error: Error | null } = { error: null };

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  render() {
    const { error } = this.state;
    if (!error) return this.props.children;
    return (
      <div className="state-box state-box--error" role="alert" style={{ margin: 40 }}>
        화면을 표시하지 못했습니다. ({error.message})
        <button
          type="button"
          className="btn btn--outline btn--sm"
          onClick={() => window.location.reload()}
        >
          새로고침
        </button>
      </div>
    );
  }
}
