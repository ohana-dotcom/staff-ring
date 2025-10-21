import { useMemo, useState } from 'react';
import {
  Paper,
  Typography,
  Box,
  Card,
  CardContent,
  Divider,
  Button,
  Alert,
  Snackbar,
  Stack,
  Slider,
  Tooltip,
  Chip,
  Collapse,
  IconButton
} from '@mui/material';
import {
  CheckCircle as CheckCircleIcon,
  OpenInNew as OpenInNewIcon,
  Info as InfoIcon,
  Apartment as ApartmentIcon,
  People as PeopleIcon,
  AccessTime as AccessTimeIcon,
  ExpandMore as ExpandMoreIcon
} from '@mui/icons-material';
import type { CalcResponse, UnitResult } from '../types/api';
import { apiClient } from '../lib/api';

interface StaffingResultProps {
  calcResponse: CalcResponse;
  spreadsheetUrl?: string;
  spreadsheetName?: string;
}

export function StaffingResult({ calcResponse, spreadsheetUrl, spreadsheetName }: StaffingResultProps) {
  const [showSuccess, setShowSuccess] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sewaninAllocation, setSewaninAllocation] = useState(50); // 世話人への配分率（%）
  const [expanded, setExpanded] = useState(true); // アコーディオンの開閉状態
  const [isSaving, setIsSaving] = useState(false); // 保存中フラグ

  const { facility, targetMonth, unitResults, totalStaffHours } = calcResponse;

  // カスタム配分を計算
  const customAllocation = useMemo(() => {
    const kasanTotal = totalStaffHours.kasanTotal || 0;
    const sewaninHours = Number((kasanTotal * sewaninAllocation / 100).toFixed(2));
    const seikatsuHours = Number((kasanTotal - sewaninHours).toFixed(2));
    return {
      sewanin: sewaninHours,
      seikatsu: seikatsuHours
    };
  }, [totalStaffHours.kasanTotal, sewaninAllocation]);

  // 計算結果を保存する関数
  const handleSaveCalculationResults = async () => {
    try {
      setIsSaving(true);
      setError(null);

      // targetMonthから年と月を抽出
      const [year, month] = targetMonth.split('-').map(Number);

      // 全ユニットの平均人数を合算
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

      unitResults.forEach(unit => {
        Object.keys(unit.average.byKubun).forEach(kubun => {
          totalAverage.byKubun[kubun as keyof typeof totalAverage.byKubun] += unit.average.byKubun[kubun as keyof typeof unit.average.byKubun] || 0;
        });
        totalAverage.total += unit.average.total || 0;
      });

      await apiClient.saveCalculationResults({
        ghId: facility.ghCode,
        targetYear: year,
        targetMonth: month,
        results: {
          average: totalAverage,
          staffHours: totalStaffHours,
          allocation: customAllocation
        }
      });

      setShowSuccess(true);
    } catch (err) {
      console.error('保存エラー:', err);
      setError(err instanceof Error ? err.message : '保存に失敗しました');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Paper elevation={0} sx={{ border: 1, borderColor: 'divider', overflow: 'hidden' }}>
      {/* ヘッダー（クリックで開閉） */}
      <Box
        sx={{
          bgcolor: 'primary.main',
          color: 'white',
          p: 1.5,
          cursor: 'pointer',
          '&:hover': {
            bgcolor: 'primary.dark'
          }
        }}
        onClick={() => setExpanded(!expanded)}
      >
        <Stack direction="row" justifyContent="space-between" alignItems="center">
          <Stack direction="row" alignItems="center" spacing={1}>
            <IconButton
              size="small"
              sx={{
                color: 'white',
                transform: expanded ? 'rotate(180deg)' : 'rotate(0deg)',
                transition: 'transform 0.3s'
              }}
            >
              <ExpandMoreIcon />
            </IconButton>
            <Box>
              <Typography variant="h6" sx={{ fontSize: '1.1rem' }}>{facility.displayName} - 計算結果</Typography>
              <Typography variant="body2" sx={{ opacity: 0.9, fontSize: '0.85rem' }}>
                対象月: {targetMonth}
              </Typography>
            </Box>
          </Stack>
          {spreadsheetUrl && (
            <Tooltip title="スプレッドシートを開く">
              <Button
                variant="contained"
                size="small"
                href={spreadsheetUrl}
                target="_blank"
                rel="noopener noreferrer"
                endIcon={<OpenInNewIcon fontSize="small" />}
                onClick={(e) => e.stopPropagation()}
                sx={{
                  bgcolor: 'white',
                  color: 'primary.main',
                  fontWeight: 600,
                  fontSize: '0.75rem',
                  py: 0.5,
                  px: 1.5,
                  '&:hover': {
                    bgcolor: 'rgba(255, 255, 255, 0.9)',
                  }
                }}
              >
                {spreadsheetName || 'スプレッドシート'}
              </Button>
            </Tooltip>
          )}
        </Stack>
      </Box>

      <Collapse in={expanded}>
        <Box sx={{ p: 1.5 }}>
        <Stack spacing={2}>

          {/* 全体集計 */}
          <Box>
            <Typography variant="h6" gutterBottom sx={{ fontWeight: 600, display: 'flex', alignItems: 'center', fontSize: '1rem', mb: 1 }}>
              <AccessTimeIcon sx={{ mr: 1, fontSize: '1.2rem', color: 'primary.main' }} />
              施設全体の配置時間（週）
            </Typography>
            <Card variant="outlined" sx={{ bgcolor: 'grey.50' }}>
              <CardContent sx={{ p: 1.5, '&:last-child': { pb: 1.5 } }}>
                <Stack spacing={2}>
                  <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: '1fr 1fr 1fr' }, gap: 2 }}>
                    <StatCard title="世話人 合計" value={totalStaffHours.sewanin} unit="時間" color="success.main" />
                    <StatCard title="生活支援員 合計" value={totalStaffHours.seikatsu} unit="時間" color="info.main" />
                    <StatCard title="人員配置体制加算Ⅰ 合計" value={totalStaffHours.kasanTotal} unit="時間" color="warning.main" />
                  </Box>

                  {totalStaffHours.kasanTotal > 0 && (
                    <>
                      <Divider sx={{ fontSize: '0.85rem' }}>加算配分調整</Divider>
                      <Box>
                        <Stack direction="row" alignItems="center" spacing={0.5} sx={{ mb: 1, justifyContent: 'center' }}>
                          <Typography variant="body2" sx={{ fontWeight: 600, fontSize: '0.9rem' }}>
                            加算配分調整
                          </Typography>
                          <Tooltip title="スライダーで世話人と生活支援員への配分比率を調整できます">
                            <InfoIcon sx={{ fontSize: '1rem' }} color="action" />
                          </Tooltip>
                        </Stack>

                        <Box sx={{ px: { xs: 0, sm: 2 }, mb: 0.5 }}>
                          <Stack direction="row" justifyContent="space-between" sx={{ mb: 0.5 }}>
                            <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.75rem' }}>
                              世話人 {sewaninAllocation}%
                            </Typography>
                            <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.75rem' }}>
                              生活支援員 {100 - sewaninAllocation}%
                            </Typography>
                          </Stack>
                          <Slider
                            value={sewaninAllocation}
                            onChange={(_, value) => setSewaninAllocation(value as number)}
                            min={0}
                            max={100}
                            step={5}
                            marks={[{ value: 0, label: '0%' }, { value: 50, label: '50%' }, { value: 100, label: '100%' }]}
                            valueLabelDisplay="auto"
                            valueLabelFormat={(value) => `${value}%`}
                            sx={{ '& .MuiSlider-markLabel': { fontSize: '0.7rem' } }}
                          />
                        </Box>
                      </Box>

                      <Typography variant="body2" sx={{ fontWeight: 600, textAlign: 'center', fontSize: '0.85rem', mb: 0.5 }}>
                        配分結果
                      </Typography>
                      <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 1.5 }}>
                        <Card variant="outlined" sx={{ bgcolor: 'white' }}>
                          <CardContent sx={{ p: 1, '&:last-child': { pb: 1 } }}>
                            <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.7rem' }}>
                              世話人へ配分
                            </Typography>
                            <Typography variant="h6" sx={{ fontWeight: 600, fontSize: '1.1rem' }}>
                              {customAllocation.sewanin} 時間
                            </Typography>
                            <Typography variant="caption" color="success.main" sx={{ fontSize: '0.7rem' }}>
                              {sewaninAllocation}%
                            </Typography>
                          </CardContent>
                        </Card>
                        <Card variant="outlined" sx={{ bgcolor: 'white' }}>
                          <CardContent sx={{ p: 1, '&:last-child': { pb: 1 } }}>
                            <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.7rem' }}>
                              生活支援員へ配分
                            </Typography>
                            <Typography variant="h6" sx={{ fontWeight: 600, fontSize: '1.1rem' }}>
                              {customAllocation.seikatsu} 時間
                            </Typography>
                            <Typography variant="caption" color="info.main" sx={{ fontSize: '0.7rem' }}>
                              {100 - sewaninAllocation}%
                            </Typography>
                          </CardContent>
                        </Card>
                      </Box>
                    </>
                  )}

                  {/* 計算結果を保存ボタン */}
                  <Box sx={{ mt: 2, textAlign: 'center' }}>
                    <Button
                      variant="contained"
                      color="primary"
                      size="medium"
                      onClick={handleSaveCalculationResults}
                      disabled={isSaving}
                      sx={{ fontWeight: 600, px: 3 }}
                    >
                      {isSaving ? '保存中...' : '計算結果を保存'}
                    </Button>
                    <Typography variant="caption" color="text.secondary" display="block" sx={{ mt: 1 }}>
                      行28-37に平均人数と配置時間を保存します
                    </Typography>
                  </Box>
                </Stack>
              </CardContent>
            </Card>
          </Box>

          {/* ユニット別内訳 */}
          <Box>
            <Typography variant="h6" gutterBottom sx={{ fontWeight: 600, display: 'flex', alignItems: 'center', fontSize: '1rem', mb: 1 }}>
              <ApartmentIcon sx={{ mr: 1, fontSize: '1.2rem', color: 'primary.main' }} />
              ユニット別 計算内訳
            </Typography>
            <Stack spacing={1.5}>
              {unitResults.map((unit, index) => (
                <UnitResultCard key={index} unitResult={unit} />
              ))}
            </Stack>
          </Box>
        </Stack>
        </Box>
      </Collapse>

      {/* 通知 */}
      <Snackbar
        open={showSuccess}
        autoHideDuration={3000}
        onClose={() => setShowSuccess(false)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
      >
        <Alert onClose={() => setShowSuccess(false)} severity="success" sx={{ width: '100%' }}>
          <Stack direction="row" spacing={1} alignItems="center">
            <CheckCircleIcon />
            <span>スプレッドシートに計算結果を保存しました</span>
          </Stack>
        </Alert>
      </Snackbar>
      <Snackbar
        open={!!error}
        autoHideDuration={5000}
        onClose={() => setError(null)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
      >
        <Alert onClose={() => setError(null)} severity="error" sx={{ width: '100%' }}>
          {error}
        </Alert>
      </Snackbar>
    </Paper>
  );
}

// ユニットごとの結果を表示するカード
function UnitResultCard({ unitResult }: { unitResult: UnitResult }) {
  const { unitName, patternLabel, average, staffHours, periodDetails, fiscalYearData } = unitResult;
  const [showDetails, setShowDetails] = useState(false);

  return (
    <Card variant="outlined">
      <CardContent sx={{ p: 1.5, '&:last-child': { pb: 1.5 } }}>
        <Stack spacing={1.5}>
          <Stack direction="row" justifyContent="space-between" alignItems="flex-start">
            <Box>
              <Typography variant="subtitle1" sx={{ fontWeight: 600, fontSize: '0.95rem' }}>{unitName}</Typography>
              <Chip label={patternLabel} size="small" color="info" variant="outlined" sx={{ fontSize: '0.7rem', height: '20px' }} />
            </Box>
            {(periodDetails || fiscalYearData) && (
              <Button
                size="small"
                onClick={() => setShowDetails(!showDetails)}
                variant="outlined"
                sx={{ fontSize: '0.7rem', py: 0.25, px: 1 }}
              >
                {showDetails ? '詳細を閉じる' : '計算データを表示'}
              </Button>
            )}
          </Stack>

          {/* 過去データ詳細表示 */}
          {showDetails && periodDetails && (
            <Alert severity="info" sx={{ mt: 1 }}>
              <Typography variant="subtitle2" gutterBottom sx={{ fontWeight: 600 }}>
                使用データ（過去{periodDetails.months.length}ヶ月）
              </Typography>
              <Stack spacing={1} sx={{ mt: 2, maxHeight: 300, overflow: 'auto' }}>
                {periodDetails.data.map((monthData, idx) => (
                  <Box key={idx} sx={{ p: 1.5, bgcolor: 'background.paper', borderRadius: 1, border: 1, borderColor: 'divider' }}>
                    <Typography variant="caption" sx={{ fontWeight: 600 }}>
                      {monthData.year}年{monthData.month}月（{monthData.days}日）
                    </Typography>
                    <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(80px, 1fr))', gap: 1, mt: 0.5 }}>
                      {Object.entries(monthData.byKubun).map(([kubun, days]) => (
                        <Typography key={kubun} variant="caption" color="text.secondary">
                          区分{kubun}: {days}日
                        </Typography>
                      ))}
                      <Typography variant="caption" sx={{ fontWeight: 600 }}>
                        合計: {monthData.total}日
                      </Typography>
                    </Box>
                  </Box>
                ))}
              </Stack>
            </Alert>
          )}

          {showDetails && fiscalYearData && (
            <Alert severity="info" sx={{ mt: 1 }}>
              <Typography variant="subtitle2" gutterBottom sx={{ fontWeight: 600 }}>
                前年度確定値（{fiscalYearData.fiscalYear}）
              </Typography>
              <Box sx={{ mt: 1, p: 1.5, bgcolor: 'background.paper', borderRadius: 1 }}>
                <Typography variant="caption" sx={{ fontWeight: 600, display: 'block', mb: 1 }}>
                  確定平均利用人数: {fiscalYearData.confirmedAverage?.toFixed(2) || 'なし'}人
                </Typography>
                <Divider sx={{ my: 1 }} />
                <Typography variant="caption" color="text.secondary" display="block" gutterBottom>
                  区分別確定平均:
                </Typography>
                <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 1 }}>
                  {fiscalYearData.confirmedAverageByKubun ? Object.entries(fiscalYearData.confirmedAverageByKubun).map(([kubun, avg]) => (
                    <Typography key={kubun} variant="caption">
                      区分{kubun}: {typeof avg === 'number' ? avg.toFixed(2) : Number(avg || 0).toFixed(2)}
                    </Typography>
                  )) : (
                    <Typography variant="caption" color="text.secondary">
                      区分別データなし
                    </Typography>
                  )}
                </Box>
              </Box>
            </Alert>
          )}

          <Divider />

          {/* 平均利用人数 */}
          <Box>
            <Typography variant="subtitle2" gutterBottom sx={{ fontWeight: 600, display: 'flex', alignItems: 'center', fontSize: '0.85rem', mb: 0.5 }}>
              <PeopleIcon sx={{ mr: 0.5, fontSize: '1rem', color: 'text.secondary' }} />
              平均利用人数
            </Typography>
            <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr 1fr', sm: '1fr 1fr 1fr 1fr' }, gap: 1, mb: 1, textAlign: 'center' }}>
              {Object.entries(average.byKubun).map(([kubun, avg]) => (
                <Box key={kubun}>
                  <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.7rem' }}>区分 {kubun}</Typography>
                  <Typography variant="subtitle1" sx={{ fontWeight: 600, fontSize: '0.95rem' }}>{avg.toFixed(2)}</Typography>
                </Box>
              ))}
            </Box>
            <Divider sx={{ my: 1 }} />
            <Box textAlign="center">
              <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.75rem' }}>合計平均利用人数</Typography>
              <Typography variant="h5" sx={{ fontWeight: 600, color: 'primary.main', fontSize: '1.5rem' }}>
                {average.total.toFixed(2)} <Typography component="span" variant="body2" color="text.secondary">人</Typography>
              </Typography>
            </Box>
          </Box>

          <Divider />

          {/* 人員配置時間 */}
          <Box>
            <Typography variant="subtitle2" gutterBottom sx={{ fontWeight: 600, display: 'flex', alignItems: 'center', fontSize: '0.85rem', mb: 0.5 }}>
              <AccessTimeIcon sx={{ mr: 0.5, fontSize: '1rem', color: 'text.secondary' }} />
              人員配置時間（週）
            </Typography>
            <Stack spacing={1}>
              <StatCard title="世話人" value={staffHours.sewanin} unit="時間" color="success.dark" />
              <StatCard title="生活支援員" value={staffHours.seikatsu} unit="時間" color="info.dark" />
              <StatCard title="人員配置体制加算Ⅰ" value={staffHours.kasanTotal} unit="時間" color="warning.dark" />
            </Stack>
          </Box>
        </Stack>
      </CardContent>
    </Card>
  );
}

// 数値を表示するシンプルなカード
function StatCard({ title, value, unit, color }: { title: string, value: number, unit: string, color?: string }) {
  return (
    <Card variant="outlined" sx={{ flex: 1 }}>
      <CardContent sx={{ textAlign: 'center', p: 1, '&:last-child': { pb: 1 } }}>
        <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.75rem' }}>{title}</Typography>
        <Typography variant="h6" component="div" sx={{ fontWeight: 600, color: color || 'text.primary', fontSize: '1.1rem' }}>
          {value.toFixed(1)} <Typography component="span" variant="caption" color="text.secondary">{unit}</Typography>
        </Typography>
      </CardContent>
    </Card>
  );
}
