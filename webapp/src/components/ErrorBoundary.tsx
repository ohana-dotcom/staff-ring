import { Component } from 'react';
import type { ErrorInfo, ReactNode } from 'react';
import { Box, Paper, Typography, Button, Stack, Alert } from '@mui/material';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  error: Error | null;
  errorInfo: ErrorInfo | null;
}

/**
 * ErrorBoundary - 描画中の予期せぬエラーで画面が真っ白になるのを防ぐ安全ネット。
 * エラーが発生した場合、白画面ではなくエラー内容と再読み込みボタンを表示する。
 */
export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, error: null, errorInfo: null };
  }

  static getDerivedStateFromError(error: Error): Partial<ErrorBoundaryState> {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    // コンソールにも残す（開発者が原因を追えるように）
    console.error('画面描画エラー:', error, errorInfo);
    this.setState({ errorInfo });
  }

  handleReload = () => {
    window.location.reload();
  };

  render() {
    if (this.state.hasError) {
      const { error, errorInfo } = this.state;
      return (
        <Box sx={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', p: 3, bgcolor: 'background.default' }}>
          <Paper elevation={0} sx={{ p: 4, maxWidth: 720, width: '100%', border: 1, borderColor: 'divider' }}>
            <Stack spacing={2}>
              <Typography variant="h5" sx={{ fontWeight: 600, color: 'error.main' }}>
                画面の表示中にエラーが発生しました
              </Typography>
              <Typography variant="body2" color="text.secondary">
                操作は途中で止まりましたが、データが壊れたわけではありません。
                下の「再読み込み」を押すと元の画面に戻れます。
                直らない場合は、下のエラー内容をそのまま開発者にお知らせください。
              </Typography>

              <Alert severity="error" sx={{ wordBreak: 'break-word' }}>
                <Typography variant="subtitle2" sx={{ fontWeight: 600 }}>
                  エラー内容:
                </Typography>
                <Typography variant="body2" component="pre" sx={{ whiteSpace: 'pre-wrap', m: 0, mt: 0.5, fontSize: '0.8rem' }}>
                  {error?.message || '不明なエラー'}
                </Typography>
                {error?.stack && (
                  <Typography variant="caption" component="pre" sx={{ whiteSpace: 'pre-wrap', display: 'block', mt: 1, color: 'text.secondary', fontSize: '0.7rem' }}>
                    {error.stack}
                  </Typography>
                )}
                {errorInfo?.componentStack && (
                  <Typography variant="caption" component="pre" sx={{ whiteSpace: 'pre-wrap', display: 'block', mt: 1, color: 'text.secondary', fontSize: '0.7rem' }}>
                    {errorInfo.componentStack}
                  </Typography>
                )}
              </Alert>

              <Box>
                <Button variant="contained" onClick={this.handleReload}>
                  再読み込み
                </Button>
              </Box>
            </Stack>
          </Paper>
        </Box>
      );
    }

    return this.props.children;
  }
}
