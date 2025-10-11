import { useMemo, useState } from 'react';
import {
  Paper,
  Typography,
  Box,
  Grid,
  Card,
  CardContent,
  Divider,
  Button,
  CircularProgress,
  Alert,
  Snackbar,
  Stack,
  Chip,
  Slider,
  TextField,
  IconButton,
  Tooltip
} from '@mui/material';
import {
  Save as SaveIcon,
  CheckCircle as CheckCircleIcon,
  OpenInNew as OpenInNewIcon,
  Info as InfoIcon,
  TableChart as TableChartIcon
} from '@mui/icons-material';
import { calculateStaffing, type TableRow } from '../utils/staffingCalc';

interface StaffingResultProps {
  rows: TableRow[];
  prevMonthDays: number;
  prevMonthLabel: string;
  ghId: string;
  targetYear: number;
  targetMonth: number;
  spreadsheetUrl?: string;
  spreadsheetName?: string;
}

export function StaffingResult({
  rows,
  prevMonthDays,
  prevMonthLabel,
  ghId,
  targetYear,
  targetMonth,
  spreadsheetUrl,
  spreadsheetName
}: StaffingResultProps) {
  const [saving, setSaving] = useState(false);
  const [showSuccess, setShowSuccess] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sewaninAllocation, setSewaninAllocation] = useState(50); // 世話人への配分率（%）

  const result = useMemo(() => {
    return calculateStaffing(rows, prevMonthDays);
  }, [rows, prevMonthDays]);

  const { kubunTotals, average, staffHours } = result;

  // カスタム配分を計算
  const customAllocation = useMemo(() => {
    const sewaninHours = Number((staffHours.kasanTotal * sewaninAllocation / 100).toFixed(2));
    const seikatsuHours = Number((staffHours.kasanTotal - sewaninHours).toFixed(2));
    return {
      sewanin: sewaninHours,
      seikatsu: seikatsuHours
    };
  }, [staffHours.kasanTotal, sewaninAllocation]);

  async function handleSave() {
    setSaving(true);
    setError(null);

    try {
      // TODO: 実際のAPIエンドポイントに保存
      await new Promise(resolve => setTimeout(resolve, 1000)); // 仮の遅延
      setShowSuccess(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : '保存に失敗しました');
    } finally {
      setSaving(false);
    }
  }

  return (
    <Paper elevation={0} sx={{ border: 1, borderColor: 'divider', overflow: 'hidden' }}>
      {/* ヘッダー */}
      <Box sx={{ bgcolor: 'primary.main', color: 'white', p: 2 }}>
        <Stack direction="row" justifyContent="space-between" alignItems="center">
          <Box>
            <Typography variant="h6">計算結果</Typography>
            <Typography variant="body2" sx={{ opacity: 0.9 }}>
              対象月: {prevMonthLabel}
            </Typography>
          </Box>
          {spreadsheetUrl && (
            <Tooltip title="スプレッドシートを開く">
              <Button
                variant="contained"
                size="small"
                href={spreadsheetUrl}
                target="_blank"
                rel="noopener noreferrer"
                endIcon={<OpenInNewIcon />}
                sx={{
                  bgcolor: 'white',
                  color: 'primary.main',
                  fontWeight: 600,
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

      <Box sx={{ p: 3 }}>
        <Stack spacing={3}>
          {/* 区分別延べ人数 */}
          <Box>
            <Typography variant="h6" gutterBottom sx={{ fontWeight: 600 }}>
              区分別延べ人数
            </Typography>
            <Grid container spacing={2}>
              {Object.entries(kubunTotals).map(([kubun, total]) => (
                <Grid item xs={12} sm={6} md={4} key={kubun}>
                  <Card variant="outlined">
                    <CardContent>
                      <Typography variant="body2" color="text.secondary" gutterBottom>
                        区分 {kubun}
                      </Typography>
                      <Typography variant="h5" component="div" sx={{ fontWeight: 600 }}>
                        {total} <Typography component="span" variant="body2" color="text.secondary">人日</Typography>
                      </Typography>
                    </CardContent>
                  </Card>
                </Grid>
              ))}
            </Grid>
          </Box>

          <Divider />

          {/* 平均利用人数 */}
          <Box>
            <Typography variant="h6" gutterBottom sx={{ fontWeight: 600 }}>
              平均利用人数
            </Typography>
            <Card variant="outlined" sx={{ bgcolor: 'grey.50' }}>
              <CardContent>
                <Grid container spacing={2} sx={{ mb: 2 }}>
                  {Object.entries(average.byKubun).map(([kubun, avg]) => (
                    <Grid item xs={6} sm={3} key={kubun}>
                      <Box textAlign="center">
                        <Typography variant="caption" color="text.secondary">
                          区分 {kubun}
                        </Typography>
                        <Typography variant="h6" sx={{ fontWeight: 600 }}>
                          {avg.toFixed(2)}
                        </Typography>
                        <Typography variant="caption" color="text.secondary">
                          人
                        </Typography>
                      </Box>
                    </Grid>
                  ))}
                </Grid>
                <Divider sx={{ my: 2 }} />
                <Box textAlign="center">
                  <Typography variant="body2" color="text.secondary" gutterBottom>
                    合計平均利用人数
                  </Typography>
                  <Typography variant="h4" sx={{ fontWeight: 600, color: 'primary.main' }}>
                    {average.total.toFixed(2)} <Typography component="span" variant="h6" color="text.secondary">人</Typography>
                  </Typography>
                </Box>
              </CardContent>
            </Card>
          </Box>

          <Divider />

          {/* 人員配置時間 */}
          <Box>
            <Typography variant="h6" gutterBottom sx={{ fontWeight: 600 }}>
              人員配置時間（週）
            </Typography>
            <Stack spacing={2}>
              {/* 世話人 */}
              <Card variant="outlined">
                <CardContent>
                  <Stack direction="row" justifyContent="space-between" alignItems="center">
                    <Box>
                      <Typography variant="subtitle1" sx={{ fontWeight: 600 }}>
                        世話人（サービス費Ⅲ）
                      </Typography>
                      <Typography variant="caption" color="text.secondary">
                        合計平均({average.total.toFixed(2)}) ÷ 6 × 40 = {staffHours.sewanin}時間
                      </Typography>
                    </Box>
                    <Typography variant="h4" sx={{ fontWeight: 600, color: 'success.main' }}>
                      {staffHours.sewanin}
                      <Typography component="span" variant="body1" color="text.secondary" sx={{ ml: 1 }}>
                        時間
                      </Typography>
                    </Typography>
                  </Stack>
                </CardContent>
              </Card>

              {/* 生活支援員 */}
              <Card variant="outlined">
                <CardContent>
                  <Stack direction="row" justifyContent="space-between" alignItems="center">
                    <Box>
                      <Typography variant="subtitle1" sx={{ fontWeight: 600 }}>
                        生活支援員
                      </Typography>
                      <Typography variant="caption" color="text.secondary">
                        (区分3({average.byKubun['3'].toFixed(2)})÷9 + 区分4({average.byKubun['4'].toFixed(2)})÷6 + 区分5({average.byKubun['5'].toFixed(2)})÷4 + 区分6({average.byKubun['6'].toFixed(2)})÷2.5) × 40 = {staffHours.seikatsu}時間
                      </Typography>
                    </Box>
                    <Typography variant="h4" sx={{ fontWeight: 600, color: 'info.main' }}>
                      {staffHours.seikatsu}
                      <Typography component="span" variant="body1" color="text.secondary" sx={{ ml: 1 }}>
                        時間
                      </Typography>
                    </Typography>
                  </Stack>
                </CardContent>
              </Card>

              {/* 加算 */}
              <Card variant="outlined" sx={{ bgcolor: 'grey.50' }}>
                <CardContent>
                  <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 2 }}>
                    <Box>
                      <Typography variant="subtitle1" sx={{ fontWeight: 600 }}>
                        人員配置体制加算Ⅰ
                      </Typography>
                      <Typography variant="caption" color="text.secondary">
                        合計平均({average.total.toFixed(2)}) ÷ 12 × 40 = {staffHours.kasanTotal}時間
                      </Typography>
                    </Box>
                    <Typography variant="h4" sx={{ fontWeight: 600, color: 'warning.main' }}>
                      {staffHours.kasanTotal}
                      <Typography component="span" variant="body1" color="text.secondary" sx={{ ml: 1 }}>
                        時間
                      </Typography>
                    </Typography>
                  </Stack>

                  <Divider sx={{ my: 2 }} />

                  {/* 加算配分調整 */}
                  <Box sx={{ mb: 3 }}>
                    <Stack direction="row" alignItems="center" spacing={1} sx={{ mb: 2 }}>
                      <Typography variant="body2" sx={{ fontWeight: 600 }}>
                        加算配分調整
                      </Typography>
                      <Tooltip title="スライダーで世話人と生活支援員への配分比率を調整できます">
                        <InfoIcon fontSize="small" color="action" />
                      </Tooltip>
                    </Stack>

                    <Box sx={{ px: 2, mb: 1 }}>
                      <Stack direction="row" justifyContent="space-between" sx={{ mb: 1 }}>
                        <Typography variant="caption" color="text.secondary">
                          世話人 {sewaninAllocation}%
                        </Typography>
                        <Typography variant="caption" color="text.secondary">
                          生活支援員 {100 - sewaninAllocation}%
                        </Typography>
                      </Stack>
                      <Slider
                        value={sewaninAllocation}
                        onChange={(_, value) => setSewaninAllocation(value as number)}
                        min={0}
                        max={100}
                        step={5}
                        marks={[
                          { value: 0, label: '0%' },
                          { value: 50, label: '50%' },
                          { value: 100, label: '100%' }
                        ]}
                        valueLabelDisplay="auto"
                        valueLabelFormat={(value) => `${value}%`}
                      />
                    </Box>
                  </Box>

                  {/* 加算配分結果 */}
                  <Typography variant="body2" sx={{ fontWeight: 600, mb: 1 }}>
                    配分結果
                  </Typography>
                  <Grid container spacing={2}>
                    <Grid item xs={6}>
                      <Card variant="outlined" sx={{ bgcolor: 'white' }}>
                        <CardContent>
                          <Typography variant="caption" color="text.secondary">
                            世話人へ配分
                          </Typography>
                          <Typography variant="h6" sx={{ fontWeight: 600 }}>
                            {customAllocation.sewanin} 時間
                          </Typography>
                          <Typography variant="caption" color="success.main">
                            {sewaninAllocation}%
                          </Typography>
                        </CardContent>
                      </Card>
                    </Grid>
                    <Grid item xs={6}>
                      <Card variant="outlined" sx={{ bgcolor: 'white' }}>
                        <CardContent>
                          <Typography variant="caption" color="text.secondary">
                            生活支援員へ配分
                          </Typography>
                          <Typography variant="h6" sx={{ fontWeight: 600 }}>
                            {customAllocation.seikatsu} 時間
                          </Typography>
                          <Typography variant="caption" color="info.main">
                            {100 - sewaninAllocation}%
                          </Typography>
                        </CardContent>
                      </Card>
                    </Grid>
                  </Grid>
                </CardContent>
              </Card>
            </Stack>
          </Box>

          {/* 保存ボタン */}
          <Box sx={{ pt: 2 }}>
            <Paper elevation={0} sx={{ p: 3, border: 1, borderColor: 'primary.main', bgcolor: 'primary.50' }}>
              <Stack spacing={2} alignItems="center">
                {spreadsheetName && (
                  <Typography variant="body2" color="text.secondary">
                    保存先: {spreadsheetName}
                  </Typography>
                )}
                <Button
                  variant="contained"
                  size="large"
                  startIcon={saving ? <CircularProgress size={20} color="inherit" /> : <TableChartIcon />}
                  onClick={handleSave}
                  disabled={saving}
                  sx={{ minWidth: 250 }}
                >
                  {saving ? 'スプレッドシートに保存中...' : 'スプレッドシートに保存'}
                </Button>
              </Stack>
            </Paper>
          </Box>
        </Stack>
      </Box>

      {/* 成功通知 */}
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

      {/* エラー通知 */}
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
