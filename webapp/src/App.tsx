import { useState, useEffect } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  ThemeProvider,
  createTheme,
  CssBaseline,
  AppBar,
  Toolbar,
  Typography,
  Container,
  Box,
  MenuItem,
  Select,
  FormControl,
  InputLabel,
  Button,
  Alert,
  Snackbar,
  Paper,
  Stack
} from '@mui/material';
import type { SelectChangeEvent } from '@mui/material/Select';
import {
  Groups as GroupsIcon,
  Refresh as RefreshIcon,
  Calculate as CalculateIcon
} from '@mui/icons-material';
import { FacilityTable } from './components/FacilityTable';
import { StaffingResult } from './components/StaffingResult';
import { useGhMeta } from './hooks/useGhMeta';
import { useResidents } from './hooks/useResidents';

const queryClient = new QueryClient();

// Material Design 3 テーマ
const theme = createTheme({
  palette: {
    mode: 'light',
    primary: {
      main: '#1976d2', // Google Blueに近い色
    },
    secondary: {
      main: '#dc004e',
    },
    background: {
      default: '#f5f5f5',
      paper: '#ffffff',
    },
  },
  typography: {
    fontFamily: [
      '-apple-system',
      'BlinkMacSystemFont',
      '"Segoe UI"',
      'Roboto',
      '"Helvetica Neue"',
      'Arial',
      'sans-serif',
    ].join(','),
  },
  components: {
    MuiButton: {
      styleOverrides: {
        root: {
          textTransform: 'none',
          borderRadius: 8,
        },
      },
    },
    MuiPaper: {
      styleOverrides: {
        root: {
          borderRadius: 12,
        },
      },
    },
    MuiAppBar: {
      styleOverrides: {
        root: {
          borderRadius: 0,
        },
      },
    },
  },
});

interface TableRow {
  room: number | string;
  name: string;
  kubun: string;
  change: string;
  days: string;
}

function AppContent() {
  const now = new Date();
  const next = new Date(now.getFullYear(), now.getMonth() + 1, 1);
  const [calcYear, setCalcYear] = useState(next.getFullYear());
  const [calcMonth, setCalcMonth] = useState(next.getMonth() + 1);
  const [facilityRows, setFacilityRows] = useState<Record<string, TableRow[]>>({});
  const [showSuccessMessage, setShowSuccessMessage] = useState(false);
  const [showResults, setShowResults] = useState(false);

  const { data: ghMetaData, isLoading: isLoadingMeta, error: metaError } = useGhMeta();

  const firstFacilityId = ghMetaData?.facilities?.[0]?.id || '';

  const { data: residentsData, refetch: refetchResidents, isFetching: isFetchingResidents } = useResidents(
    firstFacilityId,
    calcYear,
    calcMonth
  );

  useEffect(() => {
    if (residentsData && ghMetaData) {
      const newFacilityRows: Record<string, TableRow[]> = {};

      ghMetaData.facilities.forEach((facility) => {
        facility.units?.forEach((_unit, unitIndex) => {
          const key = `${facility.id}-${unitIndex}`;

          if (facility.id === residentsData.ghId && residentsData.residents.length > 0) {
            newFacilityRows[key] = residentsData.residents;
          } else {
            newFacilityRows[key] = [
              { room: '', name: '', kubun: '1以下', change: '', days: String(residentsData?.prevMonthDays || 31) }
            ];
          }
        });
      });

      setFacilityRows(newFacilityRows);
      setShowSuccessMessage(true);
    }
  }, [residentsData, ghMetaData]);

  useEffect(() => {
    if (firstFacilityId) {
      refetchResidents();
    }
  }, [calcYear, calcMonth, firstFacilityId]);

  const prevMonthLastDay = new Date(calcYear, calcMonth - 1, 0);
  const prevDays = prevMonthLastDay.getDate();
  const prevMonthLabel = `${prevMonthLastDay.getFullYear()}年${String(prevMonthLastDay.getMonth() + 1).padStart(2, '0')}月`;

  const years = Array.from({ length: 5 }, (_, i) => next.getFullYear() - 1 + i);
  const months = Array.from({ length: 12 }, (_, i) => i + 1);

  if (isLoadingMeta) {
    return (
      <Box display="flex" justifyContent="center" alignItems="center" minHeight="100vh" bgcolor="background.default">
        <Stack spacing={2} alignItems="center">
          <RefreshIcon sx={{ fontSize: 48, color: 'primary.main', animation: 'spin 1s linear infinite' }} />
          <Typography variant="body1" color="text.secondary">読み込み中...</Typography>
        </Stack>
      </Box>
    );
  }

  if (metaError) {
    return (
      <Box display="flex" justifyContent="center" alignItems="center" minHeight="100vh" bgcolor="background.default" p={3}>
        <Alert severity="error" sx={{ maxWidth: 'md' }}>
          <Typography variant="h6" gutterBottom>エラーが発生しました</Typography>
          <Typography variant="body2">
            {metaError instanceof Error ? metaError.message : '施設情報の取得に失敗しました'}
          </Typography>
        </Alert>
      </Box>
    );
  }

  const facilities = ghMetaData?.facilities || [];

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', minHeight: '100vh', bgcolor: 'background.default' }}>
      {/* ヘッダー */}
      <AppBar position="sticky" elevation={0} sx={{ borderBottom: 1, borderColor: 'divider' }}>
        <Toolbar>
          <GroupsIcon sx={{ mr: 2 }} />
          <Box sx={{ flexGrow: 1 }}>
            <Typography variant="h6" component="div">
              人員配置計算システム
            </Typography>
            <Typography variant="caption" color="inherit" sx={{ opacity: 0.7 }}>
              ONE GROUP HOME
            </Typography>
          </Box>

          {/* 年月セレクター */}
          <Stack direction="row" spacing={1.5}>
            <FormControl size="small" sx={{ minWidth: 100 }}>
              <InputLabel>年</InputLabel>
              <Select
                value={calcYear}
                label="年"
                onChange={(e: SelectChangeEvent<number>) => setCalcYear(Number(e.target.value))}
                sx={{ bgcolor: 'white' }}
              >
                {years.map((y) => (
                  <MenuItem key={y} value={y}>{y}年</MenuItem>
                ))}
              </Select>
            </FormControl>
            <FormControl size="small" sx={{ minWidth: 80 }}>
              <InputLabel>月</InputLabel>
              <Select
                value={calcMonth}
                label="月"
                onChange={(e: SelectChangeEvent<number>) => setCalcMonth(Number(e.target.value))}
                sx={{ bgcolor: 'white' }}
              >
                {months.map((m) => (
                  <MenuItem key={m} value={m}>{m}月</MenuItem>
                ))}
              </Select>
            </FormControl>
          </Stack>
        </Toolbar>
      </AppBar>

      {/* メインコンテンツ */}
      <Container maxWidth="xl" sx={{ py: 4, flexGrow: 1 }}>
        <Stack spacing={3}>
          {/* GH一覧表示 */}
          {facilities.length > 1 && (
            <Paper elevation={0} sx={{ p: 2, border: 1, borderColor: 'divider', bgcolor: 'grey.50' }}>
              <Typography variant="subtitle2" gutterBottom sx={{ fontWeight: 600, mb: 1.5 }}>
                グループホーム一覧
              </Typography>
              <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
                {facilities.map((facility) => (
                  <Box
                    key={facility.id}
                    sx={{
                      px: 2,
                      py: 0.75,
                      borderRadius: 1,
                      bgcolor: 'white',
                      border: 1,
                      borderColor: 'divider',
                      mb: 1
                    }}
                  >
                    <Typography variant="body2" color="text.primary">
                      {facility.name}
                    </Typography>
                  </Box>
                ))}
              </Stack>
            </Paper>
          )}

          {/* 利用者マスタ連携カード */}
          <Paper elevation={0} sx={{ p: 3, border: 1, borderColor: 'divider' }}>
            <Stack direction="row" justifyContent="space-between" alignItems="center">
              <Box>
                <Typography variant="h6" gutterBottom>利用者マスタ連携</Typography>
                <Typography variant="body2" color="text.secondary">
                  スプレッドシートから最新の利用者データを読み込みます
                </Typography>
              </Box>
              <Button
                variant="contained"
                startIcon={isFetchingResidents ? <RefreshIcon className="animate-spin" /> : <RefreshIcon />}
                onClick={() => refetchResidents()}
                disabled={isFetchingResidents}
                size="large"
              >
                {isFetchingResidents ? '読み込み中...' : 'データ読み込み'}
              </Button>
            </Stack>
          </Paper>

          {/* 施設テーブル */}
          {facilities.map((facility) => {
            const units = facility.units || [];

            return units.map((unit, unitIndex) => {
              const key = `${facility.id}-${unitIndex}`;
              const meta = [
                `開所日 ${facility.openingDate}`,
                `定員 ${unit.capacity}名`
              ];

              const rows = facilityRows[key] || [
                { room: '', name: '', kubun: '1以下', change: '', days: String(prevDays) },
              ];

              return (
                <FacilityTable
                  key={key}
                  title={unit.unitName || facility.name}
                  meta={meta}
                  initialRows={rows}
                  prevDays={prevDays}
                  prevMonthLabel={prevMonthLabel}
                  roomOptions={unit.roomNumbers}
                  onChange={(newRows) => {
                    setFacilityRows(prev => ({
                      ...prev,
                      [key]: newRows
                    }));
                  }}
                />
              );
            });
          })}

          {/* 確定ボタン */}
          <Paper elevation={0} sx={{ p: 3, border: 1, borderColor: 'divider' }}>
            <Stack direction="row" justifyContent="space-between" alignItems="center">
              <Box>
                <Typography variant="h6" gutterBottom>データ入力が完了したら、確定ボタンを押してください</Typography>
                <Typography variant="body2" color="text.secondary">
                  確定後、人員配置時間が自動計算されます
                </Typography>
              </Box>
              <Button
                variant="contained"
                startIcon={<CalculateIcon />}
                onClick={() => setShowResults(true)}
                size="large"
                color="primary"
              >
                確定する
              </Button>
            </Stack>
          </Paper>

          {/* 計算結果 */}
          {showResults && facilities.map((facility) => {
            const units = facility.units || [];

            return units.map((_unit, unitIndex) => {
              const key = `${facility.id}-${unitIndex}`;
              const rows = facilityRows[key] || [];

              if (rows.length === 0) return null;

              return (
                <StaffingResult
                  key={`result-${key}`}
                  rows={rows}
                  prevMonthDays={prevDays}
                  prevMonthLabel={prevMonthLabel}
                  ghId={facility.id}
                  targetYear={calcYear}
                  targetMonth={calcMonth}
                  spreadsheetUrl={ghMetaData?.spreadsheetUrl}
                  spreadsheetName={ghMetaData?.spreadsheetName}
                />
              );
            });
          })}
        </Stack>
      </Container>

      {/* 成功通知 */}
      <Snackbar
        open={showSuccessMessage}
        autoHideDuration={3000}
        onClose={() => setShowSuccessMessage(false)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
      >
        <Alert onClose={() => setShowSuccessMessage(false)} severity="success" sx={{ width: '100%' }}>
          利用者データを読み込みました
        </Alert>
      </Snackbar>

      {/* アニメーション */}
      <style>{`
        @keyframes spin {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }
        .animate-spin {
          animation: spin 1s linear infinite;
        }
      `}</style>
    </Box>
  );
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider theme={theme}>
        <CssBaseline />
        <AppContent />
      </ThemeProvider>
    </QueryClientProvider>
  );
}
