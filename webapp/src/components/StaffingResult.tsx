
import { useMemo, useState, type SyntheticEvent } from 'react';
import {
  Paper,
  Typography,
  Box,
  Divider,
  Button,
  Alert,
  Stack,
  Slider,
  Tooltip,
  Chip,
  Collapse,
  Tabs,
  Tab
} from '@mui/material';
import {
  OpenInNew as OpenInNewIcon,
  Info as InfoIcon,
  Apartment as ApartmentIcon,
  People as PeopleIcon,
  Schedule as ScheduleIcon,
  ExpandMore as ExpandMoreIcon,
  Tune as TuneIcon
} from '@mui/icons-material';
import { alpha, useTheme } from '@mui/material/styles';
import type { CalcResponse } from '../types/api';

type TabKey = 'weekly' | 'monthly';

const tabsSharedSx = {
  '& .MuiTabs-flexContainer': {
    gap: 1,
    flexWrap: { xs: 'wrap', sm: 'nowrap' }
  },
  '& .MuiTabs-indicator': {
    display: 'none'
  },
  '& .MuiTab-root': {
    minHeight: 'auto',
    px: 2.5,
    py: 1,
    borderRadius: '4px',
    border: '1px solid',
    borderColor: 'divider',
    textTransform: 'none',
    fontWeight: 600,
    fontSize: '0.9rem',
    alignSelf: 'flex-start'
  },
  '& .MuiTab-root.Mui-selected': {
    bgcolor: 'primary.main',
    color: 'primary.contrastText',
    borderColor: 'primary.main',
    boxShadow: '0 4px 12px rgba(25, 118, 210, 0.15)'
  },
  '& .MuiTab-root.Mui-disabled': {
    opacity: 0.4
  }
} as const;

export function StaffingResult({
  calcResponse,
  spreadsheetUrl,
  spreadsheetName,
  sewaninAllocation,
  onSewaninAllocationChange
}: {
  calcResponse: CalcResponse;
  spreadsheetUrl?: string;
  spreadsheetName?: string;
  sewaninAllocation: number;
  onSewaninAllocationChange: (value: number) => void;
}) {
  const [expanded, setExpanded] = useState(true);
  const [allocationExpanded, setAllocationExpanded] = useState(false);
  const [showDetailsMap, setShowDetailsMap] = useState<Record<number, boolean>>({});
  const [activeTabMap, setActiveTabMap] = useState<Record<number, TabKey>>({});

  const { facility, targetMonth, unitResults, totalStaffHours } = calcResponse;

  // ユニットを本館優先でソート（additionalNumber昇順）
  const sortedUnitResults = useMemo(() => {
    return [...unitResults].sort((a, b) => a.additionalNumber - b.additionalNumber);
  }, [unitResults]);

  // 最初のユニットからユニット情報を取得（通常1ユニットのみ）
  const firstUnit = sortedUnitResults[0];
  const unitLabel = firstUnit?.additionalNumber > 0
    ? `追加${firstUnit.additionalNumber}`
    : firstUnit?.additionalNumber === 0
      ? '本館'
      : '';
  const chipColor = firstUnit?.additionalNumber > 0 ? 'secondary' : 'primary';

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
    <Paper
      elevation={0}
      sx={{
        border: 1,
        borderColor: 'divider',
        borderRadius: 1,
        boxShadow: '0 2px 6px rgba(0, 0, 0, 0.06)',
        mb: 3,
        overflow: 'hidden',
        transition: 'box-shadow 250ms cubic-bezier(0.4, 0, 0.2, 1)',
        '&:hover': {
          boxShadow: '0 12px 36px rgba(25, 118, 210, 0.12)'
        }
      }}
    >
      <Box
        onClick={() => setExpanded((prev) => !prev)}
        sx={{
          bgcolor: 'background.paper',
          borderLeft: '4px solid',
          borderLeftColor: 'primary.main',
          borderBottom: 1,
          borderBottomColor: 'divider',
          px: { xs: 2, md: 3 },
          py: { xs: 2, md: 3 },
          cursor: 'pointer',
          transition: 'background-color 200ms ease',
          '&:hover': {
            bgcolor: 'grey.50'
          }
        }}
      >
        <Stack direction="row" justifyContent="space-between" alignItems="center" spacing={2}>
          <Stack direction="row" spacing={2} alignItems="center">
            <Box
              sx={{
                width: 44,
                height: 44,
                bgcolor: (theme) => alpha(theme.palette.primary.main, 0.12),
                borderRadius: 1,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center'
              }}
            >
              <ApartmentIcon sx={{ color: 'primary.main', fontSize: '1.75rem' }} />
            </Box>
            <Box>
              <Stack direction="row" alignItems="center" gap={1}>
                <Typography variant="h6" sx={{ fontSize: '1.3rem', fontWeight: 600, color: 'text.primary' }}>
                  {facility.displayName}
                </Typography>
                {unitLabel && (
                  <Chip
                    label={unitLabel}
                    color={chipColor}
                    variant="filled"
                    sx={{
                      height: 20,
                      px: 1,
                      fontSize: '0.7rem',
                      fontWeight: 600
                    }}
                  />
                )}
              </Stack>
              <Stack direction="row" spacing={1} alignItems="center" sx={{ mt: 0.5 }}>
                <Stack direction="row" spacing={0.5} alignItems="center">
                  <ScheduleIcon sx={{ fontSize: '1rem', color: 'text.secondary' }} />
                  <Typography variant="body2" sx={{ color: 'text.secondary', fontSize: '0.9rem' }}>
                    {targetMonth}
                  </Typography>
                </Stack>
                <Chip
                  label="計算結果"
                  size="small"
                  sx={{
                    height: 22,
                    bgcolor: (theme) => alpha(theme.palette.primary.main, 0.12),
                    color: 'primary.main',
                    fontSize: '0.75rem',
                    fontWeight: 600
                  }}
                />
              </Stack>
            </Box>
          </Stack>

          <Stack direction="row" spacing={1.5} alignItems="center">
            {spreadsheetUrl && (
              <Tooltip title="スプレッドシートを開く">
                <Button
                  variant="contained"
                  size="small"
                  href={spreadsheetUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  endIcon={<OpenInNewIcon fontSize="small" />}
                  onClick={(event) => event.stopPropagation()}
                  sx={{
                    bgcolor: 'primary.main',
                    color: 'primary.contrastText',
                    fontWeight: 600,
                    fontSize: '0.8rem',
                    px: 2,
                    py: 0.75,
                    borderRadius: '999px',
                    '&:hover': {
                      bgcolor: 'primary.dark'
                    }
                  }}
                >
                  {spreadsheetName || 'スプレッドシート'}
                </Button>
              </Tooltip>
            )}
            <ExpandMoreIcon
              sx={{
                fontSize: '1.7rem',
                color: 'text.secondary',
                transform: expanded ? 'rotate(180deg)' : 'rotate(0deg)',
                transition: 'transform 200ms ease'
              }}
            />
          </Stack>
        </Stack>
      </Box>
      <Collapse in={expanded} timeout="auto" unmountOnExit>
        <Box sx={{ p: { xs: 2, sm: 3 }, bgcolor: 'background.default' }}>
          <Stack spacing={3}>
            {/* ユニット構造の表示 */}
            <Box
              sx={{
                border: '1px solid',
                borderColor: 'divider',
                borderRadius: 2,
                bgcolor: 'background.paper',
                p: { xs: 2, sm: 3 },
                mx: { xs: 0, sm: 2 }
              }}
            >
              <Typography variant="subtitle2" sx={{ fontWeight: 600, mb: 2, color: 'text.secondary' }}>
                ユニット別 計算内訳
              </Typography>
              {sortedUnitResults.map((unit, index) => {
                const isMainUnit = unit.additionalNumber === 0;
                const isLastUnit = index === sortedUnitResults.length - 1;

                return (
                  <Box key={`tree-${index}`} sx={{ position: 'relative' }}>
                    <Stack direction="row" spacing={2} alignItems="center" sx={{ py: 1.5 }}>
                      {/* 左側の縦線とブランチ */}
                      <Box
                        sx={{
                          position: 'relative',
                          width: 40,
                          height: '100%',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'flex-end'
                        }}
                      >
                        {/* 縦線 */}
                        {!isLastUnit && (
                          <Box
                            sx={{
                              position: 'absolute',
                              left: 4,
                              top: '50%',
                              bottom: '-100%',
                              width: 2,
                              bgcolor: 'primary.main',
                              opacity: 0.3
                            }}
                          />
                        )}

                        {/* 横線 */}
                        <Box
                          sx={{
                            position: 'absolute',
                            left: 4,
                            top: '50%',
                            width: isLastUnit ? 20 : 20,
                            height: 2,
                            bgcolor: 'primary.main',
                            opacity: 0.5
                          }}
                        />

                        {/* 本館アイコンまたは追加アイコン */}
                        <Box
                          sx={{
                            position: 'absolute',
                            right: 0,
                            width: 24,
                            height: 24,
                            borderRadius: '50%',
                            bgcolor: isMainUnit ? 'primary.main' : 'secondary.main',
                            color: 'white',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            fontSize: '0.75rem',
                            fontWeight: 700,
                            boxShadow: 1
                          }}
                        >
                          {isMainUnit ? '本' : unit.additionalNumber}
                        </Box>
                      </Box>

                      {/* ユニット情報 */}
                      <Box sx={{ flex: 1 }}>
                        <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap">
                          <Typography variant="body1" sx={{ fontWeight: 600, color: 'text.primary' }}>
                            {unit.unitName}
                          </Typography>

                          {/* パターンラベル */}
                          <Chip
                            label={unit.patternLabel}
                            size="small"
                            color="info"
                            variant="outlined"
                            sx={{ fontSize: '0.7rem', height: 22 }}
                          />
                        </Stack>
                      </Box>
                    </Stack>
                  </Box>
                );
              })}
            </Box>

            {/* ユニット別の計算データと利用者平均 */}
            {sortedUnitResults.map((unit, index) => {
              const hasAdditionalNotation = /（追加\d+）|\(追加\d+\)/.test(unit.unitName);
              const displayUnitName =
                !hasAdditionalNotation && unit.additionalNumber > 0 ? `${unit.unitName}（追加${unit.additionalNumber}）` : unit.unitName;

              return (
                <Box key={`unit-detail-${index}`} sx={{ mx: { xs: 0, sm: 2 } }}>
                  <Stack spacing={2.5}>
                    <Stack
                      direction={{ xs: 'column', sm: 'row' }}
                      justifyContent="space-between"
                      alignItems={{ xs: 'flex-start', sm: 'center' }}
                      spacing={1.5}
                    >
                      <Box>
                        <Typography variant="subtitle1" sx={{ fontWeight: 600, fontSize: '1rem', color: 'text.primary' }}>
                          {displayUnitName}
                        </Typography>
                        <Stack direction="row" spacing={1} alignItems="center" sx={{ mt: 0.5 }}>
                          <Chip
                            label={unit.patternLabel}
                            size="small"
                            color="info"
                            variant="outlined"
                            sx={{ fontSize: '0.7rem', height: 22 }}
                          />
                          {unit.periodDetails && unit.periodDetails.data.length > 0 && (
                            <Typography variant="caption" color="text.secondary">
                              （{unit.periodDetails.data[0].year}年{unit.periodDetails.data[0].month}月〜{unit.periodDetails.data[unit.periodDetails.data.length - 1].year}年{unit.periodDetails.data[unit.periodDetails.data.length - 1].month}月）
                            </Typography>
                          )}
                        </Stack>
                      </Box>

                      {(unit.periodDetails || unit.fiscalYearData) && (
                        <Button
                          size="small"
                          onClick={(e) => {
                            e.stopPropagation();
                            setShowDetailsMap(prev => ({
                              ...prev,
                              [index]: !prev[index]
                            }));
                          }}
                          variant="outlined"
                          sx={{ fontSize: '0.8rem', px: 2, borderRadius: '999px' }}
                        >
                          {showDetailsMap[index] ? '詳細を閉じる' : '計算データを表示'}
                        </Button>
                      )}
                    </Stack>

                    {/* 計算データの表示 */}
                    {showDetailsMap[index] && unit.periodDetails && (
                      <Alert severity="info">
                        <Typography variant="subtitle2" sx={{ fontWeight: 600, mb: 1 }}>
                          {(() => {
                            const data = unit.periodDetails.data;
                            if (data.length === 0) return `過去${unit.periodDetails.months.length}ヶ月の利用データ`;
                            const first = data[0];
                            const last = data[data.length - 1];
                            return `過去${unit.periodDetails.months.length}ヶ月の利用データ（${first.year}年${first.month}月〜${last.year}年${last.month}月）`;
                          })()}
                        </Typography>
                        <Stack spacing={1} sx={{ maxHeight: 280, overflow: 'auto' }}>
                          {unit.periodDetails.data.map((monthData, idx) => (
                            <Box
                              key={`${monthData.year}-${monthData.month}-${idx}`}
                              sx={{
                                border: '1px solid',
                                borderColor: 'divider',
                                borderRadius: 1.5,
                                bgcolor: 'background.paper',
                                p: 1.5
                              }}
                            >
                              <Typography variant="caption" sx={{ fontWeight: 600 }}>
                                {monthData.year}年{monthData.month}月 / {monthData.days}日
                              </Typography>
                              <Box
                                sx={{
                                  display: 'grid',
                                  gridTemplateColumns: 'repeat(auto-fit, minmax(90px, 1fr))',
                                  gap: 1,
                                  mt: 1
                                }}
                              >
                                {Object.entries(monthData.byKubun).map(([kubun, days]) => (
                                  <Typography key={kubun} variant="caption" color="text.secondary">
                                    区分{kubun}: {days}日
                                  </Typography>
                                ))}
                                <Typography variant="caption" sx={{ fontWeight: 600 }}>
                                  合計 {monthData.total}日
                                </Typography>
                              </Box>
                            </Box>
                          ))}
                        </Stack>
                      </Alert>
                    )}

                    {showDetailsMap[index] && unit.fiscalYearData && (
                      <Alert severity="info">
                        <Typography variant="subtitle2" sx={{ fontWeight: 600, mb: 1 }}>
                          前年度確定値（{unit.fiscalYearData.fiscalYear}年度）
                        </Typography>
                        <Box sx={{ p: 1.5, borderRadius: 1.5, bgcolor: 'background.paper' }}>
                          <Typography variant="caption" sx={{ fontWeight: 600, display: 'block', mb: 1 }}>
                            確定平均利用人数: {unit.fiscalYearData.confirmedAverage ? (Math.ceil(unit.fiscalYearData.confirmedAverage * 10) / 10).toFixed(1) : '―'}人
                          </Typography>
                          <Divider sx={{ my: 1 }} />
                          <Typography variant="caption" color="text.secondary" display="block" gutterBottom>
                            区分別 確定平均
                          </Typography>
                          <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 1 }}>
                            {unit.fiscalYearData.confirmedAverageByKubun
                              ? Object.entries(unit.fiscalYearData.confirmedAverageByKubun).map(([kubun, avg]) => {
                                  const avgNum = typeof avg === 'number' ? avg : Number(avg || 0);
                                  const rounded = Math.ceil(avgNum * 10) / 10;
                                  return (
                                    <Typography key={kubun} variant="caption">
                                      区分{kubun}: {rounded.toFixed(1)}
                                    </Typography>
                                  );
                                })
                              : (
                                <Typography variant="caption" color="text.secondary">
                                  区分別データなし
                                </Typography>
                              )}
                          </Box>
                        </Box>
                      </Alert>
                    )}

                    {/* 利用者平均（区分別） */}
                    <Box
                      sx={{
                        border: '1px solid',
                        borderColor: 'divider',
                        borderRadius: 2,
                        bgcolor: 'background.paper',
                        boxShadow: '0 1px 3px rgba(0,0,0,0.06)',
                        p: { xs: 2, sm: 2.5 }
                      }}
                    >
                      <Stack
                        direction={{ xs: 'column', sm: 'row' }}
                        justifyContent="space-between"
                        spacing={2}
                        alignItems={{ xs: 'flex-start', sm: 'center' }}
                      >
                        <Stack direction="row" spacing={1} alignItems="center">
                          <PeopleIcon sx={{ fontSize: '1.1rem', color: 'primary.main' }} />
                          <Typography variant="subtitle2" sx={{ fontWeight: 600 }}>
                            利用者平均（区分別）
                          </Typography>
                        </Stack>
                        <Box
                          sx={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: 1,
                            bgcolor: 'primary.main',
                            color: 'primary.contrastText',
                            px: 2,
                            py: 0.75,
                            borderRadius: 1,
                            fontWeight: 500,
                            boxShadow: '0 2px 4px rgba(25, 118, 210, 0.2)'
                          }}
                        >
                          <Typography variant="caption" sx={{ opacity: 0.9 }}>
                            合計
                          </Typography>
                          <Typography variant="body1" sx={{ fontWeight: 600 }}>
                            {(Math.ceil(unit.average.total * 10) / 10).toFixed(1)}人
                          </Typography>
                        </Box>
                      </Stack>

                      <Box
                        sx={{
                          mt: 2,
                          display: 'grid',
                          gridTemplateColumns: { xs: 'repeat(2, 1fr)', sm: 'repeat(3, 1fr)', md: 'repeat(6, 1fr)' },
                          gap: 1.5
                        }}
                      >
                        {(['1以下', '2', '3', '4', '5', '6'] as const).map((kubun) => {
                          const avg = unit.average.byKubun[kubun] || 0;
                          const rounded = Math.ceil(avg * 10) / 10;
                          const hasValue = rounded > 0;

                          return (
                            <Box
                              key={kubun}
                              sx={{
                                border: '1px solid',
                                borderColor: hasValue ? '#90caf9' : 'transparent',
                                borderRadius: 1,
                                bgcolor: hasValue ? '#e3f2fd' : 'rgba(0, 0, 0, 0.04)',
                                textAlign: 'center',
                                py: 1.25,
                                px: 1,
                                transition: 'all 150ms ease'
                              }}
                            >
                              <Typography
                                variant="caption"
                                sx={{
                                  color: hasValue ? 'primary.main' : 'rgba(0, 0, 0, 0.38)',
                                  fontWeight: 500,
                                  textTransform: 'uppercase',
                                  letterSpacing: '0.08em',
                                  fontSize: '0.6875rem'
                                }}
                              >
                                区分{kubun}
                              </Typography>
                              <Typography
                                variant="body1"
                                sx={{
                                  fontWeight: 600,
                                  mt: 0.5,
                                  color: hasValue ? 'primary.main' : 'rgba(0, 0, 0, 0.38)',
                                  fontSize: hasValue ? '1.25rem' : '1rem'
                                }}
                              >
                                {rounded.toFixed(1)}
                              </Typography>
                            </Box>
                          );
                        })}
                      </Box>
                    </Box>

                    <Divider />

                    {/* 週間・月間配置時間タブ */}
                    <Box>
                      <Tabs
                        value={activeTabMap[index] || 'weekly'}
                        onChange={(_event: SyntheticEvent, newValue: string) => {
                          setActiveTabMap(prev => ({ ...prev, [index]: newValue as TabKey }));
                        }}
                        variant="scrollable"
                        allowScrollButtonsMobile
                        sx={tabsSharedSx}
                      >
                        <Tab label="週間の配置時間" value="weekly" />
                        <Tab label="月間の配置時間" value="monthly" disabled={!unit.monthlyStaffHours} />
                      </Tabs>

                      {/* 週間タブ */}
                      {(activeTabMap[index] || 'weekly') === 'weekly' && (
                        <Box sx={{ mt: 2 }}>
                          <Box
                            sx={{
                              display: 'grid',
                              gridTemplateColumns: { xs: '1fr', sm: 'repeat(3, 1fr)' },
                              gap: 2
                            }}
                          >
                            <StatCard
                              title="世話人"
                              value={unit.staffHours.sewanin}
                              unit="時間"
                              color="success.main"
                              breakdown={`平均利用人数 ${(Math.ceil(unit.average.total * 10) / 10).toFixed(1)}人 ÷ 6 × 40 = ${Math.ceil(unit.staffHours.sewanin)}時間`}
                            />
                            <StatCard
                              title="生活支援員"
                              value={unit.staffHours.seikatsu}
                              unit="時間"
                              color="info.main"
                              breakdown={(() => {
                                const k3 = (Math.ceil((unit.average.byKubun['3'] || 0) * 10) / 10).toFixed(1);
                                const k4 = (Math.ceil((unit.average.byKubun['4'] || 0) * 10) / 10).toFixed(1);
                                const k5 = (Math.ceil((unit.average.byKubun['5'] || 0) * 10) / 10).toFixed(1);
                                const k6 = (Math.ceil((unit.average.byKubun['6'] || 0) * 10) / 10).toFixed(1);
                                return `(区分3: ${k3}人 ÷ 9 + 区分4: ${k4}人 ÷ 6 + 区分5: ${k5}人 ÷ 4 + 区分6: ${k6}人 ÷ 2.5) × 40 = ${Math.ceil(unit.staffHours.seikatsu)}時間`;
                              })()}
                            />
                            <StatCard
                              title="人員配置体制加算"
                              value={unit.staffHours.kasanTotal}
                              unit="時間"
                              color="warning.main"
                              breakdown={`平均利用人数 ${(Math.ceil(unit.average.total * 10) / 10).toFixed(1)}人 ÷ 12 × 40 = ${Math.ceil(unit.staffHours.kasanTotal)}時間`}
                            />
                          </Box>
                        </Box>
                      )}

                      {/* 月間タブ */}
                      {(activeTabMap[index] || 'weekly') === 'monthly' && unit.monthlyStaffHours && (
                        <Box sx={{ mt: 2 }}>
                          <Stack spacing={2}>
                            <Typography variant="body2" color="text.secondary">
                              平日 {unit.monthlyStaffHours.weekdaysInMonth} 日 × 8 時間 = {Math.ceil(unit.monthlyStaffHours.totalMonthlyHours)} 時間
                            </Typography>
                            <Box
                              sx={{
                                display: 'grid',
                                gridTemplateColumns: { xs: '1fr', sm: 'repeat(3, 1fr)' },
                                gap: 2
                              }}
                            >
                              <StatCard
                                title="世話人"
                                value={unit.monthlyStaffHours.sewanin}
                                unit="時間"
                                color="success.main"
                                isMonthlyTime
                                kasanValue={unit.monthlyStaffHours.sewaninKasan}
                                breakdown={`平均利用人数 ${(Math.ceil(unit.average.total * 10) / 10).toFixed(1)}人 ÷ 6 × 月の日数 ${unit.monthlyStaffHours.weekdaysInMonth} 日 × 8 時間 = ${Math.ceil(unit.monthlyStaffHours.sewanin)}時間`}
                              />
                              <StatCard
                                title="生活支援員"
                                value={unit.monthlyStaffHours.seikatsu}
                                unit="時間"
                                color="info.main"
                                isMonthlyTime
                                kasanValue={unit.monthlyStaffHours.seikatsuKasan}
                                breakdown={(() => {
                                  const k3 = (Math.ceil((unit.average.byKubun['3'] || 0) * 10) / 10).toFixed(1);
                                  const k4 = (Math.ceil((unit.average.byKubun['4'] || 0) * 10) / 10).toFixed(1);
                                  const k5 = (Math.ceil((unit.average.byKubun['5'] || 0) * 10) / 10).toFixed(1);
                                  const k6 = (Math.ceil((unit.average.byKubun['6'] || 0) * 10) / 10).toFixed(1);
                                  return `(区分3: ${k3}人 ÷ 9 + 区分4: ${k4}人 ÷ 6 + 区分5: ${k5}人 ÷ 4 + 区分6: ${k6}人 ÷ 2.5) × 月の日数 ${unit.monthlyStaffHours.weekdaysInMonth} 日 × 8 時間 = ${Math.ceil(unit.monthlyStaffHours.seikatsu)}時間`;
                                })()}
                              />
                              <StatCard
                                title="人員配置体制加算"
                                value={unit.monthlyStaffHours.kasanTotal}
                                unit="時間"
                                color="warning.main"
                                isMonthlyTime
                                breakdown={`平均利用人数 ${(Math.ceil(unit.average.total * 10) / 10).toFixed(1)}人 ÷ 12 × 月の日数 ${unit.monthlyStaffHours.weekdaysInMonth} 日 × 8 時間 = ${Math.ceil(unit.monthlyStaffHours.kasanTotal)}時間`}
                              />
                            </Box>
                          </Stack>
                        </Box>
                      )}
                    </Box>
                  </Stack>

                  {index < sortedUnitResults.length - 1 && <Divider sx={{ my: 3 }} />}
                </Box>
              );
            })}

            <Divider />

            {/* 加算配分の調整 */}
            {totalStaffHours.kasanTotal > 0 && (
              <Box
                sx={{
                  border: '1px solid',
                  borderColor: 'divider',
                  borderRadius: 2,
                  bgcolor: 'background.paper',
                  boxShadow: '0 1px 3px rgba(0,0,0,0.06)',
                  overflow: 'hidden',
                  mx: { xs: 0, sm: 2 }
                }}
              >
                <Stack
                  onClick={() => setAllocationExpanded(!allocationExpanded)}
                  direction={{ xs: 'column', md: 'row' }}
                  justifyContent="space-between"
                  spacing={1}
                  alignItems={{ xs: 'flex-start', md: 'center' }}
                  sx={{
                    p: { xs: 2, sm: 2.5 },
                    cursor: 'pointer',
                    transition: 'background-color 200ms ease',
                    '&:hover': {
                      bgcolor: 'grey.50'
                    }
                  }}
                >
                  <Stack direction="row" alignItems="center" spacing={1}>
                    <TuneIcon sx={{ fontSize: '1.2rem', color: 'primary.main' }} />
                    <Typography variant="subtitle2" sx={{ fontWeight: 600, fontSize: '0.95rem' }}>
                      加算配分の調整
                    </Typography>
                    <Tooltip title="スライダーで世話人と生活支援員への配分比率を調整できます">
                      <InfoIcon sx={{ fontSize: '1rem', color: 'text.secondary' }} />
                    </Tooltip>
                    <ExpandMoreIcon
                      sx={{
                        transform: allocationExpanded ? 'rotate(180deg)' : 'rotate(0deg)',
                        transition: 'transform 0.3s',
                        color: 'text.secondary',
                        ml: 'auto'
                      }}
                    />
                  </Stack>
                  <Typography variant="body2" color="text.secondary">
                    合計 {Math.ceil(totalStaffHours.kasanTotal)} 時間
                  </Typography>
                </Stack>

                <Collapse in={allocationExpanded}>
                  <Box sx={{ px: { xs: 2, sm: 2.5 }, pb: { xs: 2, sm: 2.5 } }}>
                    <Box sx={{ mt: 2 }}>
                      <Stack direction="row" justifyContent="space-between" sx={{ mb: 1 }}>
                        <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 600 }}>
                          世話人 {sewaninAllocation}%
                        </Typography>
                        <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 600 }}>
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
                        sx={{
                          '& .MuiSlider-markLabel': { fontSize: '0.7rem' },
                          '& .MuiSlider-thumb': {
                            width: 16,
                            height: 16
                          }
                        }}
                      />
                    </Box>

                    <Box
                      sx={{
                        display: 'grid',
                        gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' },
                        gap: 2,
                        mt: 2
                      }}
                    >
                      <AllocationResult
                        label="世話人へ配分"
                        value={customAllocation.sewanin}
                        percentage={sewaninAllocation}
                        tone="success"
                      />
                      <AllocationResult
                        label="生活支援員へ配分"
                        value={customAllocation.seikatsu}
                        percentage={100 - sewaninAllocation}
                        tone="info"
                      />
                    </Box>
                  </Box>
                </Collapse>
              </Box>
            )}
          </Stack>
        </Box>
      </Collapse>
    </Paper>
  );
}

interface StatCardProps {
  title: string;
  value: number;
  unit?: string;
  color?: string;
  breakdown?: string;
  isMonthlyTime?: boolean;
  kasanValue?: number;
}

function StatCard({ title, value, unit, color, breakdown, isMonthlyTime, kasanValue }: StatCardProps) {
  const displayValue = Math.ceil(value);
  const finalDisplay =
    isMonthlyTime && kasanValue !== undefined && !title.includes('加算')
      ? `${displayValue}（${Math.ceil(kasanValue)}）`
      : displayValue;

  const accentColor = color || 'primary.main';

  return (
    <Paper
      variant="outlined"
      sx={{
        position: 'relative',
        overflow: 'hidden',
        borderRadius: 2,
        p: { xs: 2, sm: 2.5 },
        borderColor: 'divider',
        bgcolor: 'background.paper',
        boxShadow: '0 1px 3px rgba(0,0,0,0.06)',
        transition: 'transform 200ms ease, box-shadow 200ms ease',
        '&::before': {
          content: '""',
          position: 'absolute',
          left: 0,
          top: 0,
          bottom: 0,
          width: 4,
          bgcolor: accentColor,
          transition: 'width 200ms ease'
        },
        '&:hover': {
          transform: 'translateY(-2px)',
          boxShadow: '0 6px 16px rgba(25, 118, 210, 0.18)'
        },
        '&:hover::before': {
          width: 6
        }
      }}
    >
      <Stack spacing={1.5}>
        <Typography variant="subtitle2" sx={{ fontWeight: 600, color: 'text.secondary', fontSize: '0.85rem', letterSpacing: '0.02em' }}>
          {title}
        </Typography>
        <Box sx={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 1 }}>
          <Typography
            variant="h3"
            component="span"
            sx={{ fontSize: { xs: '1.75rem', md: '2rem' }, fontWeight: 400, color: accentColor }}
          >
            {finalDisplay}
          </Typography>
          {unit && (
            <Typography variant="body2" color="text.secondary" sx={{ fontWeight: 600 }}>
              {unit}
            </Typography>
          )}
        </Box>
        {breakdown && (
          <Typography variant="body2" color="text.secondary" sx={{ lineHeight: 1.5 }}>
            {breakdown}
          </Typography>
        )}
      </Stack>
    </Paper>
  );
}

function AllocationResult({
  label,
  value,
  percentage,
  tone
}: {
  label: string;
  value: number;
  percentage: number;
  tone: 'success' | 'info' | 'warning';
}) {
  const theme = useTheme();
  const accent = theme.palette[tone].main;
  const chipBg = alpha(accent, 0.12);
  const formattedValue = Number.isInteger(value) ? value.toString() : value.toFixed(1);

  return (
    <Paper
      variant="outlined"
      sx={{
        borderRadius: 2,
        borderColor: 'divider',
        bgcolor: 'background.paper',
        boxShadow: '0 1px 3px rgba(0,0,0,0.06)',
        p: { xs: 1.5, sm: 2 }
      }}
    >
      <Stack spacing={0.5}>
        <Typography variant="body2" color="text.secondary" sx={{ fontWeight: 600 }}>
          {label}
        </Typography>
        <Stack direction="row" justifyContent="space-between" alignItems="center">
          <Typography variant="body1" sx={{ fontWeight: 600, color: accent }}>
            {formattedValue}
            <Typography component="span" variant="body2" color="text.secondary" sx={{ ml: 0.5 }}>
              時間
            </Typography>
          </Typography>
          <Chip
            label={`${percentage}%`}
            size="small"
            sx={{
              bgcolor: chipBg,
              color: accent,
              fontWeight: 600,
              height: 22
            }}
          />
        </Stack>
      </Stack>
    </Paper>
  );
}
