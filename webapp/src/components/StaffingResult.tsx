
import { useMemo, useState, type SyntheticEvent, type ReactNode } from 'react';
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
  Collapse,
  Tabs,
  Tab
} from '@mui/material';
import {
  OpenInNew as OpenInNewIcon,
  Info as InfoIcon,
  Apartment as ApartmentIcon,
  People as PeopleIcon,
  AccessTime as AccessTimeIcon,
  Schedule as ScheduleIcon,
  ExpandMore as ExpandMoreIcon,
  Tune as TuneIcon
} from '@mui/icons-material';
import { alpha, useTheme } from '@mui/material/styles';
import type { CalcResponse, UnitResult } from '../types/api';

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

interface TabPanelProps {
  current: TabKey;
  value: TabKey;
  children: ReactNode;
}

function TabPanel({ current, value, children }: TabPanelProps) {
  if (current !== value) {
    return null;
  }

  return (
    <Box sx={{ mt: 2 }}>
      {children}
    </Box>
  );
}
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
  const [activeTotalTab, setActiveTotalTab] = useState<TabKey>('weekly');
  const [unitBreakdownExpanded, setUnitBreakdownExpanded] = useState(false);
  const [allocationExpanded, setAllocationExpanded] = useState(false);

  const { facility, targetMonth, unitResults, totalStaffHours } = calcResponse;
  const hasMonthlyTotals = Boolean(totalStaffHours.monthlyStaffHours);

  // 最初のユニットからユニット情報を取得（通常1ユニットのみ）
  const firstUnit = unitResults[0];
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

  const groupedUnits = useMemo(() => {
    const map = new Map<string, UnitResult[]>();

    unitResults.forEach((unit) => {
      const baseName = getBaseUnitName(unit.unitName);
      if (!map.has(baseName)) {
        map.set(baseName, []);
      }
      map.get(baseName)!.push(unit);
    });

    return Array.from(map.entries()).map(([baseName, units]) => ({
      baseName,
      units
    }));
  }, [unitResults]);

  const handleTotalTabChange = (_event: SyntheticEvent, newValue: string) => {
    setActiveTotalTab(newValue as TabKey);
  };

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
            <Box>
              <Tabs
                value={activeTotalTab}
                onChange={handleTotalTabChange}
                variant="scrollable"
                allowScrollButtonsMobile
                sx={tabsSharedSx}
              >
                <Tab label="週間の配置時間" value="weekly" />
                <Tab label="月間の配置時間" value="monthly" disabled={!hasMonthlyTotals} />
              </Tabs>

              <TabPanel current={activeTotalTab} value="weekly">
                <Stack spacing={2.5}>
                  <Typography variant="subtitle1" sx={{ fontWeight: 600, color: 'text.primary' }}>
                    施設全体の週間配置時間
                  </Typography>

                  <Box
                    sx={{
                      display: 'grid',
                      gridTemplateColumns: { xs: '1fr', md: 'repeat(3, 1fr)' },
                      gap: 2
                    }}
                  >
                    <StatCard title="世話人" value={totalStaffHours.sewanin} unit="時間" color="success.main" />
                    <StatCard title="生活支援員" value={totalStaffHours.seikatsu} unit="時間" color="info.main" />
                    <StatCard title="人員配置体制加算" value={totalStaffHours.kasanTotal} unit="時間" color="warning.main" />
                  </Box>

                  {totalStaffHours.kasanTotal > 0 && (
                    <Box
                      sx={{
                        border: '1px solid',
                        borderColor: 'divider',
                        borderRadius: 2,
                        bgcolor: 'background.paper',
                        boxShadow: '0 1px 3px rgba(0,0,0,0.06)',
                        overflow: 'hidden'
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
              </TabPanel>
              <TabPanel current={activeTotalTab} value="monthly">
                {hasMonthlyTotals && totalStaffHours.monthlyStaffHours && (
                  <Stack spacing={2.5}>
                    <Typography variant="subtitle1" sx={{ fontWeight: 600, color: 'text.primary' }}>
                      施設全体の月間配置時間
                    </Typography>

                    <Typography variant="body2" color="text.secondary">
                      平日 {totalStaffHours.monthlyStaffHours.weekdaysInMonth} 日 × 8 時間 = {Math.ceil(totalStaffHours.monthlyStaffHours.totalMonthlyHours)} 時間
                    </Typography>

                    <Box
                      sx={{
                        display: 'grid',
                        gridTemplateColumns: { xs: '1fr', md: 'repeat(3, 1fr)' },
                        gap: 2
                      }}
                    >
                      <StatCard
                        title="世話人"
                        value={totalStaffHours.monthlyStaffHours.sewanin}
                        unit="時間"
                        color="success.main"
                        isMonthlyTime
                        kasanValue={totalStaffHours.monthlyStaffHours.sewaninKasan}
                      />
                      <StatCard
                        title="生活支援員"
                        value={totalStaffHours.monthlyStaffHours.seikatsu}
                        unit="時間"
                        color="info.main"
                        isMonthlyTime
                        kasanValue={totalStaffHours.monthlyStaffHours.seikatsuKasan}
                      />
                      <StatCard
                        title="人員配置体制加算"
                        value={totalStaffHours.monthlyStaffHours.kasanTotal}
                        unit="時間"
                        color="warning.main"
                        isMonthlyTime
                      />
                    </Box>
                  </Stack>
                )}
              </TabPanel>
            </Box>
            <Box>
              <Stack direction="row" spacing={2} alignItems="center" sx={{ mb: 2 }}>
                <Box
                  onClick={() => setUnitBreakdownExpanded(!unitBreakdownExpanded)}
                  sx={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 1,
                    fontSize: '1rem',
                    fontWeight: 600,
                    color: 'text.primary',
                    px: 2,
                    py: 1,
                    bgcolor: 'background.paper',
                    borderRadius: 2,
                    border: '1px solid',
                    borderColor: 'divider',
                    boxShadow: '0 1px 3px rgba(0,0,0,0.05)',
                    cursor: 'pointer',
                    transition: 'background-color 200ms ease',
                    '&:hover': {
                      bgcolor: 'grey.50'
                    }
                  }}
                >
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                    <ApartmentIcon sx={{ fontSize: '1.2rem', color: 'primary.main' }} />
                    ユニット別 計算内訳
                  </Box>
                  <ExpandMoreIcon
                    sx={{
                      transform: unitBreakdownExpanded ? 'rotate(180deg)' : 'rotate(0deg)',
                      transition: 'transform 0.3s',
                      color: 'text.secondary'
                    }}
                  />
                </Box>
              </Stack>

              <Collapse in={unitBreakdownExpanded}>
                <Stack spacing={2.5}>
                  {groupedUnits.map(({ baseName, units }, index) => {
                  const hasMultipleUnits = units.length > 1;

                  return (
                    <Box key={baseName || index}>
                      {hasMultipleUnits && (
                        <Paper
                          elevation={0}
                          sx={{
                            border: '1px solid',
                            borderColor: 'divider',
                            borderRadius: 2,
                            bgcolor: (theme) => alpha(theme.palette.primary.main, 0.08),
                            px: 2,
                            py: 1.5,
                            mb: 1.5
                          }}
                        >
                          <Stack direction="row" spacing={1.5} alignItems="center">
                            <GroupsIcon sx={{ fontSize: '1.2rem', color: 'primary.main' }} />
                            <Box>
                              <Typography variant="subtitle2" sx={{ fontWeight: 600 }}>
                                {baseName}
                              </Typography>
                              <Typography variant="caption" color="text.secondary">
                                {units.length} ユニット
                              </Typography>
                            </Box>
                          </Stack>
                        </Paper>
                      )}

                      <Stack spacing={2}>
                        {units.map((unit, unitIndex) => {
                          const unitLabel =
                            unit.additionalNumber > 0
                              ? `追加${unit.additionalNumber}`
                              : unit.additionalNumber === 0
                                ? '本館'
                                : '';

                          return (
                            <Box key={`${unit.unitName}-${unitIndex}`}>
                              {hasMultipleUnits && (
                                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1, ml: 2 }}>
                                  <Box
                                    sx={{
                                      width: 20,
                                      height: 1,
                                      bgcolor: 'divider'
                                    }}
                                  />
                                  {unitLabel && (
                                    <Chip
                                      label={unitLabel}
                                      size="small"
                                      color={unit.additionalNumber > 0 ? 'secondary' : 'primary'}
                                      variant="outlined"
                                      sx={{ fontWeight: 600, fontSize: '0.7rem', height: 22 }}
                                    />
                                  )}
                                </Box>
                              )}
                              <Box sx={{ ml: hasMultipleUnits ? 3 : 0 }}>
                                <UnitResultCard unitResult={unit} />
                              </Box>
                            </Box>
                          );
                        })}
                      </Stack>
                    </Box>
                  );
                })}
                </Stack>
              </Collapse>
            </Box>
          </Stack>
        </Box>
      </Collapse>
    </Paper>
  );
}
function UnitResultCard({ unitResult }: { unitResult: UnitResult }) {
  const {
    unitName,
    additionalNumber,
    patternLabel,
    average,
    staffHours,
    monthlyStaffHours,
    periodDetails,
    fiscalYearData
  } = unitResult;

  const [showDetails, setShowDetails] = useState(false);
  const [activeTab, setActiveTab] = useState<TabKey>('weekly');

  const hasMonthly = Boolean(monthlyStaffHours);
  const handleTabChange = (_event: SyntheticEvent, newValue: string) => {
    setActiveTab(newValue as TabKey);
  };

  const hasAdditionalNotation = /（追加\d+）|\(追加\d+\)/.test(unitName);
  const displayUnitName =
    !hasAdditionalNotation && additionalNumber > 0 ? `${unitName}（追加${additionalNumber}）` : unitName;

  const weeklySeikatsuBreakdown = (() => {
    const k3 = (Math.ceil((average.byKubun['3'] || 0) * 10) / 10).toFixed(1);
    const k4 = (Math.ceil((average.byKubun['4'] || 0) * 10) / 10).toFixed(1);
    const k5 = (Math.ceil((average.byKubun['5'] || 0) * 10) / 10).toFixed(1);
    const k6 = (Math.ceil((average.byKubun['6'] || 0) * 10) / 10).toFixed(1);
    return `(区分3: ${k3}人 ÷ 9 + 区分4: ${k4}人 ÷ 6 + 区分5: ${k5}人 ÷ 4 + 区分6: ${k6}人 ÷ 2.5) × 40 = ${Math.ceil(
      staffHours.seikatsu
    )}時間`;
  })();

  return (
    <Card
      variant="outlined"
      sx={{
        borderRadius: 2,
        borderColor: 'divider',
        boxShadow: '0 1px 4px rgba(0, 0, 0, 0.08)'
      }}
    >
      <CardContent sx={{ p: { xs: 2, sm: 2.5 }, '&:last-child': { pb: { xs: 2, sm: 2.5 } } }}>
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
              <Chip
                label={patternLabel}
                size="small"
                color="info"
                variant="outlined"
                sx={{ fontSize: '0.7rem', height: 22, mt: 0.5 }}
              />
            </Box>

            {(periodDetails || fiscalYearData) && (
              <Button
                size="small"
                onClick={() => setShowDetails((prev) => !prev)}
                variant="outlined"
                sx={{ fontSize: '0.8rem', px: 2, borderRadius: '999px' }}
              >
                {showDetails ? '詳細を閉じる' : '計算データを表示'}
              </Button>
            )}
          </Stack>

          {showDetails && periodDetails && (
            <Alert severity="info">
              <Typography variant="subtitle2" sx={{ fontWeight: 600, mb: 1 }}>
                過去{periodDetails.months.length}ヶ月の利用データ
              </Typography>
              <Stack spacing={1} sx={{ maxHeight: 280, overflow: 'auto' }}>
                {periodDetails.data.map((monthData, idx) => (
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

          {showDetails && fiscalYearData && (
            <Alert severity="info">
              <Typography variant="subtitle2" sx={{ fontWeight: 600, mb: 1 }}>
                前年度確定値（{fiscalYearData.fiscalYear}年度）
              </Typography>
              <Box sx={{ p: 1.5, borderRadius: 1.5, bgcolor: 'background.paper' }}>
                <Typography variant="caption" sx={{ fontWeight: 600, display: 'block', mb: 1 }}>
                  確定平均利用人数: {fiscalYearData.confirmedAverage ? (Math.ceil(fiscalYearData.confirmedAverage * 10) / 10).toFixed(1) : '―'}人
                </Typography>
                <Divider sx={{ my: 1 }} />
                <Typography variant="caption" color="text.secondary" display="block" gutterBottom>
                  区分別 確定平均
                </Typography>
                <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 1 }}>
                  {fiscalYearData.confirmedAverageByKubun
                    ? Object.entries(fiscalYearData.confirmedAverageByKubun).map(([kubun, avg]) => {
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
                  {(Math.ceil(average.total * 10) / 10).toFixed(1)}人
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
                const avg = average.byKubun[kubun] || 0;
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

          <Tabs
            value={activeTab}
            onChange={handleTabChange}
            variant="scrollable"
            allowScrollButtonsMobile
            sx={tabsSharedSx}
          >
            <Tab label="週間の配置時間" value="weekly" />
            <Tab label="月間の配置時間" value="monthly" disabled={!hasMonthly} />
          </Tabs>

          <TabPanel current={activeTab} value="weekly">
            <Box
              sx={{
                display: 'grid',
                gridTemplateColumns: { xs: '1fr', sm: 'repeat(3, 1fr)' },
                gap: 2
              }}
            >
              <StatCard
                title="世話人"
                value={staffHours.sewanin}
                unit="時間"
                color="success.main"
                breakdown={`平均利用人数 ${(Math.ceil(average.total * 10) / 10).toFixed(1)}人 ÷ 6 × 40 = ${Math.ceil(staffHours.sewanin)}時間`}
              />
              <StatCard
                title="生活支援員"
                value={staffHours.seikatsu}
                unit="時間"
                color="info.main"
                breakdown={weeklySeikatsuBreakdown}
              />
              <StatCard
                title="人員配置体制加算"
                value={staffHours.kasanTotal}
                unit="時間"
                color="warning.main"
                breakdown={`平均利用人数 ${(Math.ceil(average.total * 10) / 10).toFixed(1)}人 ÷ 12 × 40 = ${Math.ceil(staffHours.kasanTotal)}時間`}
              />
            </Box>
          </TabPanel>
          <TabPanel current={activeTab} value="monthly">
            {hasMonthly && monthlyStaffHours ? (
              <Stack spacing={2}>
                <Typography variant="body2" color="text.secondary">
                  平日 {monthlyStaffHours.weekdaysInMonth} 日 × 8 時間 = {Math.ceil(monthlyStaffHours.totalMonthlyHours)} 時間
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
                    value={monthlyStaffHours.sewanin}
                    unit="時間"
                    color="success.main"
                    isMonthlyTime
                    kasanValue={monthlyStaffHours.sewaninKasan}
                    breakdown={`平均利用人数 ${(Math.ceil(average.total * 10) / 10).toFixed(1)}人 ÷ 6 × 月の日数 ${monthlyStaffHours.weekdaysInMonth} 日 × 8 時間 = ${Math.ceil(monthlyStaffHours.sewanin)}時間`}
                  />
                  <StatCard
                    title="生活支援員"
                    value={monthlyStaffHours.seikatsu}
                    unit="時間"
                    color="info.main"
                    isMonthlyTime
                    kasanValue={monthlyStaffHours.seikatsuKasan}
                    breakdown={(() => {
                      const k3 = (Math.ceil((average.byKubun['3'] || 0) * 10) / 10).toFixed(1);
                      const k4 = (Math.ceil((average.byKubun['4'] || 0) * 10) / 10).toFixed(1);
                      const k5 = (Math.ceil((average.byKubun['5'] || 0) * 10) / 10).toFixed(1);
                      const k6 = (Math.ceil((average.byKubun['6'] || 0) * 10) / 10).toFixed(1);
                      return `(区分3: ${k3}人 ÷ 9 + 区分4: ${k4}人 ÷ 6 + 区分5: ${k5}人 ÷ 4 + 区分6: ${k6}人 ÷ 2.5) × 月の日数 ${monthlyStaffHours.weekdaysInMonth} 日 × 8 時間 = ${Math.ceil(
                        monthlyStaffHours.seikatsu
                      )}時間`;
                    })()}
                  />
                  <StatCard
                    title="人員配置体制加算"
                    value={monthlyStaffHours.kasanTotal}
                    unit="時間"
                    color="warning.main"
                    isMonthlyTime
                    breakdown={`平均利用人数 ${(Math.ceil(average.total * 10) / 10).toFixed(1)}人 ÷ 12 × 月の日数 ${monthlyStaffHours.weekdaysInMonth} 日 × 8 時間 = ${Math.ceil(monthlyStaffHours.kasanTotal)}時間`}
                  />
                </Box>
              </Stack>
            ) : (
              <Alert severity="info">月間の配置時間データがありません。</Alert>
            )}
          </TabPanel>
        </Stack>
      </CardContent>
    </Card>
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

function getBaseUnitName(name: string): string {
  return name.replace(/（追加\d+）/g, '').replace(/\(追加\d+\)/g, '').trim();
}
