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
  const [allResidentsData, setAllResidentsData] = useState<Map<string, any>>(new Map());
  const [isFetchingAll, setIsFetchingAll] = useState(false);
  const [calcResults, setCalcResults] = useState<CalcResponse[]>([]);

  const { data: ghMetaData, isLoading: isLoadingMeta, error: metaError } = useGhMeta();

  // Fetch residents for all GH codes (including _ex units)
  const fetchAllResidents = async () => {
    if (!ghMetaData || ghMetaData.facilities.length === 0) return;

    setIsFetchingAll(true);
    const newAllResidentsData = new Map();

    try {
      // Fetch data for all GH codes (including _ex units)
      for (const facility of ghMetaData.facilities) {
        const ghCode = facility.id;
        const API_BASE = import.meta.env.VITE_API_BASE_URL;
        const USE_MOCK = import.meta.env.VITE_USE_MOCK === 'true';

        if (USE_MOCK) {
          continue; // Skip mock for now
        }

        if (!API_BASE) {
          throw new Error('API設定エラー: VITE_API_BASE_URL環境変数が設定されていません。');
        }

        const url = `${API_BASE}?route=api/residents&ghCode=${ghCode}&year=${calcYear}&month=${calcMonth}`;
        const response = await fetch(url);

        if (response.ok) {
          const data = await response.json();
          if (!data.error) {
            newAllResidentsData.set(ghCode, data);
          }
        }
      }

      setAllResidentsData(newAllResidentsData);
    } catch (error) {
      console.error('Failed to fetch residents:', error);
    } finally {
      setIsFetchingAll(false);
    }
  };

  useEffect(() => {
    if (allResidentsData.size > 0 && ghMetaData) {
      const newFacilityRows: Record<string, TableRow[]> = {};
      const prevMonthDays = allResidentsData.values().next().value?.prevMonthDays || 31;

      ghMetaData.facilities.forEach((facility) => {
        facility.units?.forEach((unit, unitIndex) => {
          const key = `${facility.id}-${unitIndex}`;
          // Use the facility's own GH code (not the base code)
          const residentsForGh = allResidentsData.get(facility.id);

          if (residentsForGh && residentsForGh.residents.length > 0) {
            // Filter residents by unitName matching (完全一致で比較)
            const matchingResidents = residentsForGh.residents.filter((r: any) => {
              const residentUnitName = r.unitName || '';
              const currentUnitName = unit.unitName || '';

              return residentUnitName === currentUnitName;
            });

            if (matchingResidents.length > 0) {
              newFacilityRows[key] = matchingResidents;
            } else {
              newFacilityRows[key] = [
                { room: '', name: '', kubun: '1以下', change: '', days: String(prevMonthDays) }
              ];
            }
          } else {
            newFacilityRows[key] = [
              { room: '', name: '', kubun: '1以下', change: '', days: String(prevMonthDays) }
            ];
          }
        });
      });

      setFacilityRows(newFacilityRows);
      setShowSuccessMessage(true);
    }
  }, [allResidentsData, ghMetaData]);

  useEffect(() => {
    if (ghMetaData && ghMetaData.facilities.length > 0) {
      fetchAllResidents();
    }
  }, [calcYear, calcMonth, ghMetaData]);

  const prevMonthLastDay = new Date(calcYear, calcMonth - 1, 0);
  const prevDays = prevMonthLastDay.getDate();
  const prevMonthLabel = `${prevMonthLastDay.getFullYear()}年${String(prevMonthLastDay.getMonth() + 1).padStart(2, '0')}月`;

  const years = Array.from({ length: 5 }, (_, i) => next.getFullYear() - 1 + i);
  const months = Array.from({ length: 12 }, (_, i) => i + 1);

  // 「確定する」ボタンのクリックハンドラ
  const handleConfirm = async () => {
    if (!ghMetaData) return;

    try {
      setIsFetchingAll(true);
      const API_BASE = import.meta.env.VITE_API_BASE_URL;
      const USE_MOCK = import.meta.env.VITE_USE_MOCK === 'true';

      if (USE_MOCK) {
        setShowResults(true);
        return;
      }

      if (!API_BASE) {
        throw new Error('API設定エラー: VITE_API_BASE_URL環境変数が設定されていません。');
      }

      // 施設ごとにデータを集計してAPI送信
      const promises = ghMetaData.facilities.map(async (facility) => {
        // この施設のユニットごとのinputRowsを集計
        const ghInputRows = Object.entries(facilityRows)
          .filter(([key]) => key.startsWith(facility.id))
          .flatMap(([key, rows]) => {
            const unitIndex = parseInt(key.split('-')[1]);
            const unit = facility.units[unitIndex];
            return rows.map(row => ({
              unitName: unit.unitName || '本館',
              room: row.room || '',
              residentName: row.name || '',
              kubun: row.kubun || '1以下',
              days: parseInt(row.days) || 0,
              changeDate: row.change || ''
            }));
          });

        // APIコール
        const url = `${API_BASE}?route=api/calc`;
        const response = await fetch(url, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            ghCode: facility.id,
            year: calcYear,
            month: calcMonth,
            inputRows: ghInputRows
          })
        });

        if (!response.ok) {
          throw new Error(`API error: ${response.statusText}`);
        }

        return await response.json();
      });

      // 全施設の計算結果を待機
      const results = await Promise.all(promises);
      setCalcResults(results);
      setShowResults(true);

    } catch (error) {
      console.error('Error in handleConfirm:', error);
      alert('計算処理中にエラーが発生しました。');
    } finally {
      setIsFetchingAll(false);
    }
  };

  // 「確定する」ボタンのクリックハンドラ
  const handleConfirm = async () => {
    try {
      setIsLoading(true);

      // 施設ごとにデータを集計してAPI送信
      const promises = ghList.map(async (gh) => {
        // この施設のinputRowsを集計
        const ghInputRows = facilityRows
          .filter(row => row.ghCode === gh.ghCode)
          .map(row => ({
            unitName: row.unitName || '本館',  // ユニット名が未指定の場合は本館
            room: row.room || '',
            residentName: row.residentName || '',
            kubun: row.kubun || '1以下',
            days: row.days || 0,
            changeDate: row.changeDate || ''
          }));

        // APIコール
        return await apiClient.fetchCalc(
          gh.ghCode,
          targetDate.year,
          targetDate.month,
          ghInputRows
        );
      });

      // 全施設の計算結果を待機
      const results = await Promise.all(promises);
      setCalcResults(results);
      setShowResults(true);

    } catch (error) {
      console.error('Error in handleConfirm:', error);
      alert('計算処理中にエラーが発生しました。');
    } finally {
      setIsLoading(false);
    }
  };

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
                startIcon={isFetchingAll ? <RefreshIcon className="animate-spin" /> : <RefreshIcon />}
                onClick={() => fetchAllResidents()}
                disabled={isFetchingAll}
                size="large"
              >
                {isFetchingAll ? '読み込み中...' : 'データ読み込み'}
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
                  確定後、人員配置時間が計算され、「スプレッドシートに保存」ボタンで利用実績を保存できます
                </Typography>
              </Box>
              <Button
                variant="contained"
                startIcon={<CalculateIcon />}
                onClick={handleConfirm}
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
