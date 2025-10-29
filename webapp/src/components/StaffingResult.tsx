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
  Stack,
  Slider,
  Tooltip,
  Chip,
  Collapse
} from '@mui/material';
import {
  OpenInNew as OpenInNewIcon,
  Info as InfoIcon,
  Apartment as ApartmentIcon,
  People as PeopleIcon,
  AccessTime as AccessTimeIcon,
  ExpandMore as ExpandMoreIcon,
  Groups as GroupsIcon
} from '@mui/icons-material';
import type { CalcResponse, UnitResult } from '../types/api';

interface StaffingResultProps {
  calcResponse: CalcResponse;
  spreadsheetUrl?: string;
  spreadsheetName?: string;
  sewaninAllocation: number;
  onSewaninAllocationChange: (value: number) => void;
}

export function StaffingResult({ calcResponse, spreadsheetUrl, spreadsheetName, sewaninAllocation, onSewaninAllocationChange }: StaffingResultProps) {
  const [expanded, setExpanded] = useState(true); // 全体アコーディオンの開閉状態
  const unitExpanded = true; // ユニット別内訳は常に表示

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

  return (
    <Paper elevation={0} sx={{ border: 1, borderColor: 'divider', overflow: 'hidden' }}>
      {/* ヘッダー（白ベース+青アクセント） */}
      <Box
        sx={{
          bgcolor: 'white',
          borderLeft: '4px solid',
          borderLeftColor: 'primary.main',
          borderBottom: 1,
          borderBottomColor: 'divider',
          p: 2,
          cursor: 'pointer',
          '&:hover': {
            bgcolor: 'grey.50'
          }
        }}
        onClick={() => setExpanded(!expanded)}
      >
        <Stack direction="row" justifyContent="space-between" alignItems="center">
          <Stack direction="row" alignItems="center" spacing={2}>
            <Box
              sx={{
                width: 40,
                height: 40,
                bgcolor: '#e3f2fd',
                borderRadius: 1,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center'
              }}
            >
              <AccessTimeIcon sx={{ color: 'primary.main', fontSize: '1.5rem' }} />
            </Box>
            <Box>
              <Typography variant="h6" sx={{ fontSize: '1.25rem', fontWeight: 500, color: 'text.primary' }}>
                {facility.displayName}
              </Typography>
              <Typography variant="body2" sx={{ color: 'text.secondary', fontSize: '0.875rem', mt: 0.5 }}>
                <AccessTimeIcon sx={{ fontSize: '1rem', verticalAlign: 'middle', mr: 0.5 }} />
                {targetMonth}
                <Chip
                  label="計算結果"
                  size="small"
                  sx={{
                    ml: 1,
                    height: 20,
                    bgcolor: '#e3f2fd',
                    color: 'primary.main',
                    fontSize: '0.75rem',
                    fontWeight: 500
                  }}
                />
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
                  bgcolor: 'primary.main',
                  color: 'white',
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

          {/* 全体集計 - 週の配置時間 */}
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
                      <Divider />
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
                            value={100 - sewaninAllocation}
                            onChange={(_, value) => onSewaninAllocationChange(100 - (value as number))}
                            min={0}
                            max={100}
                            step={5}
                            marks={[{ value: 50, label: '50%' }]}
                            valueLabelDisplay="auto"
                            valueLabelFormat={(value) => `世話人 ${100 - value}%`}
                            sx={{ '& .MuiSlider-markLabel': { fontSize: '0.7rem' } }}
                          />
                        </Box>
                      </Box>

                      <Typography variant="body2" sx={{ fontWeight: 600, textAlign: 'center', fontSize: '0.85rem', mb: 0.5 }}>
                        配分結果
                      </Typography>
                      <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 1.5 }}>
                        <Card variant="outlined" sx={{ bgcolor: 'white' }}>
                          <CardContent sx={{ p: 1.5, '&:last-child': { pb: 1.5 }, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                            <Typography variant="body2" color="text.secondary" sx={{ fontSize: '0.9rem', fontWeight: 500 }}>
                              世話人へ配分
                            </Typography>
                            <Box sx={{ textAlign: 'right' }}>
                              <Typography variant="h6" component="div" sx={{ fontWeight: 600, fontSize: '1.2rem' }}>
                                {customAllocation.sewanin} <Typography component="span" variant="caption" color="text.secondary">時間</Typography>
                              </Typography>
                              <Typography variant="caption" color="success.main" sx={{ fontSize: '0.75rem', fontWeight: 600 }}>
                                {sewaninAllocation}%
                              </Typography>
                            </Box>
                          </CardContent>
                        </Card>
                        <Card variant="outlined" sx={{ bgcolor: 'white' }}>
                          <CardContent sx={{ p: 1.5, '&:last-child': { pb: 1.5 }, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                            <Typography variant="body2" color="text.secondary" sx={{ fontSize: '0.9rem', fontWeight: 500 }}>
                              生活支援員へ配分
                            </Typography>
                            <Box sx={{ textAlign: 'right' }}>
                              <Typography variant="h6" component="div" sx={{ fontWeight: 600, fontSize: '1.2rem' }}>
                                {customAllocation.seikatsu} <Typography component="span" variant="caption" color="text.secondary">時間</Typography>
                              </Typography>
                              <Typography variant="caption" color="info.main" sx={{ fontSize: '0.75rem', fontWeight: 600 }}>
                                {100 - sewaninAllocation}%
                              </Typography>
                            </Box>
                          </CardContent>
                        </Card>
                      </Box>
                    </>
                  )}
                </Stack>
              </CardContent>
            </Card>
          </Box>

          {/* 全体集計 - 月の配置時間 */}
          {totalStaffHours.monthlyStaffHours && (
            <Box>
              <Typography variant="h6" gutterBottom sx={{ fontWeight: 600, display: 'flex', alignItems: 'center', fontSize: '1rem', mb: 1 }}>
                <AccessTimeIcon sx={{ mr: 1, fontSize: '1.2rem', color: 'primary.main' }} />
                施設全体の配置時間（月）
              </Typography>
              <Card variant="outlined" sx={{ bgcolor: 'grey.50' }}>
                <CardContent sx={{ p: 1.5, '&:last-child': { pb: 1.5 } }}>
                  <Stack spacing={2}>
                    <Typography variant="body2" color="text.secondary" textAlign="center">
                      平日 {totalStaffHours.monthlyStaffHours.weekdaysInMonth}日 × 8時間 = {Math.ceil(totalStaffHours.monthlyStaffHours.totalMonthlyHours)}時間
                    </Typography>
                    <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: '1fr 1fr 1fr' }, gap: 2 }}>
                      <StatCard title="世話人 合計" value={totalStaffHours.monthlyStaffHours.sewanin} unit="時間" color="success.main" isMonthlyTime kasanValue={totalStaffHours.monthlyStaffHours.sewaninKasan} />
                      <StatCard title="生活支援員 合計" value={totalStaffHours.monthlyStaffHours.seikatsu} unit="時間" color="info.main" isMonthlyTime kasanValue={totalStaffHours.monthlyStaffHours.seikatsuKasan} />
                      <StatCard title="人員配置体制加算Ⅰ 合計" value={totalStaffHours.monthlyStaffHours.kasanTotal} unit="時間" color="warning.main" isMonthlyTime />
                    </Box>
                  </Stack>
                </CardContent>
              </Card>
            </Box>
          )}

          {/* ユニット別内訳 - インラインバッジスタイル */}
          <Box>
            <Box
              sx={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 1,
                fontSize: '1rem',
                fontWeight: 600,
                color: 'text.primary',
                padding: '8px 16px',
                bgcolor: 'background.paper',
                borderRadius: '4px',
                border: 1,
                borderColor: 'divider',
                mb: 0
              }}
            >
              <ApartmentIcon sx={{ fontSize: '1.25rem', color: 'primary.main' }} />
              <span>ユニット別 計算内訳</span>
            </Box>
            <Stack spacing={1.5} sx={{ mt: 2 }}>
              {(() => {
                // 同じ施設のユニットをグループ化
                  const unitGroups = new Map<string, UnitResult[]>();

                  unitResults.forEach(unit => {
                    // ユニット名から施設名を抽出（（追加N）を除去）
                    const baseName = unit.unitName.replace(/[（(]追加[1-9]?[）)]/g, '').trim();
                    if (!unitGroups.has(baseName)) {
                      unitGroups.set(baseName, []);
                    }
                    unitGroups.get(baseName)!.push(unit);
                  });

                  // グループごとに表示
                  return Array.from(unitGroups.values()).map((groupUnits, groupIndex) => {
                    const hasMultipleUnits = groupUnits.length > 1;
                    const baseName = groupUnits[0].unitName.replace(/[（(]追加[1-9]?[）)]/g, '').trim();

                    return (
                      <Box key={groupIndex}>
                        {/* グループヘッダー（複数ユニットの場合のみ） */}
                        {hasMultipleUnits && (
                          <Paper elevation={0} sx={{ p: 1.5, mb: 1, border: 1, borderColor: 'divider', bgcolor: 'grey.50' }}>
                            <Stack direction="row" spacing={1} alignItems="center">
                              <GroupsIcon color="primary" sx={{ fontSize: '1.2rem' }} />
                              <Box>
                                <Typography variant="subtitle2" sx={{ fontWeight: 600, fontSize: '0.9rem' }}>
                                  {baseName}
                                </Typography>
                                <Typography variant="caption" color="text.secondary">
                                  {groupUnits.length}ユニット
                                </Typography>
                              </Box>
                            </Stack>
                          </Paper>
                        )}

                        {/* ユニットカード */}
                        <Stack spacing={1.5}>
                          {groupUnits.map((unit, unitIndex) => {
                            const unitLabel = unit.additionalNumber > 0 ? `追加${unit.additionalNumber}` :
                                             unit.additionalNumber === 0 ? '本館' : '';

                            return (
                              <Box key={unitIndex}>
                                {hasMultipleUnits && (
                                  <Box sx={{ display: 'flex', alignItems: 'center', mb: 0.5, ml: 2 }}>
                                    <Box sx={{ width: 20, height: 20, mr: 1 }}>
                                      <Typography variant="caption" sx={{ fontFamily: 'monospace', fontSize: '1rem' }}>
                                        {unitIndex === groupUnits.length - 1 ? '└' : '├'}
                                      </Typography>
                                    </Box>
                                    <Chip
                                      label={unitLabel}
                                      size="small"
                                      color={unit.additionalNumber > 0 ? 'secondary' : 'primary'}
                                      variant="outlined"
                                      sx={{ fontWeight: 600, fontSize: '0.7rem', height: '20px' }}
                                    />
                                  </Box>
                                )}
                                <Box sx={{ ml: hasMultipleUnits ? 4 : 0 }}>
                                  <UnitResultCard unitResult={unit} />
                                </Box>
                              </Box>
                            );
                          })}
                        </Stack>
                      </Box>
                    );
                  });
                })()}
            </Stack>
          </Box>
        </Stack>
        </Box>
      </Collapse>
    </Paper>
  );
}

// ユニットごとの結果を表示するカード
function UnitResultCard({ unitResult }: { unitResult: UnitResult }) {
  const { unitName, additionalNumber, patternLabel, average, staffHours, monthlyStaffHours, periodDetails, fiscalYearData } = unitResult;
  const [showDetails, setShowDetails] = useState(false);

  // ユニット名の表示
  // GH名に既に（追加N）が含まれている場合はそのまま表示、含まれていない場合は追加
  const hasAdditionalInName = /[（(]追加[1-9]?[）)]/.test(unitName);
  const displayUnitName = (!hasAdditionalInName && additionalNumber > 0)
    ? `${unitName}（追加${additionalNumber}）`
    : unitName;

  return (
    <Card variant="outlined">
      <CardContent sx={{ p: 1.5, '&:last-child': { pb: 1.5 } }}>
        <Stack spacing={1.5}>
          <Stack direction="row" justifyContent="space-between" alignItems="flex-start">
            <Box>
              <Typography variant="subtitle1" sx={{ fontWeight: 600, fontSize: '0.95rem' }}>{displayUnitName}</Typography>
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
                  確定平均利用人数: {fiscalYearData.confirmedAverage ? (Math.ceil(fiscalYearData.confirmedAverage * 10) / 10).toFixed(1) : 'なし'}人
                </Typography>
                <Divider sx={{ my: 1 }} />
                <Typography variant="caption" color="text.secondary" display="block" gutterBottom>
                  区分別確定平均:
                </Typography>
                <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 1 }}>
                  {fiscalYearData.confirmedAverageByKubun ? Object.entries(fiscalYearData.confirmedAverageByKubun).map(([kubun, avg]) => {
                    const avgNum = typeof avg === 'number' ? avg : Number(avg || 0);
                    const roundedAvg = Math.ceil(avgNum * 10) / 10;
                    return (
                      <Typography key={kubun} variant="caption">
                        区分{kubun}: {roundedAvg.toFixed(1)}
                      </Typography>
                    );
                  }) : (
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
              {Object.entries(average.byKubun).map(([kubun, avg]) => {
                // 平均利用人数は小数第2位を切り上げて小数第1位まで表示
                const roundedAvg = Math.ceil(avg * 10) / 10;
                return (
                  <Box key={kubun}>
                    <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.7rem' }}>区分 {kubun}</Typography>
                    <Typography variant="subtitle1" sx={{ fontWeight: 600, fontSize: '0.95rem' }}>{roundedAvg.toFixed(1)}</Typography>
                  </Box>
                );
              })}
            </Box>
            <Divider sx={{ my: 1 }} />
            <Box textAlign="center">
              <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.75rem' }}>合計平均利用人数</Typography>
              <Typography variant="h5" sx={{ fontWeight: 600, color: 'primary.main', fontSize: '1.5rem' }}>
                {(Math.ceil(average.total * 10) / 10).toFixed(1)} <Typography component="span" variant="body2" color="text.secondary">人</Typography>
              </Typography>
            </Box>
          </Box>

          <Divider />

          {/* 人員配置時間（週） */}
          <Box>
            <Typography variant="subtitle2" gutterBottom sx={{ fontWeight: 600, display: 'flex', alignItems: 'center', fontSize: '0.85rem', mb: 0.5 }}>
              <AccessTimeIcon sx={{ mr: 0.5, fontSize: '1rem', color: 'text.secondary' }} />
              人員配置時間（週）
            </Typography>
            <Stack spacing={1}>
              <StatCard
                title="世話人"
                value={staffHours.sewanin}
                unit="時間"
                color="success.dark"
                breakdown={`平均利用人数 ${(Math.ceil(average.total * 10) / 10).toFixed(1)}人 ÷ 6 × 40 = ${Math.ceil(staffHours.sewanin)}時間`}
              />
              <StatCard
                title="生活支援員"
                value={staffHours.seikatsu}
                unit="時間"
                color="info.dark"
                breakdown={(() => {
                  const k3 = (Math.ceil(average.byKubun['3'] * 10) / 10).toFixed(1);
                  const k4 = (Math.ceil(average.byKubun['4'] * 10) / 10).toFixed(1);
                  const k5 = (Math.ceil(average.byKubun['5'] * 10) / 10).toFixed(1);
                  const k6 = (Math.ceil(average.byKubun['6'] * 10) / 10).toFixed(1);
                  return `(区分3: ${k3}人 ÷ 9 + 区分4: ${k4}人 ÷ 6 + 区分5: ${k5}人 ÷ 4 + 区分6: ${k6}人 ÷ 2.5) × 40 = ${Math.ceil(staffHours.seikatsu)}時間`;
                })()}
              />
              <StatCard
                title="人員配置体制加算Ⅰ"
                value={staffHours.kasanTotal}
                unit="時間"
                color="warning.dark"
                breakdown={`平均利用人数 ${(Math.ceil(average.total * 10) / 10).toFixed(1)}人 ÷ 12 × 40 = ${Math.ceil(staffHours.kasanTotal)}時間`}
              />
            </Stack>
          </Box>

          {/* 人員配置時間（月） */}
          {monthlyStaffHours && (
            <>
              <Divider />
              <Box>
                <Typography variant="subtitle2" gutterBottom sx={{ fontWeight: 600, display: 'flex', alignItems: 'center', fontSize: '0.85rem', mb: 0.5 }}>
                  <AccessTimeIcon sx={{ mr: 0.5, fontSize: '1rem', color: 'text.secondary' }} />
                  人員配置時間（月）
                </Typography>
                <Typography variant="caption" color="text.secondary" display="block" textAlign="center" sx={{ mb: 1 }}>
                  平日 {monthlyStaffHours.weekdaysInMonth}日 × 8時間 = {Math.ceil(monthlyStaffHours.totalMonthlyHours)}時間
                </Typography>
                <Stack spacing={1}>
                  <StatCard
                    title="世話人"
                    value={monthlyStaffHours.sewanin}
                    unit="時間"
                    color="success.dark"
                    isMonthlyTime
                    kasanValue={monthlyStaffHours.sewaninKasan}
                    breakdown={`平均利用人数 ${(Math.ceil(average.total * 10) / 10).toFixed(1)}人 ÷ 6 × 月の日数 ${monthlyStaffHours.weekdaysInMonth}日 × 8時間 = ${Math.ceil(monthlyStaffHours.sewanin)}時間`}
                  />
                  <StatCard
                    title="生活支援員"
                    value={monthlyStaffHours.seikatsu}
                    unit="時間"
                    color="info.dark"
                    isMonthlyTime
                    kasanValue={monthlyStaffHours.seikatsuKasan}
                    breakdown={(() => {
                      const k3 = (Math.ceil(average.byKubun['3'] * 10) / 10).toFixed(1);
                      const k4 = (Math.ceil(average.byKubun['4'] * 10) / 10).toFixed(1);
                      const k5 = (Math.ceil(average.byKubun['5'] * 10) / 10).toFixed(1);
                      const k6 = (Math.ceil(average.byKubun['6'] * 10) / 10).toFixed(1);
                      return `(区分3: ${k3}人 ÷ 9 + 区分4: ${k4}人 ÷ 6 + 区分5: ${k5}人 ÷ 4 + 区分6: ${k6}人 ÷ 2.5) × 月の日数 ${monthlyStaffHours.weekdaysInMonth}日 × 8時間 = ${Math.ceil(monthlyStaffHours.seikatsu)}時間`;
                    })()}
                  />
                  <StatCard
                    title="人員配置体制加算Ⅰ"
                    value={monthlyStaffHours.kasanTotal}
                    unit="時間"
                    color="warning.dark"
                    isMonthlyTime
                    breakdown={`平均利用人数 ${(Math.ceil(average.total * 10) / 10).toFixed(1)}人 ÷ 12 × 月の日数 ${monthlyStaffHours.weekdaysInMonth}日 × 8時間 = ${Math.ceil(monthlyStaffHours.kasanTotal)}時間`}
                  />
                </Stack>
              </Box>
            </>
          )}
        </Stack>
      </CardContent>
    </Card>
  );
}

// 数値を表示するシンプルなカード（1行レイアウト）
function StatCard({ title, value, unit, color, isMonthlyTime, kasanValue, breakdown }: { title: string, value: number, unit: string, color?: string, isMonthlyTime?: boolean, kasanValue?: number, breakdown?: string }) {
  // 時間は全て整数表示（切り上げ）
  const displayValue = Math.ceil(value);

  // 月の時間でkasanValueがある場合は「XX(YY)h」フォーマット
  const finalDisplay = (isMonthlyTime && kasanValue !== undefined && !title.includes('加算'))
    ? `${displayValue}(${Math.ceil(kasanValue)})`
    : displayValue;

  return (
    <Card variant="outlined" sx={{ flex: 1 }}>
      <CardContent sx={{ p: 2, '&:last-child': { pb: 2 } }}>
        <Stack direction="row" alignItems="center" justifyContent="space-between" spacing={1}>
          <Box sx={{ flex: 1 }}>
            <Typography variant="body1" color="text.secondary" sx={{ fontSize: '1rem', fontWeight: 500, mb: 0.25 }}>{title}</Typography>
            {breakdown && (
              <Typography variant="body2" color="text.secondary" sx={{ fontSize: '0.85rem', lineHeight: 1.3 }}>
                {breakdown}
              </Typography>
            )}
          </Box>
          <Typography variant="h5" component="div" sx={{ fontWeight: 700, color: color || 'text.primary', fontSize: '1.5rem', whiteSpace: 'nowrap' }}>
            {finalDisplay} <Typography component="span" variant="body2" color="text.secondary" sx={{ fontSize: '1rem', fontWeight: 400 }}>{unit}</Typography>
          </Typography>
        </Stack>
      </CardContent>
    </Card>
  );
}
