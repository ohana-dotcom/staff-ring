import { useState, useEffect, useCallback } from 'react';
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
  Stack,
  CircularProgress,
  Collapse,
  IconButton,
  Chip
} from '@mui/material';
import type { SelectChangeEvent } from '@mui/material/Select';
import {
  Groups as GroupsIcon,
  Refresh as RefreshIcon,
  Calculate as CalculateIcon,
  CheckCircle as CheckCircleIcon,
  ExpandMore as ExpandMoreIcon,
  History as HistoryIcon,
  Home as HomeIcon
} from '@mui/icons-material';
import { FacilityTable } from './components/FacilityTable';
import { StaffingResult } from './components/StaffingResult';
import { SaveConfirmation } from './components/SaveConfirmation';
import { useGhMeta } from './hooks/useGhMeta';
import { apiClient } from './lib/api';
import type { CalcResponse, HistoricalResult } from './types/api';

const queryClient = new QueryClient();

// 計算パターンのラベルマッピング
const PATTERN_LABELS: Record<number, string> = {
  1: '開所から半年以内（定員×0.9）',
  2: '直近6か月実績',
  3: '直近12か月実績',
  4: '前年度確定値',
  5: '減少後3か月平均'
};

// Material Design 3 テーマ
const theme = createTheme({
  palette: {
    mode: 'light',
    primary: {
      main: '#1976d2',
      light: '#42a5f5',
      dark: '#1565c0',
    },
    secondary: {
      main: '#dc004e',
    },
    success: {
      main: '#2e7d32',
    },
    info: {
      main: '#0288d1',
    },
    warning: {
      main: '#f57c00',
    },
    background: {
      default: '#fafafa',
      paper: '#ffffff',
    },
    divider: 'rgba(0, 0, 0, 0.12)',
  },
  typography: {
    fontFamily: [
      'Roboto',
      '"Noto Sans JP"',
      '-apple-system',
      'BlinkMacSystemFont',
      '"Segoe UI"',
      '"Helvetica Neue"',
      'Arial',
      'sans-serif',
    ].join(','),
    h6: {
      fontWeight: 600,
    },
    subtitle1: {
      fontWeight: 600,
    },
    subtitle2: {
      fontWeight: 600,
    },
    button: {
      fontWeight: 600,
    },
  },
  shape: {
    borderRadius: 4,
  },
  components: {
    MuiButton: {
      styleOverrides: {
        root: {
          textTransform: 'none',
          borderRadius: 4,
        },
      },
    },
    MuiPaper: {
      styleOverrides: {
        root: {
          borderRadius: 4,
        },
      },
    },
    MuiCard: {
      styleOverrides: {
        root: {
          borderRadius: 4,
        },
      },
    },
    MuiChip: {
      styleOverrides: {
        root: {
          borderRadius: 4,
          fontWeight: 600,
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

interface SavedUnitData {
  unitName: string;
  ghCode: string;
  isAdditional: boolean;  // 後方互換性のため残す
  additionalNumber: number;  // 0=本館, 1-9=追加1〜追加9
  byKubun: {
    '1以下': number;
    '2': number;
    '3': number;
    '4': number;
    '5': number;
    '6': number;
  };
  total: number;
}

/**
 * 計算パターン文字列（数字のみ、例: "4"）をラベル付き文字列に変換
 * @param patternStr - "4" 形式の文字列（パターン番号のみ）
 * @returns "パターン4 (前年度確定値)" 形式の文字列
 */
function formatCalculationPattern(patternStr: string | null | undefined): string {
  if (!patternStr || patternStr.trim() === '') {
    return '';
  }

  // 数字のみの場合（例: "4"）
  const patternNumber = parseInt(patternStr.trim());

  if (isNaN(patternNumber) || !PATTERN_LABELS[patternNumber]) {
    return patternStr; // パースできない場合はそのまま返す
  }

  const label = PATTERN_LABELS[patternNumber];
  return `パターン${patternNumber} (${label})`;
}

// 保存結果カードコンポーネント
function SavedResultCard({ snapshot, average }: {
  snapshot: {
    ghName: string;
    sewaninTotal: number;
    seikatsuTotal: number;
    kasanTotal: number;
    sewaninKasan: number;
    seikatsuKasan: number;
    hasAdditional: boolean;
    calculationPattern?: string | null;  // 計算パターン情報
    monthlyStaffHours?: {
      weekdaysInMonth: number;
      totalMonthlyHours: number;
      sewanin: number;
      seikatsu: number;
      kasanTotal: number;
      sewaninKasan: number;
      seikatsuKasan: number;
    };
    units?: Array<{
      unitName: string;
      isAdditional: boolean;  // 後方互換性のため残す
      additionalNumber?: number;  // 0=本館, 1-9=追加1〜追加9
      sewaninTotal: number;
      seikatsuTotal: number;
      kasanTotal: number;
      sewaninKasan: number;
      seikatsuKasan: number;
      monthlyStaffHours?: {
        sewanin: number;
        seikatsu: number;
        kasanTotal: number;
        sewaninKasan: number;
        seikatsuKasan: number;
      };
      average?: Average;  // ユニット別の平均データ
      calculationPattern?: string | null;  // 計算パターン情報
    }>;
  };
  average?: Average;  // 建物全体の平均データ（追加がない場合のみ使用）
}) {
  const [expanded, setExpanded] = useState(false);

  // 計算式を生成（実際のスプレッドシート値を使用）
  const formulas = average ? {
    // 世話人: 平均利用人数 ÷ 6 × 40 = 実際の値
    sewanin: `${average.total.toFixed(1)}人 ÷ 6 × 40 = ${Math.ceil(snapshot.sewaninTotal - snapshot.sewaninKasan)}時間`,
    // 生活支援員: (区分3÷9 + 区分4÷6 + 区分5÷4 + 区分6÷2.5) × 40 = 実際の値
    seikatsu: (() => {
      const parts = [];
      if (average.byKubun['3'] > 0) parts.push(`区分3: ${average.byKubun['3'].toFixed(1)}人 ÷ 9`);
      if (average.byKubun['4'] > 0) parts.push(`区分4: ${average.byKubun['4'].toFixed(1)}人 ÷ 6`);
      if (average.byKubun['5'] > 0) parts.push(`区分5: ${average.byKubun['5'].toFixed(1)}人 ÷ 4`);
      if (average.byKubun['6'] > 0) parts.push(`区分6: ${average.byKubun['6'].toFixed(1)}人 ÷ 2.5`);
      const actualValue = Math.ceil(snapshot.seikatsuTotal - snapshot.seikatsuKasan);
      return parts.length > 0 ? `(${parts.join(' + ')}) × 40 = ${actualValue}時間` : '0時間';
    })(),
    // 加算: 平均利用人数 ÷ 12 × 40 = 実際の値
    kasan: `${average.total.toFixed(1)}人 ÷ 12 × 40 = ${Math.ceil(snapshot.kasanTotal)}時間`
  } : null;

  return (
    <Paper elevation={0} sx={{ border: 1, borderColor: 'divider', overflow: 'hidden' }}>
      <Box sx={{ p: 2 }}>
        {/* メインヘッダー（追加がある場合はクリック可能） */}
        {snapshot.hasAdditional ? (
          <Box
            onClick={() => setExpanded(!expanded)}
            sx={{
              display: 'flex',
              alignItems: 'center',
              cursor: 'pointer',
              '&:hover': { bgcolor: 'action.hover' },
              p: 1,
              m: -1,
              borderRadius: 1
            }}
          >
            <IconButton
              size="small"
              sx={{
                transform: expanded ? 'rotate(180deg)' : 'rotate(0deg)',
                transition: 'transform 0.3s'
              }}
            >
              <ExpandMoreIcon />
            </IconButton>
            <Typography variant="h6" sx={{ fontWeight: 600, ml: 1, flexGrow: 1 }}>
              {snapshot.ghName}
            </Typography>
          </Box>
        ) : (
          <Typography variant="h6" sx={{ fontWeight: 600, mb: 1 }}>
            {snapshot.ghName}
          </Typography>
        )}

        {/* 計算パターン情報（追加がない場合のみ、建物名の下に表示） */}
        {!snapshot.hasAdditional && snapshot.calculationPattern && (
          <Box sx={{ mb: 1 }}>
            <Chip
              label={formatCalculationPattern(snapshot.calculationPattern)}
              size="small"
              color="info"
              sx={{ fontSize: '0.75rem' }}
            />
          </Box>
        )}

        {/* 週の配置時間 */}
        <Box sx={{ mt: 2 }}>
          <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 600, display: 'block', mb: 0.5 }}>
            週の配置時間
          </Typography>
          <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 1.5, textAlign: 'center' }}>
            {/* 1行目: ラベル */}
            <Typography variant="body2" color="text.secondary">世話人</Typography>
            <Typography variant="body2" color="text.secondary">生活支援員</Typography>
            <Typography variant="body2" color="text.secondary">加算時間</Typography>

            {/* 2行目: 値 */}
            <Typography variant="body1" sx={{ fontWeight: 600 }}>
              {Math.ceil(snapshot.sewaninTotal)}({Math.ceil(snapshot.sewaninKasan)})h
            </Typography>
            <Typography variant="body1" sx={{ fontWeight: 600 }}>
              {Math.ceil(snapshot.seikatsuTotal)}({Math.ceil(snapshot.seikatsuKasan)})h
            </Typography>
            <Typography variant="body1" sx={{ fontWeight: 600 }}>
              {Math.ceil(snapshot.kasanTotal)}h
            </Typography>

            {/* 3行目: 計算式（averageがあり、かつ追加がない場合のみ） */}
            {formulas && !snapshot.hasAdditional && (
              <>
                <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.7rem', mt: 0.5 }}>
                  {formulas.sewanin}
                </Typography>
                <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.7rem', mt: 0.5 }}>
                  {formulas.seikatsu}
                </Typography>
                <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.7rem', mt: 0.5 }}>
                  {formulas.kasan}
                </Typography>
              </>
            )}
          </Box>
        </Box>

        {/* 月の配置時間 */}
        {snapshot.monthlyStaffHours && (
          <Box sx={{ mt: 2, pt: 2, borderTop: 1, borderColor: 'divider' }}>
            <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 600, display: 'block', mb: 0.5 }}>
              月の配置時間
            </Typography>
            <Typography variant="caption" color="text.secondary" display="block" textAlign="center" sx={{ mb: 1 }}>
              平日 {snapshot.monthlyStaffHours.weekdaysInMonth}日 × 8時間 = {Math.ceil(snapshot.monthlyStaffHours.totalMonthlyHours)}時間
            </Typography>
            <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 1.5, textAlign: 'center' }}>
              {/* 1行目: ラベル */}
              <Typography variant="body2" color="text.secondary">世話人</Typography>
              <Typography variant="body2" color="text.secondary">生活支援員</Typography>
              <Typography variant="body2" color="text.secondary">加算時間</Typography>

              {/* 2行目: 値 */}
              <Typography variant="body1" sx={{ fontWeight: 600 }}>
                {Math.ceil(snapshot.monthlyStaffHours.sewanin)}({Math.ceil(snapshot.monthlyStaffHours.sewaninKasan)})h
              </Typography>
              <Typography variant="body1" sx={{ fontWeight: 600 }}>
                {Math.ceil(snapshot.monthlyStaffHours.seikatsu)}({Math.ceil(snapshot.monthlyStaffHours.seikatsuKasan)})h
              </Typography>
              <Typography variant="body1" sx={{ fontWeight: 600 }}>
                {Math.ceil(snapshot.monthlyStaffHours.kasanTotal)}h
              </Typography>

              {/* 3行目: 計算式（averageがあり、かつ追加がない場合のみ） */}
              {formulas && average && !snapshot.hasAdditional && (
                <>
                  <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.7rem', mt: 0.5 }}>
                    {average.total.toFixed(1)}人 ÷ 6 × 8 × {snapshot.monthlyStaffHours.weekdaysInMonth}日 = {Math.ceil(snapshot.monthlyStaffHours.sewanin - snapshot.monthlyStaffHours.sewaninKasan)}時間
                  </Typography>
                  <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.7rem', mt: 0.5 }}>
                    {(() => {
                      const parts = [];
                      if (average.byKubun['3'] > 0) parts.push(`区分3: ${average.byKubun['3'].toFixed(1)}人 ÷ 9`);
                      if (average.byKubun['4'] > 0) parts.push(`区分4: ${average.byKubun['4'].toFixed(1)}人 ÷ 6`);
                      if (average.byKubun['5'] > 0) parts.push(`区分5: ${average.byKubun['5'].toFixed(1)}人 ÷ 4`);
                      if (average.byKubun['6'] > 0) parts.push(`区分6: ${average.byKubun['6'].toFixed(1)}人 ÷ 2.5`);
                      const actualValue = Math.ceil(snapshot.monthlyStaffHours.seikatsu - snapshot.monthlyStaffHours.seikatsuKasan);
                      return parts.length > 0 ? `(${parts.join(' + ')}) × 8 × ${snapshot.monthlyStaffHours.weekdaysInMonth}日 = ${actualValue}時間` : '0時間';
                    })()}
                  </Typography>
                  <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.7rem', mt: 0.5 }}>
                    {average.total.toFixed(1)}人 ÷ 12 × 8 × {snapshot.monthlyStaffHours.weekdaysInMonth}日 = {Math.ceil(snapshot.monthlyStaffHours.kasanTotal)}時間
                  </Typography>
                </>
              )}
            </Box>
          </Box>
        )}

        {/* ユニット別詳細（追加がある場合のみ） */}
        {snapshot.hasAdditional && snapshot.units && (
          <Collapse in={expanded}>
            <Box sx={{ mt: 2, pt: 2, borderTop: 1, borderColor: 'divider' }}>
              <Typography variant="subtitle2" sx={{ fontWeight: 600, mb: 1.5 }}>
                ユニット別詳細:
              </Typography>
              <Stack spacing={2}>
                {snapshot.units.map((unit, index) => {
                  // ユニット名の表示（追加番号を含む）
                  const displayLabel = unit.additionalNumber && unit.additionalNumber > 0
                    ? `追加${unit.additionalNumber}`
                    : unit.isAdditional
                      ? '追加'
                      : '本体';

                  return (
                    <Paper key={index} elevation={0} sx={{ p: 1.5, bgcolor: 'grey.50' }}>
                      <Typography variant="body2" sx={{ fontWeight: 600, mb: 0.5 }}>
                        {displayLabel}
                      </Typography>

                      {/* 計算パターン情報 */}
                      {unit.calculationPattern && (
                        <Box sx={{ mb: 1 }}>
                          <Chip
                            label={formatCalculationPattern(unit.calculationPattern)}
                            size="small"
                            color="info"
                            sx={{ fontSize: '0.7rem' }}
                          />
                        </Box>
                      )}

                      {/* 週の配置時間 */}
                      <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.7rem', display: 'block', mb: 0.5 }}>
                        週の配置時間
                      </Typography>
                      <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 1, textAlign: 'center', mb: 1 }}>
                        {/* 1行目: ラベル */}
                        <Typography variant="caption" color="text.secondary">世話人</Typography>
                        <Typography variant="caption" color="text.secondary">生活支援員</Typography>
                        <Typography variant="caption" color="text.secondary">加算時間</Typography>

                        {/* 2行目: 値 */}
                        <Typography variant="caption" sx={{ fontWeight: 600 }}>
                          {Math.ceil(unit.sewaninTotal)}({Math.ceil(unit.sewaninKasan)})h
                        </Typography>
                        <Typography variant="caption" sx={{ fontWeight: 600 }}>
                          {Math.ceil(unit.seikatsuTotal)}({Math.ceil(unit.seikatsuKasan)})h
                        </Typography>
                        <Typography variant="caption" sx={{ fontWeight: 600 }}>
                          {Math.ceil(unit.kasanTotal)}h
                        </Typography>

                        {/* 3行目: 計算式（averageがある場合のみ） */}
                        {unit.average && (() => {
                          const unitFormulas = {
                            sewanin: `${unit.average.total.toFixed(1)}人 ÷ 6 × 40 = ${Math.ceil(unit.sewaninTotal - unit.sewaninKasan)}時間`,
                            seikatsu: (() => {
                              const parts = [];
                              if (unit.average.byKubun['3'] > 0) parts.push(`区分3: ${unit.average.byKubun['3'].toFixed(1)}人 ÷ 9`);
                              if (unit.average.byKubun['4'] > 0) parts.push(`区分4: ${unit.average.byKubun['4'].toFixed(1)}人 ÷ 6`);
                              if (unit.average.byKubun['5'] > 0) parts.push(`区分5: ${unit.average.byKubun['5'].toFixed(1)}人 ÷ 4`);
                              if (unit.average.byKubun['6'] > 0) parts.push(`区分6: ${unit.average.byKubun['6'].toFixed(1)}人 ÷ 2.5`);
                              const actualValue = Math.ceil(unit.seikatsuTotal - unit.seikatsuKasan);
                              return parts.length > 0 ? `(${parts.join(' + ')}) × 40 = ${actualValue}時間` : '0時間';
                            })(),
                            kasan: `${unit.average.total.toFixed(1)}人 ÷ 12 × 40 = ${Math.ceil(unit.kasanTotal)}時間`
                          };
                          return (
                            <>
                              <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.65rem', mt: 0.5 }}>
                                {unitFormulas.sewanin}
                              </Typography>
                              <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.65rem', mt: 0.5 }}>
                                {unitFormulas.seikatsu}
                              </Typography>
                              <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.65rem', mt: 0.5 }}>
                                {unitFormulas.kasan}
                              </Typography>
                            </>
                          );
                        })()}
                      </Box>

                      {/* 月の配置時間 */}
                      {unit.monthlyStaffHours && (
                        <>
                          <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.7rem', display: 'block', mb: 0.5, mt: 1, pt: 1, borderTop: 1, borderColor: 'divider' }}>
                            月の配置時間
                          </Typography>
                          <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 1, textAlign: 'center' }}>
                            {/* 1行目: ラベル */}
                            <Typography variant="caption" color="text.secondary">世話人</Typography>
                            <Typography variant="caption" color="text.secondary">生活支援員</Typography>
                            <Typography variant="caption" color="text.secondary">加算時間</Typography>

                            {/* 2行目: 値 */}
                            <Typography variant="caption" sx={{ fontWeight: 600 }}>
                              {Math.ceil(unit.monthlyStaffHours.sewanin)}({Math.ceil(unit.monthlyStaffHours.sewaninKasan)})h
                            </Typography>
                            <Typography variant="caption" sx={{ fontWeight: 600 }}>
                              {Math.ceil(unit.monthlyStaffHours.seikatsu)}({Math.ceil(unit.monthlyStaffHours.seikatsuKasan)})h
                            </Typography>
                            <Typography variant="caption" sx={{ fontWeight: 600 }}>
                              {Math.ceil(unit.monthlyStaffHours.kasanTotal)}h
                            </Typography>

                            {/* 3行目: 計算式（averageがある場合のみ） */}
                            {unit.average && snapshot.monthlyStaffHours && unit.monthlyStaffHours && (() => {
                              const weekdays = snapshot.monthlyStaffHours.weekdaysInMonth;
                              return (
                                <>
                                  <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.65rem', mt: 0.5 }}>
                                    {unit.average.total.toFixed(1)}人 ÷ 6 × 8 × {weekdays}日 = {Math.ceil(unit.monthlyStaffHours.sewanin - unit.monthlyStaffHours.sewaninKasan)}時間
                                  </Typography>
                                  <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.65rem', mt: 0.5 }}>
                                    {(() => {
                                      const parts = [];
                                      if (unit.average.byKubun['3'] > 0) parts.push(`区分3: ${unit.average.byKubun['3'].toFixed(1)}人 ÷ 9`);
                                      if (unit.average.byKubun['4'] > 0) parts.push(`区分4: ${unit.average.byKubun['4'].toFixed(1)}人 ÷ 6`);
                                      if (unit.average.byKubun['5'] > 0) parts.push(`区分5: ${unit.average.byKubun['5'].toFixed(1)}人 ÷ 4`);
                                      if (unit.average.byKubun['6'] > 0) parts.push(`区分6: ${unit.average.byKubun['6'].toFixed(1)}人 ÷ 2.5`);
                                      const actualValue = Math.ceil(unit.monthlyStaffHours.seikatsu - unit.monthlyStaffHours.seikatsuKasan);
                                      return parts.length > 0 ? `(${parts.join(' + ')}) × 8 × ${weekdays}日 = ${actualValue}時間` : '0時間';
                                    })()}
                                  </Typography>
                                  <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.65rem', mt: 0.5 }}>
                                    {unit.average.total.toFixed(1)}人 ÷ 12 × 8 × {weekdays}日 = {Math.ceil(unit.monthlyStaffHours.kasanTotal)}時間
                                  </Typography>
                                </>
                              );
                            })()}
                          </Box>
                        </>
                      )}
                    </Paper>
                  );
                })}
              </Stack>
            </Box>
          </Collapse>
        )}
      </Box>
    </Paper>
  );
}

function AppContent() {
  const now = new Date();
  const next = new Date(now.getFullYear(), now.getMonth() + 1, 1);
  const [calcYear, setCalcYear] = useState(next.getFullYear());
  const [calcMonth, setCalcMonth] = useState(next.getMonth() + 1);
  const [facilityRows, setFacilityRows] = useState<Record<string, TableRow[]>>({});
  const [showSuccessMessage, setShowSuccessMessage] = useState(false);
  const [allResidentsData, setAllResidentsData] = useState<Map<string, any>>(new Map());
  const [isFetchingAll, setIsFetchingAll] = useState(false);

  // 計算結果と状態管理
  const [calcResults, setCalcResults] = useState<Record<string, CalcResponse | null>>({});
  const [isCalculating, setIsCalculating] = useState(false);
  const [calcError, setCalcError] = useState<string | null>(null);
  const [showCalcResults, setShowCalcResults] = useState(false); // 計算結果ページ表示フラグ
  const [sewaninAllocations, setSewaninAllocations] = useState<Record<string, number>>({}); // 各GHごとの加算配分（デフォルト100%＝世話人に全配分）

  // 保存処理と確認画面の状態管理
  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [savedData, setSavedData] = useState<SavedUnitData[] | null>(null);
  const [showSaveConfirmation, setShowSaveConfirmation] = useState(false);

  // 計算結果保存の状態管理
  const [isSaved, setIsSaved] = useState(false);
  const [savedSnapshot, setSavedSnapshot] = useState<Record<string, {
    ghName: string;
    sewaninTotal: number;
    seikatsuTotal: number;
    kasanTotal: number;
    sewaninKasan: number;
    seikatsuKasan: number;
    hasAdditional: boolean;
    monthlyStaffHours?: {
      weekdaysInMonth: number;
      totalMonthlyHours: number;
      sewanin: number;
      seikatsu: number;
      kasanTotal: number;
      sewaninKasan: number;
      seikatsuKasan: number;
    };
    units?: Array<{
      unitName: string;
      isAdditional: boolean;
      sewaninTotal: number;
      seikatsuTotal: number;
      kasanTotal: number;
      sewaninKasan: number;
      seikatsuKasan: number;
      monthlyStaffHours?: {
        sewanin: number;
        seikatsu: number;
        kasanTotal: number;
        sewaninKasan: number;
        seikatsuKasan: number;
      };
    }>;
  }>>({});

  // 過去の記録閲覧の状態管理
  const [viewMode, setViewMode] = useState<'input' | 'calc' | 'historical'>('input');
  const [historicalYear, setHistoricalYear] = useState(calcYear);
  const [historicalMonth, setHistoricalMonth] = useState(calcMonth);
  const [historicalResults, setHistoricalResults] = useState<Record<string, HistoricalResult>>({});
  const [isLoadingHistorical, setIsLoadingHistorical] = useState(false);
  const [historicalError, setHistoricalError] = useState<string | null>(null);

  const { data: ghMetaData, isLoading: isLoadingMeta, error: metaError } = useGhMeta(calcYear, calcMonth);

  // デバッグ: GH metadataの内容を確認
  useEffect(() => {
    if (ghMetaData) {
      console.log('===== GH Metadata =====');
      console.log('Total facilities:', ghMetaData.facilities.length);
      ghMetaData.facilities.forEach((facility, index) => {
        console.log(`[${index}] ${facility.id}: ${facility.name}`);
        console.log(`  - displayName: ${facility.displayName}`);
        console.log(`  - units: ${facility.units?.length || 0}`);
        facility.units?.forEach((unit, uIndex) => {
          console.log(`    [${uIndex}] ${unit.unitName} (additionalNumber: ${unit.additionalNumber}, isAdditional: ${unit.isAdditional})`);
          console.log(`      capacity: ${unit.capacity}, capacityBeforeDecrease: ${unit.capacityBeforeDecrease}`);
          console.log(`      roomNumbers: ${JSON.stringify(unit.roomNumbers)}, roomNumbersBeforeDecrease: ${JSON.stringify(unit.roomNumbersBeforeDecrease)}`);
          console.log(`      hasFutureDecrease: ${unit.hasFutureDecrease}, futureDecreaseDate: ${unit.futureDecreaseDate}`);
          console.log(`      eventType: ${unit.eventType}, decreaseEventDate: ${unit.decreaseEventDate}`);
        });
      });
      console.log('=======================');
    }
  }, [ghMetaData]);

  // 初回ロード時のリセット抑制フラグ
  const [isInitialLoad, setIsInitialLoad] = useState(true);

  // Fetch residents for all GH codes (including _ex units)
  const fetchAllResidents = useCallback(async () => {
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
  }, [ghMetaData, calcYear, calcMonth]);

  // 計算月が変更されたときに利用者データをリセット（再取得はボタン操作で行う）
  useEffect(() => {
    // 初回ロード時はスキップ
    if (isInitialLoad) {
      setIsInitialLoad(false);
      return;
    }

    // 計算月が変更されたら、利用者データをリセット
    console.log('計算月が変更されました。利用者データをリセットします。');
    setFacilityRows({}); // データをクリア
    setAllResidentsData(new Map()); // 既存データをクリア
    setShowSaveConfirmation(false); // 保存確認画面をリセット
    setSavedData(null); // 保存データをクリア
  }, [calcYear, calcMonth, isInitialLoad]);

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

            // 入居者がいる部屋番号を取得
            const occupiedRooms = new Set(matchingResidents.map((r: any) => String(r.room)));

            // ユニットの全部屋番号を取得し、空室も含めて行を作成
            const allRoomNumbers = unit.roomNumbers || [];
            const rows: TableRow[] = [];

            // まず入居者がいる行を追加
            matchingResidents.forEach((r: any) => {
              rows.push(r);
            });

            // 空室（入居者がいない部屋）を追加
            allRoomNumbers.forEach((roomNum: string | number) => {
              if (!occupiedRooms.has(String(roomNum))) {
                rows.push({
                  room: String(roomNum),
                  name: '（空室）',
                  kubun: '1以下',
                  change: '',
                  days: '0'
                });
              }
            });

            // 部屋番号でソート（入居者も空室も含めて）
            rows.sort((a, b) => {
              const roomA = String(a.room || '');
              const roomB = String(b.room || '');
              return roomA.localeCompare(roomB, 'ja', { numeric: true });
            });

            if (rows.length > 0) {
              newFacilityRows[key] = rows;
            } else {
              newFacilityRows[key] = [
                { room: '', name: '', kubun: '1以下', change: '', days: String(prevMonthDays) }
              ];
            }
          } else {
            // 入居者データがない場合、全部屋を空室として表示
            const allRoomNumbers = unit.roomNumbers || [];
            if (allRoomNumbers.length > 0) {
              newFacilityRows[key] = allRoomNumbers.map((roomNum: string | number) => ({
                room: String(roomNum),
                name: '（空室）',
                kubun: '1以下',
                change: '',
                days: '0'
              }));
            } else {
              newFacilityRows[key] = [
                { room: '', name: '', kubun: '1以下', change: '', days: String(prevMonthDays) }
              ];
            }
          }
        });
      });

      setFacilityRows(newFacilityRows);
      setShowSuccessMessage(true);
    }
  }, [allResidentsData, ghMetaData]);

  const prevMonthLastDay = new Date(calcYear, calcMonth - 1, 0);
  const prevDays = prevMonthLastDay.getDate();
  const prevMonthLabel = `${prevMonthLastDay.getFullYear()}年${String(prevMonthLastDay.getMonth() + 1).padStart(2, '0')}月`;

  // 前2年 + 今年 + 後3年 = 6年分
  const years = Array.from({ length: 6 }, (_, i) => next.getFullYear() - 2 + i);
  const months = Array.from({ length: 12 }, (_, i) => i + 1);

  // 「確定する」ボタンのクリックハンドラ（保存処理）
  const handleConfirm = async () => {
    if (!ghMetaData) return;

    setIsSaving(true);
    setSaveError(null);
    setSavedData(null);

    try {
      const savedUnitsData: SavedUnitData[] = [];

      // 各施設・ユニットのデータを保存
      for (const facility of ghMetaData.facilities) {
        for (let unitIndex = 0; unitIndex < (facility.units || []).length; unitIndex++) {
          const unit = facility.units![unitIndex];
          const key = `${facility.id}-${unitIndex}`;
          const rows = facilityRows[key] || [];

          // 区分別延べ日数を集計
          const byKubun = {
            '1以下': 0,
            '2': 0,
            '3': 0,
            '4': 0,
            '5': 0,
            '6': 0
          };

          rows
            .filter(row => row.name) // 名前が入力されている行のみを対象
            .forEach(row => {
              const kubun = row.kubun as keyof typeof byKubun;
              const days = Number(row.days) || 0;
              byKubun[kubun] += days;
            });

          const total = Object.values(byKubun).reduce((sum, val) => sum + val, 0);

          // 保存データを作成
          savedUnitsData.push({
            unitName: unit.unitName,
            ghCode: facility.id,
            isAdditional: unit.name?.includes('（追加）') || unit.name?.includes('(追加)') || false,
            byKubun,
            total
          });

          // APIで保存（前月のデータとして保存）
          const prevMonthDate = new Date(calcYear, calcMonth - 2, 1);
          const prevYear = prevMonthDate.getFullYear();
          const prevMonth = prevMonthDate.getMonth() + 1;

          await apiClient.saveResults({
            ghId: facility.id,
            targetYear: prevYear,
            targetMonth: prevMonth,
            results: {
              average: {
                byKubun,
                total
              },
              staffHours: {
                sewanin: 0, // 保存時点では未計算
                seikatsu: 0,
                kasanTotal: 0
              }
            }
          });
        }
      }

      setSavedData(savedUnitsData);
      setShowSaveConfirmation(true);

    } catch (error) {
      console.error('Save failed:', error);
      setSaveError(error instanceof Error ? error.message : '保存中にエラーが発生しました。');
    } finally {
      setIsSaving(false);
    }
  };

  // 計算処理のハンドラ
  const handleCalculate = async () => {
    if (!ghMetaData) return;

    console.log('handleCalculate started');
    setIsCalculating(true);
    setCalcError(null);
    setShowSaveConfirmation(false); // 確認画面を閉じる

    try {
      const results: Record<string, CalcResponse> = {};

      // 計算対象月の翌月1日（＝計算対象月末日の翌日）
      const nextMonthFirstDay = new Date(calcYear, calcMonth, 1);

      // 開所日が計算対象月末日以前の施設のみを対象にする
      const targetFacilities = ghMetaData.facilities.filter(f => {
        if (!f.openingDate) return true; // 開所日未設定は対象とする（安全策）
        const openingDate = new Date(f.openingDate);
        return openingDate < nextMonthFirstDay;
      });

      console.log(`Calculation target facilities: ${targetFacilities.map(f => f.id).join(', ')}`);

      const promises = targetFacilities.map(async (facility) => {
        // facilityに属するすべてのユニットの入力行を収集
        const inputRows = (facility.units || []).flatMap((unit, unitIndex) => {
          const key = `${facility.id}-${unitIndex}`;
          const rows = facilityRows[key] || [];
          return rows
            .filter(row => row.name) // 名前が入力されている行のみを対象
            .map(row => ({
              unitName: unit.unitName,
              room: String(row.room),
              residentName: row.name,
              kubun: row.kubun,
              days: Number(row.days),
              changeDate: row.change,
            }));
        });

        console.log(`Calling fetchCalc for ${facility.id} with ${inputRows.length} rows`);
        // 当該施設の計算を実行
        const result = await apiClient.fetchCalc(facility.id, calcYear, calcMonth, inputRows);
        console.log(`fetchCalc completed for ${facility.id}`, result);
        results[facility.id] = result;
      });

      await Promise.all(promises);
      console.log('All calculations completed', results);
      setCalcResults(results);
      setViewMode('calc'); // 計算結果ページを表示

      // ページトップにスクロール
      window.scrollTo({ top: 0, behavior: 'smooth' });

    } catch (error) {
      console.error('Calculation failed:', error);
      setCalcError(error instanceof Error ? error.message : '計算中に不明なエラーが発生しました。');
    } finally {
      setIsCalculating(false);
    }
  };

  // ホームに戻るハンドラ
  const handleHome = () => {
    setShowSaveConfirmation(false);
    setSavedData(null);
    setCalcResults({});
    setCalcError(null);
    setViewMode('input'); // 入力ページに戻る
    setSewaninAllocations({}); // 加算配分をリセット
    setIsSaved(false); // 保存済みフラグをリセット
    setSavedSnapshot({}); // スナップショットをリセット
    setHistoricalResults({}); // 過去データをリセット
    setHistoricalError(null); // 過去データエラーをリセット
    setFacilityRows({}); // 利用者データをクリア
    setAllResidentsData(new Map()); // 読み込んだデータをクリア
    setShowSuccessMessage(false); // 成功メッセージを非表示
  };

  // 計算結果保存ハンドラ
  const handleSaveAllCalculationResults = async () => {
    console.log('=== handleSaveAllCalculationResults started ===');
    if (!ghMetaData) {
      console.log('ghMetaData is null, aborting save');
      return;
    }

    console.log('calcResults:', calcResults);
    console.log('Number of facilities to save:', Object.keys(calcResults).length);

    setIsSaving(true);
    setSaveError(null);

    try {
      const newSnapshot: typeof savedSnapshot = {};

      // 建物単位でグループ化（horie と horie_ex は同じ建物）
      const buildingGroups = new Map<string, { ghCodes: string[], facility: any }>();

      Object.keys(calcResults).forEach(ghCode => {
        const facility = ghMetaData.facilities.find(f => f.id === ghCode);
        if (!facility) return;

        // 建物の基本コード（_ex1〜_ex9を除去）
        const baseCode = ghCode.replace(/_ex[1-9]?$/i, '');

        if (!buildingGroups.has(baseCode)) {
          buildingGroups.set(baseCode, { ghCodes: [], facility });
        } else {
          // すでにグループが存在する場合、本体（_ex1〜_ex9なし）のfacilityを優先
          if (!/_ex[1-9]?$/i.test(ghCode)) {
            buildingGroups.get(baseCode)!.facility = facility;
          }
        }
        buildingGroups.get(baseCode)!.ghCodes.push(ghCode);
      });

      // 各建物単位で処理
      for (const [baseCode, { ghCodes, facility }] of buildingGroups.entries()) {
        // 建物内の全GHの結果を集約
        const allUnits: Array<{
          unitName: string;
          isAdditional: boolean;
          staffHours: { sewanin: number; seikatsu: number; kasanTotal: number };
          ghCode: string;
        }> = [];

        let targetMonth = '';

        ghCodes.forEach(ghCode => {
          const result = calcResults[ghCode];
          if (!result) return;

          if (!targetMonth) targetMonth = result.targetMonth;

          result.unitResults.forEach(unit => {
            allUnits.push({
              unitName: unit.unitName,
              isAdditional: unit.isAdditional,
              staffHours: unit.staffHours,
              ghCode: ghCode
            });
          });
        });

        // 建物全体の合計を計算
        let buildingSewaninTotal = 0;
        let buildingSeikatsuTotal = 0;
        let buildingKasanTotal = 0;

        // 建物全体で使用する加算配分率（最初のGHの値を使用）
        const sewaninAllocation = sewaninAllocations[ghCodes[0]] ?? 100;

        allUnits.forEach(unit => {
          buildingSewaninTotal += unit.staffHours.sewanin || 0;
          buildingSeikatsuTotal += unit.staffHours.seikatsu || 0;
          buildingKasanTotal += unit.staffHours.kasanTotal || 0;
        });

        // 建物全体の加算配分（整数・切り上げ）
        const buildingSewaninKasan = Math.ceil(buildingKasanTotal * sewaninAllocation / 100);
        const buildingSeikatsuKasan = Math.ceil(buildingKasanTotal - buildingSewaninKasan);

        // 建物全体の合計時間（基本時間 + 加算配分）（整数・切り上げ）
        const buildingSewaninFinal = Math.ceil(buildingSewaninTotal + buildingSewaninKasan);
        const buildingSeikatsuFinal = Math.ceil(buildingSeikatsuTotal + buildingSeikatsuKasan);

        // 追加ユニットがあるか判定
        const hasAdditional = allUnits.some(u => u.isAdditional);

        // 建物全体の月の配置時間（最初のGHの結果から取得）
        const firstResult = calcResults[ghCodes[0]];
        const monthlyStaffHours = firstResult?.totalStaffHours.monthlyStaffHours ? {
          weekdaysInMonth: firstResult.totalStaffHours.monthlyStaffHours.weekdaysInMonth,
          totalMonthlyHours: firstResult.totalStaffHours.monthlyStaffHours.totalMonthlyHours,
          sewanin: 0,
          seikatsu: 0,
          kasanTotal: 0,
          sewaninKasan: 0,
          seikatsuKasan: 0
        } : undefined;

        // 建物全体の月の配置時間を集約
        if (monthlyStaffHours) {
          ghCodes.forEach(ghCode => {
            const result = calcResults[ghCode];
            if (result?.totalStaffHours.monthlyStaffHours) {
              monthlyStaffHours.sewanin += result.totalStaffHours.monthlyStaffHours.sewanin || 0;
              monthlyStaffHours.seikatsu += result.totalStaffHours.monthlyStaffHours.seikatsu || 0;
              monthlyStaffHours.kasanTotal += result.totalStaffHours.monthlyStaffHours.kasanTotal || 0;
            }
          });

          // 月の配置時間の加算配分（整数・切り上げ）
          monthlyStaffHours.sewaninKasan = Math.ceil(monthlyStaffHours.kasanTotal * sewaninAllocation / 100);
          monthlyStaffHours.seikatsuKasan = Math.ceil(monthlyStaffHours.kasanTotal - monthlyStaffHours.sewaninKasan);

          // 基本+加算で合計を更新（整数・切り上げ）
          monthlyStaffHours.sewanin = Math.ceil(monthlyStaffHours.sewanin + monthlyStaffHours.sewaninKasan);
          monthlyStaffHours.seikatsu = Math.ceil(monthlyStaffHours.seikatsu + monthlyStaffHours.seikatsuKasan);
        }

        // ユニット別詳細（追加がある場合のみ）
        const units = hasAdditional ? allUnits.map(unit => {
          const unitKasanTotal = unit.staffHours.kasanTotal || 0;
          const unitSewaninKasan = Math.ceil(unitKasanTotal * sewaninAllocation / 100);
          const unitSeikatsuKasan = Math.ceil(unitKasanTotal - unitSewaninKasan);

          // ユニット別の月の配置時間
          const result = calcResults[unit.ghCode];
          const unitResult = result?.unitResults.find(u => u.unitName === unit.unitName);
          const unitMonthly = unitResult?.monthlyStaffHours;
          const unitMonthlyStaffHours = unitMonthly ? {
            sewanin: 0,
            seikatsu: 0,
            kasanTotal: unitMonthly.kasanTotal || 0,
            sewaninKasan: 0,
            seikatsuKasan: 0
          } : undefined;

          if (unitMonthlyStaffHours && unitMonthly) {
            // 月の配置時間の加算配分（整数・切り上げ）
            unitMonthlyStaffHours.sewaninKasan = Math.ceil(unitMonthlyStaffHours.kasanTotal * sewaninAllocation / 100);
            unitMonthlyStaffHours.seikatsuKasan = Math.ceil(unitMonthlyStaffHours.kasanTotal - unitMonthlyStaffHours.sewaninKasan);

            // 基本+加算で合計を計算（整数・切り上げ）
            unitMonthlyStaffHours.sewanin = Math.ceil((unitMonthly.sewanin || 0) + unitMonthlyStaffHours.sewaninKasan);
            unitMonthlyStaffHours.seikatsu = Math.ceil((unitMonthly.seikatsu || 0) + unitMonthlyStaffHours.seikatsuKasan);
          }

          return {
            unitName: unit.unitName,
            isAdditional: unit.isAdditional,
            additionalNumber: unitResult?.additionalNumber || 0,
            sewaninTotal: Math.ceil(unit.staffHours.sewanin + unitSewaninKasan),
            seikatsuTotal: Math.ceil(unit.staffHours.seikatsu + unitSeikatsuKasan),
            kasanTotal: unitKasanTotal,
            sewaninKasan: unitSewaninKasan,
            seikatsuKasan: unitSeikatsuKasan,
            monthlyStaffHours: unitMonthlyStaffHours
          };
        }) : undefined;

        // スナップショットを建物単位で記録（キーはbaseCode）
        newSnapshot[baseCode] = {
          ghName: facility?.name || baseCode,
          sewaninTotal: buildingSewaninFinal,
          seikatsuTotal: buildingSeikatsuFinal,
          kasanTotal: buildingKasanTotal,
          sewaninKasan: buildingSewaninKasan,
          seikatsuKasan: buildingSeikatsuKasan,
          hasAdditional: hasAdditional,
          monthlyStaffHours: monthlyStaffHours,
          units: units
        };

        // API保存は各GHコード単位で実行
        for (const ghCode of ghCodes) {
          const result = calcResults[ghCode];
          if (!result) continue;

          const [year, month] = result.targetMonth.split('-').map(Number);
          const allocation = sewaninAllocations[ghCode] ?? 100;

          const totalAverage = {
            byKubun: {
              '1以下': 0,
              '2': 0,
              '3': 0,
              '4': 0,
              '5': 0,
              '6': 0
            },
            total: 0
          };

          result.unitResults.forEach(unit => {
            Object.keys(unit.average.byKubun).forEach(kubun => {
              totalAverage.byKubun[kubun as keyof typeof totalAverage.byKubun] += unit.average.byKubun[kubun as keyof typeof unit.average.byKubun] || 0;
            });
            totalAverage.total += unit.average.total || 0;
          });

          const kasanTotal = result.totalStaffHours.kasanTotal || 0;
          const sewaninKasan = Math.ceil(kasanTotal * allocation / 100);
          const seikatsuKasan = Math.ceil(kasanTotal - sewaninKasan);

          // 月の配置時間に加算配分を適用（すべて整数化）
          const monthlyStaffHours = result.totalStaffHours.monthlyStaffHours ? {
            weekdaysInMonth: result.totalStaffHours.monthlyStaffHours.weekdaysInMonth,
            totalMonthlyHours: Math.ceil(result.totalStaffHours.monthlyStaffHours.totalMonthlyHours || 0),
            sewanin: Math.ceil(result.totalStaffHours.monthlyStaffHours.sewanin || 0),
            seikatsu: Math.ceil(result.totalStaffHours.monthlyStaffHours.seikatsu || 0),
            kasanTotal: Math.ceil(result.totalStaffHours.monthlyStaffHours.kasanTotal || 0),
            sewaninKasan: Math.ceil((result.totalStaffHours.monthlyStaffHours.kasanTotal || 0) * allocation / 100),
            seikatsuKasan: Math.ceil((result.totalStaffHours.monthlyStaffHours.kasanTotal || 0) - Math.ceil((result.totalStaffHours.monthlyStaffHours.kasanTotal || 0) * allocation / 100))
          } : undefined;

          console.log(`Saving calculation results for ${ghCode} (allocation: sewanin ${allocation}%, kasanTotal: ${kasanTotal}h, sewaninKasan: ${sewaninKasan}h, seikatsuKasan: ${seikatsuKasan}h)...`);
          const saveResult = await apiClient.saveCalculationResults({
            ghId: ghCode,
            targetYear: year,
            targetMonth: month,
            results: {
              average: totalAverage,
              staffHours: result.totalStaffHours,
              allocation: {
                sewanin: sewaninKasan,
                seikatsu: seikatsuKasan
              },
              monthlyStaffHours: monthlyStaffHours,
              unitResults: result.unitResults  // ← 計算パターン情報を保存するために追加
            }
          });
          console.log(`Save result for ${ghCode}:`, saveResult);
        }
      }

      // 保存成功時にスナップショットと保存済みフラグを更新
      console.log('All saves completed successfully. Setting snapshot:', newSnapshot);
      setSavedSnapshot(newSnapshot);
      setIsSaved(true);
      setShowSuccessMessage(true);
      console.log('=== handleSaveAllCalculationResults completed ===');
    } catch (error) {
      console.error('保存エラー:', error);
      setSaveError(error instanceof Error ? error.message : '保存に失敗しました');
    } finally {
      setIsSaving(false);
    }
  };

  // 過去データ取得ハンドラ
  const handleLoadHistorical = async () => {
    if (!ghMetaData) return;

    setIsLoadingHistorical(true);
    setHistoricalError(null);

    try {
      const results: Record<string, HistoricalResult> = {};

      for (const facility of ghMetaData.facilities) {
        const result = await apiClient.fetchHistoricalResults(
          facility.id,
          historicalYear,
          historicalMonth
        );
        results[facility.id] = result;
      }

      setHistoricalResults(results);
    } catch (error) {
      console.error('過去データ取得エラー:', error);
      setHistoricalError(error instanceof Error ? error.message : '過去データの取得に失敗しました');
    } finally {
      setIsLoadingHistorical(false);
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
      <AppBar position="sticky" elevation={0} sx={{ borderBottom: 1, borderColor: 'divider', borderRadius: 0 }}>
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

          {/* ステップ２へ進むボタン */}
          <Button
            variant="outlined"
            size="small"
            onClick={() => {
              const url = ghMetaData?.shiftScheduleUrl;
              if (url) {
                window.open(url, '_blank');
              } else {
                alert('シフト作成用スプレッドシートのURLが設定されていません。GAS側で setupConfig を実行してください。');
              }
            }}
            sx={{ mr: 2, color: 'white', borderColor: 'rgba(255,255,255,0.5)', px: 2 }}
          >
            ステップ２へ進む！
          </Button>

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
        {viewMode === 'calc' ? (
          /* 計算結果ページ */
          <Stack spacing={3}>
            {/* ヘッダー: ホームに戻るボタン + 一括配分ボタン */}
            <Paper elevation={0} sx={{ p: 2, border: 1, borderColor: 'divider' }}>
              <Stack direction="row" spacing={2} justifyContent="flex-end" alignItems="center">
                <Button
                  variant="outlined"
                  onClick={() => {
                    const ghCodes = Object.keys(calcResults);
                    const newAllocations: Record<string, number> = {};
                    ghCodes.forEach(code => {
                      newAllocations[code] = 100;
                    });
                    setSewaninAllocations(newAllocations);
                    setIsSaved(false); // スライダー変更時は未保存状態に
                  }}
                  size="medium"
                >
                  全て世話人へ配分
                </Button>
                <Button
                  variant="outlined"
                  onClick={() => {
                    const ghCodes = Object.keys(calcResults);
                    const newAllocations: Record<string, number> = {};
                    ghCodes.forEach(code => {
                      newAllocations[code] = 0;
                    });
                    setSewaninAllocations(newAllocations);
                    setIsSaved(false); // スライダー変更時は未保存状態に
                  }}
                  size="medium"
                >
                  全て生活支援員へ配分
                </Button>
                <Button
                  variant="outlined"
                  onClick={handleHome}
                  size="medium"
                >
                  ← ホームに戻る
                </Button>
              </Stack>
            </Paper>

            {/* 計算エラー表示 */}
            {calcError && (
              <Alert severity="error">
                {calcError}
              </Alert>
            )}

            {/* 計算結果 */}
            {(() => {
              // 同じ施設のGHコードをグループ化（ホーム画面と同じロジック）
              const resultGroups = new Map<string, Array<[string, CalcResponse]>>();

              Object.entries(calcResults).forEach(([ghCode, result]) => {
                if (!result) return;
                // GHコードからベースコードを抽出（_ex1, _ex2などを除去）
                const baseCode = ghCode.replace(/_ex\d+$/i, '');
                if (!resultGroups.has(baseCode)) {
                  resultGroups.set(baseCode, []);
                }
                resultGroups.get(baseCode)!.push([ghCode, result]);
              });

              // facilitiesの順序でソートするためにbaseCodeの順序インデックスを取得
              const facilityOrder = new Map<string, number>();
              ghMetaData?.facilities.forEach((f, index) => {
                const baseCode = f.id.replace(/_ex\d+$/i, '');
                if (!facilityOrder.has(baseCode)) {
                  facilityOrder.set(baseCode, index);
                }
              });

              // グループごとに表示（facilitiesの順序に合わせてソート）
              return Array.from(resultGroups.entries())
                .sort(([a], [b]) => (facilityOrder.get(a) ?? 999) - (facilityOrder.get(b) ?? 999))
                .map(([, groupResults]) => {
                  const hasMultipleResults = groupResults.length > 1;
                  const [firstGhCode, firstResult] = groupResults[0];
                  const baseName = firstResult.facility.displayName.replace(/[（(]追加[1-9]?[）)]/g, '').trim();

                  return (
                    <Box key={firstGhCode} sx={{ mb: 3 }}>
                      {/* GHグループヘッダー（複数ユニットの場合のみ） */}
                      {hasMultipleResults && (
                        <Paper elevation={0} sx={{ p: 2, mb: 2, border: 1, borderColor: 'divider', bgcolor: 'grey.50' }}>
                          <Stack direction="row" spacing={1.5} alignItems="center">
                            <GroupsIcon color="primary" sx={{ fontSize: '1.5rem' }} />
                            <Box sx={{ flex: 1 }}>
                              <Typography variant="h6" sx={{ fontWeight: 600, fontSize: '1rem' }}>
                                {baseName}
                              </Typography>
                              <Typography variant="caption" color="text.secondary">
                                {groupResults.length}ユニット
                              </Typography>
                            </Box>
                          </Stack>
                        </Paper>
                      )}

                      {/* ユニット結果 */}
                      <Stack spacing={2}>
                        {groupResults
                          .sort(([, a], [, b]) => {
                            const aNum = a.unitResults[0]?.additionalNumber ?? 0;
                            const bNum = b.unitResults[0]?.additionalNumber ?? 0;
                            return aNum - bNum;
                          })
                          .map(([ghCode, result], resultIndex) => {
                            // additionalNumberを取得
                            const additionalNumber = result.unitResults[0]?.additionalNumber ?? 0;
                            const unitLabel = additionalNumber > 0 ? `追加${additionalNumber}` : '本館';

                            return (
                              <Box key={ghCode}>
                                {hasMultipleResults && (
                                  <Box sx={{ mb: 1.5, ml: 2 }}>
                                    <Chip
                                      label={unitLabel}
                                      size="small"
                                      color={additionalNumber > 0 ? 'secondary' : 'primary'}
                                      variant="filled"
                                      sx={{ fontWeight: 600, fontSize: '0.75rem' }}
                                    />
                                  </Box>
                                )}
                                <Box sx={{ ml: hasMultipleResults ? 4 : 0 }}>
                                  <StaffingResult
                                    calcResponse={result}
                                    spreadsheetUrl={ghMetaData?.spreadsheetUrl}
                                    spreadsheetName={ghMetaData?.spreadsheetName}
                                    sewaninAllocation={sewaninAllocations[ghCode] ?? 100}
                                    onSewaninAllocationChange={(value) => {
                                      setSewaninAllocations(prev => ({
                                        ...prev,
                                        [ghCode]: value
                                      }));
                                      setIsSaved(false); // スライダー変更時は未保存状態に
                                    }}
                                  />
                                </Box>
                              </Box>
                            );
                          })}
                      </Stack>
                    </Box>
                  );
                });
            })()}

            {/* 事業所全体の合計時間 */}
            {Object.keys(calcResults).length > 0 && (() => {
              // 全GHの合計を計算
              let totalSewaninWeekly = 0;
              let totalSeikatsuWeekly = 0;
              let totalKasanWeekly = 0;
              let totalSewaninKasan = 0;
              let totalSeikatsuKasan = 0;

              let totalSewaninMonthly = 0;
              let totalSeikatsuMonthly = 0;
              let totalKasanMonthly = 0;
              let totalSewaninKasanMonthly = 0;
              let totalSeikatsuKasanMonthly = 0;
              let weekdaysInMonth = 0;
              let totalMonthlyHours = 0;

              Object.entries(calcResults).forEach(([ghCode, result]) => {
                if (!result) return;

                const allocation = sewaninAllocations[ghCode] ?? 100;
                const totalStaffHours = result.totalStaffHours;

                // 週の配置時間
                totalSewaninWeekly += totalStaffHours.sewanin;
                totalSeikatsuWeekly += totalStaffHours.seikatsu;
                totalKasanWeekly += totalStaffHours.kasanTotal;

                // 加算時間の配分計算（週）
                const sewaninKasan = Math.ceil((totalStaffHours.kasanTotal * allocation) / 100);
                const seikatsuKasan = Math.ceil(totalStaffHours.kasanTotal - sewaninKasan);
                totalSewaninKasan += sewaninKasan;
                totalSeikatsuKasan += seikatsuKasan;

                // 月の配置時間
                if (totalStaffHours.monthlyStaffHours) {
                  totalSewaninMonthly += totalStaffHours.monthlyStaffHours.sewanin;
                  totalSeikatsuMonthly += totalStaffHours.monthlyStaffHours.seikatsu;
                  totalKasanMonthly += totalStaffHours.monthlyStaffHours.kasanTotal;

                  // 加算時間の配分計算（月）
                  const sewaninKasanMonthly = Math.ceil((totalStaffHours.monthlyStaffHours.kasanTotal * allocation) / 100);
                  const seikatsuKasanMonthly = Math.ceil(totalStaffHours.monthlyStaffHours.kasanTotal - sewaninKasanMonthly);
                  totalSewaninKasanMonthly += sewaninKasanMonthly;
                  totalSeikatsuKasanMonthly += seikatsuKasanMonthly;

                  weekdaysInMonth = totalStaffHours.monthlyStaffHours.weekdaysInMonth;
                  totalMonthlyHours = totalStaffHours.monthlyStaffHours.totalMonthlyHours;
                }
              });

              const hasMonthlyData = totalSewaninMonthly > 0 || totalSeikatsuMonthly > 0;

              return (
                <Paper elevation={2} sx={{ border: 2, borderColor: 'primary.main', overflow: 'hidden', mb: 3 }}>
                  <Box sx={{ bgcolor: 'primary.main', color: 'white', p: 2 }}>
                    <Typography variant="h6" sx={{ fontWeight: 600 }}>
                      事業所全体の合計時間
                    </Typography>
                  </Box>
                  <Box sx={{ p: 2 }}>
                    {/* 週の配置時間 */}
                    <Box sx={{ mt: 2 }}>
                      <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 600, display: 'block', mb: 0.5 }}>
                        週の配置時間
                      </Typography>
                      <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 1.5, textAlign: 'center' }}>
                        {/* 1行目: ラベル */}
                        <Typography variant="body2" color="text.secondary">世話人</Typography>
                        <Typography variant="body2" color="text.secondary">生活支援員</Typography>
                        <Typography variant="body2" color="text.secondary">加算時間</Typography>

                        {/* 2行目: 値 */}
                        <Typography variant="body1" sx={{ fontWeight: 700, fontSize: '1.1rem' }}>
                          {Math.ceil(totalSewaninWeekly + totalSewaninKasan)}({Math.ceil(totalSewaninKasan)})h
                        </Typography>
                        <Typography variant="body1" sx={{ fontWeight: 700, fontSize: '1.1rem' }}>
                          {Math.ceil(totalSeikatsuWeekly + totalSeikatsuKasan)}({Math.ceil(totalSeikatsuKasan)})h
                        </Typography>
                        <Typography variant="body1" sx={{ fontWeight: 700, fontSize: '1.1rem' }}>
                          {Math.ceil(totalKasanWeekly)}h
                        </Typography>
                      </Box>
                    </Box>

                    {/* 月の配置時間 */}
                    {hasMonthlyData && (
                      <Box sx={{ mt: 2, pt: 2, borderTop: 1, borderColor: 'divider' }}>
                        <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 600, display: 'block', mb: 0.5 }}>
                          月の配置時間
                        </Typography>
                        <Typography variant="caption" color="text.secondary" display="block" textAlign="center" sx={{ mb: 1 }}>
                          平日 {weekdaysInMonth}日 × 8時間 = {Math.ceil(totalMonthlyHours)}時間
                        </Typography>
                        <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 1.5, textAlign: 'center' }}>
                          {/* 1行目: ラベル */}
                          <Typography variant="body2" color="text.secondary">世話人</Typography>
                          <Typography variant="body2" color="text.secondary">生活支援員</Typography>
                          <Typography variant="body2" color="text.secondary">加算時間</Typography>

                          {/* 2行目: 値 */}
                          <Typography variant="body1" sx={{ fontWeight: 700, fontSize: '1.1rem' }}>
                            {Math.ceil(totalSewaninMonthly + totalSewaninKasanMonthly)}
                            ({Math.ceil(totalSewaninKasanMonthly)})h
                          </Typography>
                          <Typography variant="body1" sx={{ fontWeight: 700, fontSize: '1.1rem' }}>
                            {Math.ceil(totalSeikatsuMonthly + totalSeikatsuKasanMonthly)}
                            ({Math.ceil(totalSeikatsuKasanMonthly)})h
                          </Typography>
                          <Typography variant="body1" sx={{ fontWeight: 700, fontSize: '1.1rem' }}>
                            {Math.ceil(totalKasanMonthly)}h
                          </Typography>
                        </Box>
                      </Box>
                    )}
                  </Box>
                </Paper>
              );
            })()}

            {/* 全体保存ボタン */}
            {Object.keys(calcResults).length > 0 && (
              <Paper elevation={0} sx={{ p: 3, border: 1, borderColor: 'divider' }}>
                <Stack spacing={3} alignItems="center">
                  <Stack spacing={2} alignItems="center">
                    <Button
                      variant="contained"
                      color={isSaved ? "success" : "primary"}
                      size="large"
                      onClick={handleSaveAllCalculationResults}
                      disabled={isSaving}
                      startIcon={isSaved ? <CheckCircleIcon /> : undefined}
                      sx={{ fontWeight: 600, px: 4 }}
                    >
                      {isSaving ? '保存中...' : isSaved ? '✓ 保存済み（再保存する）' : '計算結果を保存'}
                    </Button>
                    <Typography variant="caption" color="text.secondary">
                      行28-41に平均人数と配置時間（週・月）を保存します
                    </Typography>
                  </Stack>

                  {/* 保存時のスナップショット表示 */}
                  {isSaved && Object.keys(savedSnapshot).length > 0 && (
                    <Box sx={{ width: '100%' }}>
                      <Typography variant="subtitle2" gutterBottom sx={{ fontWeight: 600, mb: 2 }}>
                        保存時の計算結果:
                      </Typography>
                      <Stack spacing={2}>
                        {(() => {
                          const order = new Map<string, number>();
                          ghMetaData?.facilities.forEach((f, i) => {
                            const base = f.id.replace(/_ex[1-9]?$/i, '');
                            if (!order.has(base)) order.set(base, i);
                          });
                          return Object.entries(savedSnapshot)
                            .sort(([a], [b]) => (order.get(a) ?? 999) - (order.get(b) ?? 999))
                            .map(([ghCode, snapshot]) => (
                              <SavedResultCard key={ghCode} snapshot={snapshot} />
                            ));
                        })()}
                      </Stack>
                    </Box>
                  )}
                </Stack>
              </Paper>
            )}

            {/* 保存エラー表示 */}
            {saveError && (
              <Alert severity="error">
                {saveError}
              </Alert>
            )}
          </Stack>
        ) : viewMode === 'historical' ? (
          /* 過去の記録ページ */
          <Stack spacing={3}>
            {/* ヘッダー: ホームに戻るボタン */}
            <Paper elevation={0} sx={{ p: 2, border: 1, borderColor: 'divider' }}>
              <Stack direction="row" spacing={2} justifyContent="space-between" alignItems="center">
                <Typography variant="h5" sx={{ fontWeight: 600 }}>
                  過去の記録: {historicalYear}年{historicalMonth}月の計算結果
                </Typography>
                <Button variant="outlined" onClick={handleHome}>
                  ← ホームに戻る
                </Button>
              </Stack>
            </Paper>

            {/* 年月選択 + 読み込みボタン */}
            <Paper elevation={0} sx={{ p: 3, border: 1, borderColor: 'divider' }}>
              <Stack direction="row" spacing={2} alignItems="center">
                <Typography variant="body1" sx={{ fontWeight: 600 }}>
                  閲覧する月:
                </Typography>
                <FormControl size="small" sx={{ minWidth: 100 }}>
                  <InputLabel>年</InputLabel>
                  <Select
                    value={historicalYear}
                    label="年"
                    onChange={(e: SelectChangeEvent<number>) => setHistoricalYear(Number(e.target.value))}
                  >
                    {years.map((y) => (
                      <MenuItem key={y} value={y}>{y}年</MenuItem>
                    ))}
                  </Select>
                </FormControl>
                <FormControl size="small" sx={{ minWidth: 80 }}>
                  <InputLabel>月</InputLabel>
                  <Select
                    value={historicalMonth}
                    label="月"
                    onChange={(e: SelectChangeEvent<number>) => setHistoricalMonth(Number(e.target.value))}
                  >
                    {months.map((m) => (
                      <MenuItem key={m} value={m}>{m}月</MenuItem>
                    ))}
                  </Select>
                </FormControl>
                <Button
                  variant="contained"
                  onClick={handleLoadHistorical}
                  disabled={isLoadingHistorical}
                  startIcon={isLoadingHistorical ? <CircularProgress size={20} color="inherit" /> : <RefreshIcon />}
                >
                  {isLoadingHistorical ? '読み込み中...' : '読み込む'}
                </Button>
              </Stack>
            </Paper>

            {/* エラー表示 */}
            {historicalError && (
              <Alert severity="error">
                {historicalError}
              </Alert>
            )}

            {/* ローディング中 */}
            {isLoadingHistorical && (
              <Paper elevation={0} sx={{ p: 4, border: 1, borderColor: 'divider', textAlign: 'center' }}>
                <Stack spacing={2} alignItems="center">
                  <CircularProgress size={48} />
                  <Typography variant="h6" color="text.secondary">
                    過去の記録を読み込み中...
                  </Typography>
                </Stack>
              </Paper>
            )}

            {/* 過去の記録表示 */}
            {!isLoadingHistorical && Object.keys(historicalResults).length > 0 && (() => {
              // 建物単位で集約
              const buildingGroups = new Map<string, { ghCodes: string[], facility: any }>();

              Object.keys(historicalResults).forEach(ghCode => {
                const facility = ghMetaData?.facilities.find(f => f.id === ghCode);
                if (!facility) return;

                const baseCode = ghCode.replace(/_ex[1-9]?$/i, '');

                if (!buildingGroups.has(baseCode)) {
                  buildingGroups.set(baseCode, { ghCodes: [], facility });
                } else {
                  if (!/_ex[1-9]?$/i.test(ghCode)) {
                    buildingGroups.get(baseCode)!.facility = facility;
                  }
                }
                buildingGroups.get(baseCode)!.ghCodes.push(ghCode);
              });

              const buildingSnapshots: typeof savedSnapshot = {};
              const buildingAverages: Record<string, Average> = {};

              for (const [baseCode, { ghCodes, facility }] of buildingGroups.entries()) {
                const allUnits: Array<{
                  unitName: string;
                  isAdditional: boolean;
                  sewaninTotal: number;
                  seikatsuTotal: number;
                  kasanTotal: number;
                  sewaninKasan: number;
                  seikatsuKasan: number;
                  monthlyStaffHours?: {
                    sewanin: number;
                    seikatsu: number;
                    kasanTotal: number;
                    sewaninKasan: number;
                    seikatsuKasan: number;
                  };
                  average?: Average;  // ユニット別の平均データ
                }> = [];

                let buildingSewaninTotal = 0;
                let buildingSeikatsuTotal = 0;
                let buildingKasanTotal = 0;

                // 建物全体の平均を集約
                const buildingAverage: Average = {
                  byKubun: {
                    '1以下': 0,
                    '2': 0,
                    '3': 0,
                    '4': 0,
                    '5': 0,
                    '6': 0
                  },
                  total: 0
                };

                // 建物全体の月間配置時間を集約
                let buildingMonthlyStaffHours: {
                  weekdaysInMonth: number;
                  totalMonthlyHours: number;
                  sewanin: number;
                  seikatsu: number;
                  kasanTotal: number;
                  sewaninKasan: number;
                  seikatsuKasan: number;
                } | undefined = undefined;

                ghCodes.forEach(ghCode => {
                  const result = historicalResults[ghCode];
                  if (!result || !result.dataExists) return;

                  const sewanin = result.sewanin || { total: 0, kasan: 0 };
                  const seikatsu = result.seikatsu || { total: 0, kasan: 0 };
                  const kasanTotal = result.kasanTotal || 0;

                  buildingSewaninTotal += sewanin.total;
                  buildingSeikatsuTotal += seikatsu.total;
                  buildingKasanTotal += kasanTotal;

                  // 平均データの集約
                  if (result.average) {
                    Object.keys(result.average.byKubun).forEach(kubun => {
                      const k = kubun as keyof typeof buildingAverage.byKubun;
                      buildingAverage.byKubun[k] += result.average!.byKubun[k] || 0;
                    });
                    buildingAverage.total += result.average.total || 0;
                  }

                  // 月間配置時間の集約
                  if (result.monthlyStaffHours) {
                    if (!buildingMonthlyStaffHours) {
                      buildingMonthlyStaffHours = {
                        weekdaysInMonth: result.monthlyStaffHours.weekdaysInMonth,
                        totalMonthlyHours: result.monthlyStaffHours.totalMonthlyHours,
                        sewanin: 0,
                        seikatsu: 0,
                        kasanTotal: 0,
                        sewaninKasan: 0,
                        seikatsuKasan: 0
                      };
                    }
                    buildingMonthlyStaffHours.sewanin += result.monthlyStaffHours.sewanin || 0;
                    buildingMonthlyStaffHours.seikatsu += result.monthlyStaffHours.seikatsu || 0;
                    buildingMonthlyStaffHours.kasanTotal += result.monthlyStaffHours.kasanTotal || 0;
                    buildingMonthlyStaffHours.sewaninKasan += result.monthlyStaffHours.sewaninKasan || 0;
                    buildingMonthlyStaffHours.seikatsuKasan += result.monthlyStaffHours.seikatsuKasan || 0;
                  }

                  const fac = ghMetaData?.facilities.find(f => f.id === ghCode);
                  const unitName = fac?.name || ghCode;
                  const isAdditional = /_ex[1-9]?$/i.test(ghCode);

                  allUnits.push({
                    unitName: unitName,
                    isAdditional: isAdditional,
                    sewaninTotal: sewanin.total,
                    seikatsuTotal: seikatsu.total,
                    kasanTotal: kasanTotal,
                    sewaninKasan: sewanin.kasan,
                    seikatsuKasan: seikatsu.kasan,
                    monthlyStaffHours: result.monthlyStaffHours ? {
                      sewanin: result.monthlyStaffHours.sewanin || 0,
                      seikatsu: result.monthlyStaffHours.seikatsu || 0,
                      kasanTotal: result.monthlyStaffHours.kasanTotal || 0,
                      sewaninKasan: result.monthlyStaffHours.sewaninKasan || 0,
                      seikatsuKasan: result.monthlyStaffHours.seikatsuKasan || 0
                    } : undefined,
                    average: result.average,  // ユニット別の平均データを追加
                    calculationPattern: result.calculationPattern || null  // 計算パターン情報を追加
                  });
                });

                const hasAdditional = allUnits.some(u => u.isAdditional);

                // 計算パターン情報を集約
                let buildingCalculationPattern: string | null = null;
                if (ghCodes.length > 0) {
                  // 各GHコードからcalculationPatternを取得して結合
                  const patterns = ghCodes
                    .map(ghCode => historicalResults[ghCode]?.calculationPattern)
                    .filter(p => p && p.trim().length > 0);

                  if (patterns.length > 0) {
                    // 重複を除去して結合
                    buildingCalculationPattern = patterns.join(', ');
                  }
                }

                // 建物全体の加算配分（すでにGAS側から取得済み）
                const firstUnit = allUnits[0];
                if (firstUnit) {
                  const sewaninKasanSum = allUnits.reduce((sum, u) => sum + u.sewaninKasan, 0);
                  const seikatsuKasanSum = allUnits.reduce((sum, u) => sum + u.seikatsuKasan, 0);

                  buildingSnapshots[baseCode] = {
                    ghName: facility?.name || baseCode,
                    sewaninTotal: Number(buildingSewaninTotal.toFixed(1)),
                    seikatsuTotal: Number(buildingSeikatsuTotal.toFixed(1)),
                    kasanTotal: Number(buildingKasanTotal.toFixed(1)),
                    sewaninKasan: Number(sewaninKasanSum.toFixed(1)),
                    seikatsuKasan: Number(seikatsuKasanSum.toFixed(1)),
                    hasAdditional: hasAdditional,
                    calculationPattern: buildingCalculationPattern,
                    monthlyStaffHours: buildingMonthlyStaffHours,
                    units: hasAdditional ? allUnits : undefined
                  };

                  // 平均データが存在する場合は保存
                  if (buildingAverage.total > 0) {
                    buildingAverages[baseCode] = buildingAverage;
                  }
                }
              }

              // 事業所全体の合計を計算
              let totalSewaninTotal = 0;
              let totalSeikatsuTotal = 0;
              let totalKasanTotal = 0;
              let totalSewaninKasan = 0;
              let totalSeikatsuKasan = 0;
              let totalMonthlyStaffHours: typeof buildingMonthlyStaffHours = undefined;

              Object.values(buildingSnapshots).forEach(snapshot => {
                totalSewaninTotal += snapshot.sewaninTotal;
                totalSeikatsuTotal += snapshot.seikatsuTotal;
                totalKasanTotal += snapshot.kasanTotal;
                totalSewaninKasan += snapshot.sewaninKasan;
                totalSeikatsuKasan += snapshot.seikatsuKasan;

                if (snapshot.monthlyStaffHours) {
                  if (!totalMonthlyStaffHours) {
                    totalMonthlyStaffHours = {
                      weekdaysInMonth: snapshot.monthlyStaffHours.weekdaysInMonth,
                      totalMonthlyHours: snapshot.monthlyStaffHours.totalMonthlyHours,
                      sewanin: 0,
                      seikatsu: 0,
                      kasanTotal: 0,
                      sewaninKasan: 0,
                      seikatsuKasan: 0
                    };
                  }
                  totalMonthlyStaffHours.sewanin += snapshot.monthlyStaffHours.sewanin;
                  totalMonthlyStaffHours.seikatsu += snapshot.monthlyStaffHours.seikatsu;
                  totalMonthlyStaffHours.kasanTotal += snapshot.monthlyStaffHours.kasanTotal;
                  totalMonthlyStaffHours.sewaninKasan += snapshot.monthlyStaffHours.sewaninKasan;
                  totalMonthlyStaffHours.seikatsuKasan += snapshot.monthlyStaffHours.seikatsuKasan;
                }
              });

              return (
                <Box>
                  {Object.keys(buildingSnapshots).length > 0 ? (
                    <Stack spacing={2}>
                      {/* 事業所全体の合計（複数の建物がある場合のみ） */}
                      {Object.keys(buildingSnapshots).length > 1 && (
                        <Paper elevation={2} sx={{ border: 2, borderColor: 'primary.main', overflow: 'hidden' }}>
                          <Box sx={{ bgcolor: 'primary.main', color: 'white', p: 2 }}>
                            <Typography variant="h6" sx={{ fontWeight: 600 }}>
                              事業所全体の合計
                            </Typography>
                          </Box>
                          <Box sx={{ p: 2 }}>
                            {/* 週の配置時間 */}
                            <Box sx={{ mt: 2 }}>
                              <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 600, display: 'block', mb: 0.5 }}>
                                週の配置時間
                              </Typography>
                              <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 1.5, textAlign: 'center' }}>
                                {/* 1行目: ラベル */}
                                <Typography variant="body2" color="text.secondary">世話人</Typography>
                                <Typography variant="body2" color="text.secondary">生活支援員</Typography>
                                <Typography variant="body2" color="text.secondary">加算時間</Typography>

                                {/* 2行目: 値 */}
                                <Typography variant="body1" sx={{ fontWeight: 700, fontSize: '1.1rem' }}>
                                  {Math.ceil(totalSewaninTotal)}({Math.ceil(totalSewaninKasan)})h
                                </Typography>
                                <Typography variant="body1" sx={{ fontWeight: 700, fontSize: '1.1rem' }}>
                                  {Math.ceil(totalSeikatsuTotal)}({Math.ceil(totalSeikatsuKasan)})h
                                </Typography>
                                <Typography variant="body1" sx={{ fontWeight: 700, fontSize: '1.1rem' }}>
                                  {Math.ceil(totalKasanTotal)}h
                                </Typography>
                              </Box>
                            </Box>

                            {/* 月の配置時間 */}
                            {totalMonthlyStaffHours && (
                              <Box sx={{ mt: 2, pt: 2, borderTop: 1, borderColor: 'divider' }}>
                                <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 600, display: 'block', mb: 0.5 }}>
                                  月の配置時間
                                </Typography>
                                <Typography variant="caption" color="text.secondary" display="block" textAlign="center" sx={{ mb: 1 }}>
                                  平日 {totalMonthlyStaffHours.weekdaysInMonth}日 × 8時間 = {Math.ceil(totalMonthlyStaffHours.totalMonthlyHours)}時間
                                </Typography>
                                <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 1.5, textAlign: 'center' }}>
                                  {/* 1行目: ラベル */}
                                  <Typography variant="body2" color="text.secondary">世話人</Typography>
                                  <Typography variant="body2" color="text.secondary">生活支援員</Typography>
                                  <Typography variant="body2" color="text.secondary">加算時間</Typography>

                                  {/* 2行目: 値 */}
                                  <Typography variant="body1" sx={{ fontWeight: 700, fontSize: '1.1rem' }}>
                                    {Math.ceil(totalMonthlyStaffHours.sewanin)}({Math.ceil(totalMonthlyStaffHours.sewaninKasan)})h
                                  </Typography>
                                  <Typography variant="body1" sx={{ fontWeight: 700, fontSize: '1.1rem' }}>
                                    {Math.ceil(totalMonthlyStaffHours.seikatsu)}({Math.ceil(totalMonthlyStaffHours.seikatsuKasan)})h
                                  </Typography>
                                  <Typography variant="body1" sx={{ fontWeight: 700, fontSize: '1.1rem' }}>
                                    {Math.ceil(totalMonthlyStaffHours.kasanTotal)}h
                                  </Typography>
                                </Box>
                              </Box>
                            )}
                          </Box>
                        </Paper>
                      )}

                      {/* 各建物の表示 */}
                      {Object.entries(buildingSnapshots).map(([baseCode, snapshot]) => (
                        <SavedResultCard
                          key={baseCode}
                          snapshot={snapshot}
                          average={buildingAverages[baseCode]}
                        />
                      ))}
                    </Stack>
                  ) : (
                    <Paper elevation={0} sx={{ p: 4, border: 1, borderColor: 'divider', textAlign: 'center' }}>
                      <Typography variant="body1" color="text.secondary">
                        {historicalYear}年{historicalMonth}月のデータが見つかりませんでした
                      </Typography>
                    </Paper>
                  )}
                </Box>
              );
            })()}
          </Stack>
        ) : (
          /* 入力ページ */
          <Stack spacing={3}>
            {/* GH一覧表示 */}
            {facilities.length > 1 && (
              <Paper elevation={0} sx={{ p: 2, border: 1, borderColor: 'divider', bgcolor: 'grey.50' }}>
                <Typography variant="subtitle2" gutterBottom sx={{ fontWeight: 600, mb: 1.5 }}>
                  グループホーム一覧
                </Typography>
                <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
                  {facilities.map((facility) => {
                    // 施設に減少日があるかチェック（各ユニットから取得）
                    let decreaseInfo = null;
                    if (facility.units && facility.units.length > 0) {
                      for (const unit of facility.units) {
                        if (unit.hasFutureDecrease && unit.futureDecreaseDate) {
                          decreaseInfo = unit.futureDecreaseDate;
                          break;
                        } else if (unit.eventType === '減少' && unit.decreaseEventDate) {
                          decreaseInfo = unit.decreaseEventDate;
                          break;
                        }
                      }
                    }

                    return (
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
                        <Stack direction="row" spacing={1} alignItems="center">
                          <Typography variant="body2" color="text.primary">
                            {facility.name}
                          </Typography>
                          {decreaseInfo && (
                            <Typography variant="caption" color="error.main" sx={{ fontWeight: 600 }}>
                              減少日: {decreaseInfo}
                            </Typography>
                          )}
                        </Stack>
                      </Box>
                    );
                  })}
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
                  onClick={() => {
                    // 保存確認画面をリセット（新しいデータを読み込むため）
                    setShowSaveConfirmation(false);
                    setSavedData(null);
                    fetchAllResidents();
                  }}
                  disabled={isFetchingAll || isSaving}
                  size="large"
                >
                  {isFetchingAll ? '読み込み中...' : 'データ読み込み'}
                </Button>
              </Stack>
            </Paper>

            {/* 過去の記録を見るカード */}
            <Paper elevation={0} sx={{ p: 3, border: 1, borderColor: 'divider', bgcolor: 'grey.50' }}>
              <Stack direction="row" justifyContent="space-between" alignItems="center">
                <Box>
                  <Typography variant="h6" gutterBottom>過去の記録を見る</Typography>
                  <Typography variant="body2" color="text.secondary">
                    保存済みの計算結果を確認できます
                  </Typography>
                </Box>
                <Button
                  variant="outlined"
                  startIcon={<HistoryIcon />}
                  onClick={() => setViewMode('historical')}
                  size="large"
                >
                  過去の記録を見る
                </Button>
              </Stack>
            </Paper>

            {/* 施設テーブル */}
            {(() => {
              // 同じdisplayNameを持つfacilityをグループ化（UI表示用）
              const facilityGroups = new Map<string, typeof facilities>();

              facilities.forEach(facility => {
                // GHコードからベースコードを抽出（_ex1, _ex2などを除去）
                const baseCode = facility.id.replace(/_ex\d+$/i, '');
                if (!facilityGroups.has(baseCode)) {
                  facilityGroups.set(baseCode, []);
                }
                facilityGroups.get(baseCode)!.push(facility);
              });

              // グループごとに表示
              return Array.from(facilityGroups.values()).map((groupFacilities) => {
                const allUnits = groupFacilities.flatMap((facility, facilityIndex) =>
                  (facility.units || []).map((unit, unitIndex) => ({
                    ...unit,
                    facilityId: facility.id,
                    facilityName: facility.name,
                    facilityOpeningDate: facility.openingDate,
                    key: `${facility.id}-${unitIndex}`
                  }))
                );

                const hasMultipleUnits = allUnits.length > 1;
                const representativeFacility = groupFacilities[0];

                return (
                  <Box key={representativeFacility.id} sx={{ mb: 3 }}>
                    {/* GHグループヘッダー（複数ユニットの場合のみ） */}
                    {hasMultipleUnits && (
                      <Paper elevation={0} sx={{ p: 2, mb: 2, border: 1, borderColor: 'divider', bgcolor: 'grey.50' }}>
                        <Stack direction="row" spacing={1.5} alignItems="center">
                          <GroupsIcon color="primary" sx={{ fontSize: '1.5rem' }} />
                          <Box sx={{ flex: 1 }}>
                            <Typography variant="h6" sx={{ fontWeight: 600, fontSize: '1rem' }}>
                              {representativeFacility.name}
                            </Typography>
                            <Typography variant="caption" color="text.secondary">
                              {allUnits.length}ユニット
                            </Typography>
                          </Box>
                        </Stack>
                      </Paper>
                    )}

                    {/* ユニットテーブル */}
                    <Stack spacing={2}>
                      {allUnits.map((unit, unitIndex) => {
                        const unitLabel = unit.additionalNumber > 0 ? `追加${unit.additionalNumber}` :
                          unit.isAdditional ? '追加' : '本館';

                        // 計算月と減少発効日を比較して、表示する定員と部屋番号を決定
                        let displayCapacity = unit.capacity;
                        let displayRoomNumbers = unit.roomNumbers;

                        if (unit.hasFutureDecrease && unit.futureDecreaseDate) {
                          // 将来の減少がある場合、計算月と減少発効日を比較
                          // calcMonthは1-12の値なので、JavaScriptのDate(month=0-11)に合わせるため-1する
                          const calcDate = new Date(calcYear, calcMonth - 1, 1); // 計算月の初日
                          const decreaseDate = new Date(unit.futureDecreaseDate);

                          // 計算月 <= 減少発効月 の場合、減少前のデータを使用
                          // （例: 8月1日減少 → 8月の計算には7月の利用者データ=減少前を使用）
                          if (calcDate <= decreaseDate) {
                            // 計算月が減少発効日以前の場合、減少前の定員と部屋番号を使用
                            if (unit.capacityBeforeDecrease !== null && unit.capacityBeforeDecrease !== undefined) {
                              displayCapacity = unit.capacityBeforeDecrease;
                            }
                            if (unit.roomNumbersBeforeDecrease !== null && unit.roomNumbersBeforeDecrease !== undefined) {
                              displayRoomNumbers = unit.roomNumbersBeforeDecrease;
                            }
                          }
                        }

                        const meta = [
                          `開所日 ${unit.facilityOpeningDate}`,
                          `定員 ${displayCapacity}名`
                        ];

                        const rows = facilityRows[unit.key] || [
                          { room: '', name: '', kubun: '1以下', change: '', days: String(prevDays) },
                        ];

                        return (
                          <Box key={unit.key}>
                            {hasMultipleUnits && (
                              <Box sx={{ mb: 1.5, ml: 4 }}>
                                <Chip
                                  label={unitLabel}
                                  size="small"
                                  color={unit.isAdditional || unit.additionalNumber > 0 ? 'secondary' : 'primary'}
                                  variant="filled"
                                  sx={{ fontWeight: 600, fontSize: '0.75rem' }}
                                />
                              </Box>
                            )}
                            <Box>
                              <FacilityTable
                                title={unit.unitName || unit.facilityName}
                                meta={meta}
                                initialRows={rows}
                                prevDays={prevDays}
                                prevMonthLabel={prevMonthLabel}
                                roomOptions={displayRoomNumbers}
                                isDecreased={unit.hasFutureDecrease || unit.eventType === '減少'}
                                decreaseDate={
                                  unit.eventType === '減少'
                                    ? unit.decreaseEventDate  // 既に減少済み（減少イベントの日付）
                                    : unit.futureDecreaseDate || undefined  // 将来減少予定
                                }
                                onChange={(newRows) => {
                                  setFacilityRows(prev => ({
                                    ...prev,
                                    [unit.key]: newRows
                                  }));
                                }}
                              />
                            </Box>
                          </Box>
                        );
                      })}
                    </Stack>
                  </Box>
                );
              });
            })()}

            {/* 確定ボタン */}
            {!showSaveConfirmation && (
              <Paper elevation={0} sx={{ p: 3, border: 1, borderColor: 'divider' }}>
                <Stack direction="row" justifyContent="space-between" alignItems="center">
                  <Box>
                    <Typography variant="h6" gutterBottom>データ入力が完了したら、確定ボタンを押してください</Typography>
                    <Typography variant="body2" color="text.secondary">
                      確定後、前月の利用実績がスプレッドシートに保存されます
                    </Typography>
                  </Box>
                  <Button
                    variant="contained"
                    startIcon={isSaving ? <CircularProgress size={24} color="inherit" /> : <CalculateIcon />}
                    onClick={handleConfirm}
                    disabled={isSaving || isFetchingAll}
                    size="large"
                    color="primary"
                  >
                    {isSaving ? '保存中...' : '確定する'}
                  </Button>
                </Stack>
              </Paper>
            )}

            {/* 保存エラー表示 */}
            {saveError && (
              <Alert severity="error">
                {saveError}
              </Alert>
            )}

            {/* 保存確認画面 */}
            {showSaveConfirmation && savedData && (
              <Box>
                {/* 保存完了メッセージ */}
                <Paper elevation={0} sx={{ border: 1, borderColor: 'divider', overflow: 'hidden', mb: 3 }}>
                  <Box sx={{ bgcolor: 'success.main', color: 'white', p: 3 }}>
                    <Stack direction="row" alignItems="center" spacing={2}>
                      <CheckCircleIcon sx={{ fontSize: 48 }} />
                      <Box>
                        <Typography variant="h5" sx={{ fontWeight: 600 }}>
                          保存完了
                        </Typography>
                        <Typography variant="body2" sx={{ opacity: 0.9 }}>
                          前月の利用実績と計算結果をスプレッドシートに保存しました
                        </Typography>
                      </Box>
                    </Stack>
                  </Box>
                  <Box sx={{ p: 3 }}>
                    <Typography variant="body1" color="text.secondary" gutterBottom>
                      対象月: <strong>{prevMonthLabel}</strong>
                    </Typography>
                  </Box>
                </Paper>

                {/* 保存された利用実績データ（確定する後の場合のみ） */}
                {Object.keys(savedSnapshot).length === 0 && (
                  <Paper elevation={0} sx={{ border: 1, borderColor: 'divider', mb: 3, p: 3 }}>
                    <Typography variant="h6" gutterBottom sx={{ fontWeight: 600 }}>
                      保存された利用実績データ
                    </Typography>
                    <Typography variant="body2" color="text.secondary" gutterBottom>
                      スプレッドシートに保存された区分別延べ日数
                    </Typography>
                    <Stack spacing={2} sx={{ mt: 2 }}>
                      {savedData.map((unit, index) => (
                        <Box key={index} sx={{ border: 1, borderColor: 'divider', borderRadius: 1, p: 2, bgcolor: 'grey.50' }}>
                          <Typography variant="subtitle2" sx={{ fontWeight: 600, mb: 1 }}>
                            {unit.unitName}
                          </Typography>
                          <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(6, 1fr)', gap: 1, textAlign: 'center' }}>
                            <Box>
                              <Typography variant="caption" color="text.secondary">区分1以下</Typography>
                              <Typography variant="body2" sx={{ fontWeight: 600 }}>{unit.byKubun['1以下']}日</Typography>
                            </Box>
                            <Box>
                              <Typography variant="caption" color="text.secondary">区分2</Typography>
                              <Typography variant="body2" sx={{ fontWeight: 600 }}>{unit.byKubun['2']}日</Typography>
                            </Box>
                            <Box>
                              <Typography variant="caption" color="text.secondary">区分3</Typography>
                              <Typography variant="body2" sx={{ fontWeight: 600 }}>{unit.byKubun['3']}日</Typography>
                            </Box>
                            <Box>
                              <Typography variant="caption" color="text.secondary">区分4</Typography>
                              <Typography variant="body2" sx={{ fontWeight: 600 }}>{unit.byKubun['4']}日</Typography>
                            </Box>
                            <Box>
                              <Typography variant="caption" color="text.secondary">区分5</Typography>
                              <Typography variant="body2" sx={{ fontWeight: 600 }}>{unit.byKubun['5']}日</Typography>
                            </Box>
                            <Box>
                              <Typography variant="caption" color="text.secondary">区分6</Typography>
                              <Typography variant="body2" sx={{ fontWeight: 600 }}>{unit.byKubun['6']}日</Typography>
                            </Box>
                          </Box>
                          <Typography variant="body2" color="text.secondary" sx={{ mt: 1, textAlign: 'right' }}>
                            合計: <strong>{unit.total}日</strong>
                          </Typography>
                        </Box>
                      ))}
                    </Stack>
                  </Paper>
                )}

                {/* 事業所全体の合計時間（計算結果保存後の場合のみ） */}
                {Object.keys(savedSnapshot).length > 0 && (() => {
                  let totalSewanin = 0;
                  let totalSeikatsu = 0;
                  let totalKasan = 0;
                  let totalSewaninKasan = 0;
                  let totalSeikatsuKasan = 0;
                  let totalMonthly: any = null;

                  Object.values(savedSnapshot).forEach(snapshot => {
                    totalSewanin += snapshot.sewaninTotal;
                    totalSeikatsu += snapshot.seikatsuTotal;
                    totalKasan += snapshot.kasanTotal;
                    totalSewaninKasan += snapshot.sewaninKasan || 0;
                    totalSeikatsuKasan += snapshot.seikatsuKasan || 0;

                    if (snapshot.monthlyStaffHours) {
                      if (!totalMonthly) {
                        totalMonthly = {
                          weekdaysInMonth: snapshot.monthlyStaffHours.weekdaysInMonth,
                          totalMonthlyHours: snapshot.monthlyStaffHours.totalMonthlyHours,
                          sewanin: 0,
                          seikatsu: 0,
                          kasanTotal: 0,
                          sewaninKasan: 0,
                          seikatsuKasan: 0
                        };
                      }
                      totalMonthly.sewanin += snapshot.monthlyStaffHours.sewanin || 0;
                      totalMonthly.seikatsu += snapshot.monthlyStaffHours.seikatsu || 0;
                      totalMonthly.kasanTotal += snapshot.monthlyStaffHours.kasanTotal || 0;
                      totalMonthly.sewaninKasan += snapshot.monthlyStaffHours.sewaninKasan || 0;
                      totalMonthly.seikatsuKasan += snapshot.monthlyStaffHours.seikatsuKasan || 0;
                    }
                  });

                  return (
                    <Paper elevation={0} sx={{ border: 2, borderColor: 'primary.main', overflow: 'hidden', mb: 3 }}>
                      <Box sx={{ bgcolor: 'primary.main', color: 'white', p: 2 }}>
                        <Typography variant="h6" sx={{ fontWeight: 600 }}>
                          事業所全体の合計時間
                        </Typography>
                      </Box>
                      <Box sx={{ p: 3 }}>
                        <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 600, display: 'block', mb: 1 }}>
                          週の配置時間
                        </Typography>
                        <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 2, textAlign: 'center', mb: 3 }}>
                          <Box>
                            <Typography variant="body2" color="text.secondary">世話人</Typography>
                            <Typography variant="h5" sx={{ fontWeight: 600, color: 'success.main' }}>
                              {Math.ceil(totalSewanin)}({Math.ceil(totalSewaninKasan)})h
                            </Typography>
                          </Box>
                          <Box>
                            <Typography variant="body2" color="text.secondary">生活支援員</Typography>
                            <Typography variant="h5" sx={{ fontWeight: 600, color: 'info.main' }}>
                              {Math.ceil(totalSeikatsu)}({Math.ceil(totalSeikatsuKasan)})h
                            </Typography>
                          </Box>
                          <Box>
                            <Typography variant="body2" color="text.secondary">加算時間</Typography>
                            <Typography variant="h5" sx={{ fontWeight: 600, color: 'warning.main' }}>
                              {Math.ceil(totalKasan)}h
                            </Typography>
                          </Box>
                        </Box>

                        {totalMonthly && (
                          <>
                            <Divider sx={{ my: 2 }} />
                            <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 600, display: 'block', mb: 1 }}>
                              月の配置時間（平日 {totalMonthly.weekdaysInMonth} 日）
                            </Typography>
                            <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 2, textAlign: 'center' }}>
                              <Box>
                                <Typography variant="body2" color="text.secondary">世話人</Typography>
                                <Typography variant="h5" sx={{ fontWeight: 600, color: 'success.main' }}>
                                  {Math.ceil(totalMonthly.sewanin)}({Math.ceil(totalMonthly.sewaninKasan)})h
                                </Typography>
                              </Box>
                              <Box>
                                <Typography variant="body2" color="text.secondary">生活支援員</Typography>
                                <Typography variant="h5" sx={{ fontWeight: 600, color: 'info.main' }}>
                                  {Math.ceil(totalMonthly.seikatsu)}({Math.ceil(totalMonthly.seikatsuKasan)})h
                                </Typography>
                              </Box>
                              <Box>
                                <Typography variant="body2" color="text.secondary">加算時間</Typography>
                                <Typography variant="h5" sx={{ fontWeight: 600, color: 'warning.main' }}>
                                  {Math.ceil(totalMonthly.kasanTotal)}h
                                </Typography>
                              </Box>
                            </Box>
                          </>
                        )}
                      </Box>
                    </Paper>
                  );
                })()}

                {/* GH別の計算結果を表示（計算結果保存後の場合のみ） */}
                {Object.keys(savedSnapshot).length > 0 && (
                  <>
                    <Typography variant="h6" gutterBottom sx={{ fontWeight: 600, mb: 2 }}>
                      GH別の計算結果
                    </Typography>
                    <Stack spacing={3}>
                      {(() => {
                        // 建物単位で集約（過去の記録と同じロジック）
                        const buildingGroups = new Map<string, { ghCodes: string[], facility: any }>();

                        Object.keys(savedSnapshot).forEach(ghCode => {
                          const facility = ghMetaData?.facilities.find(f => f.id === ghCode);
                          if (!facility) return;

                          const baseCode = ghCode.replace(/_ex[1-9]?$/i, '');

                          if (!buildingGroups.has(baseCode)) {
                            buildingGroups.set(baseCode, { ghCodes: [], facility });
                          } else {
                            if (!/_ex[1-9]?$/i.test(ghCode)) {
                              buildingGroups.get(baseCode)!.facility = facility;
                            }
                          }
                          buildingGroups.get(baseCode)!.ghCodes.push(ghCode);
                        });

                        const buildingSnapshots: typeof savedSnapshot = {};

                        for (const [baseCode, { ghCodes, facility }] of buildingGroups.entries()) {
                          let buildingSewaninTotal = 0;
                          let buildingSeikatsuTotal = 0;
                          let buildingKasanTotal = 0;
                          let buildingSewaninKasan = 0;
                          let buildingSeikatsuKasan = 0;

                          const allUnits: Array<{
                            unitName: string;
                            isAdditional: boolean;
                            additionalNumber?: number;
                            sewaninTotal: number;
                            seikatsuTotal: number;
                            kasanTotal: number;
                            sewaninKasan: number;
                            seikatsuKasan: number;
                            monthlyStaffHours?: any;
                            average?: any;
                            calculationPattern?: string | null;
                          }> = [];

                          let buildingMonthlyStaffHours: any = undefined;

                          ghCodes.forEach(ghCode => {
                            const snapshot = savedSnapshot[ghCode];
                            if (!snapshot) return;

                            buildingSewaninTotal += snapshot.sewaninTotal;
                            buildingSeikatsuTotal += snapshot.seikatsuTotal;
                            buildingKasanTotal += snapshot.kasanTotal;
                            buildingSewaninKasan += snapshot.sewaninKasan || 0;
                            buildingSeikatsuKasan += snapshot.seikatsuKasan || 0;

                            if (snapshot.units) {
                              allUnits.push(...snapshot.units);
                            }

                            // 月間配置時間の集約
                            if (snapshot.monthlyStaffHours) {
                              if (!buildingMonthlyStaffHours) {
                                buildingMonthlyStaffHours = {
                                  weekdaysInMonth: snapshot.monthlyStaffHours.weekdaysInMonth,
                                  totalMonthlyHours: snapshot.monthlyStaffHours.totalMonthlyHours,
                                  sewanin: 0,
                                  seikatsu: 0,
                                  kasanTotal: 0,
                                  sewaninKasan: 0,
                                  seikatsuKasan: 0
                                };
                              }
                              buildingMonthlyStaffHours.sewanin += snapshot.monthlyStaffHours.sewanin || 0;
                              buildingMonthlyStaffHours.seikatsu += snapshot.monthlyStaffHours.seikatsu || 0;
                              buildingMonthlyStaffHours.kasanTotal += snapshot.monthlyStaffHours.kasanTotal || 0;
                              buildingMonthlyStaffHours.sewaninKasan += snapshot.monthlyStaffHours.sewaninKasan || 0;
                              buildingMonthlyStaffHours.seikatsuKasan += snapshot.monthlyStaffHours.seikatsuKasan || 0;
                            }
                          });

                          buildingSnapshots[baseCode] = {
                            ghName: facility.name,
                            sewaninTotal: buildingSewaninTotal,
                            seikatsuTotal: buildingSeikatsuTotal,
                            kasanTotal: buildingKasanTotal,
                            sewaninKasan: buildingSewaninKasan,
                            seikatsuKasan: buildingSeikatsuKasan,
                            hasAdditional: allUnits.length > 1,
                            monthlyStaffHours: buildingMonthlyStaffHours,
                            units: allUnits.length > 1 ? allUnits : undefined
                          };
                        }

                        const facilityOrder = new Map<string, number>();
                        ghMetaData?.facilities.forEach((f, i) => {
                          const base = f.id.replace(/_ex[1-9]?$/i, '');
                          if (!facilityOrder.has(base)) facilityOrder.set(base, i);
                        });
                        return Object.entries(buildingSnapshots)
                          .sort(([a], [b]) => (facilityOrder.get(a) ?? 999) - (facilityOrder.get(b) ?? 999))
                          .map(([baseCode, snapshot]) => (
                          <SavedResultCard
                            key={baseCode}
                            snapshot={snapshot}
                            average={snapshot.units && snapshot.units.length === 1 ? snapshot.units[0].average : undefined}
                          />
                        ));
                      })()}
                    </Stack>
                  </>
                )}

                {/* アクションボタン */}
                <Paper elevation={0} sx={{ p: 3, border: 1, borderColor: 'divider', mt: 3 }}>
                  <Typography variant="body1" gutterBottom sx={{ fontWeight: 600 }}>
                    次のアクションを選択してください
                  </Typography>
                  <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} sx={{ mt: 2 }}>
                    <Button
                      variant="contained"
                      size="large"
                      startIcon={<CalculateIcon />}
                      onClick={handleCalculate}
                      fullWidth
                      sx={{ py: 1.5 }}
                    >
                      人員配置時間の計算に進む
                    </Button>
                    <Button
                      variant="outlined"
                      size="large"
                      startIcon={<HomeIcon />}
                      onClick={handleHome}
                      fullWidth
                      sx={{ py: 1.5 }}
                    >
                      ホームに戻る
                    </Button>
                  </Stack>
                </Paper>
              </Box>
            )}

            {/* 計算中表示 */}
            {isCalculating && (
              <Paper elevation={0} sx={{ p: 4, border: 1, borderColor: 'divider', textAlign: 'center' }}>
                <Stack spacing={2} alignItems="center">
                  <CircularProgress size={48} />
                  <Typography variant="h6" color="text.secondary">
                    人員配置時間を計算中...
                  </Typography>
                </Stack>
              </Paper>
            )}
          </Stack>
        )}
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

