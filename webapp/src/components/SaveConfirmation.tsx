import {
  Paper,
  Typography,
  Box,
  Button,
  Card,
  CardContent,
  Stack,
  Divider,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Chip
} from '@mui/material';
import {
  CheckCircle as CheckCircleIcon,
  Home as HomeIcon,
  Calculate as CalculateIcon,
  Apartment as ApartmentIcon
} from '@mui/icons-material';

interface SavedUnitData {
  unitName: string;
  ghCode: string;
  isAdditional: boolean;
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

interface SaveConfirmationProps {
  savedData: SavedUnitData[];
  targetMonth: string;
  onCalculate: () => void;
  onHome: () => void;
}

export function SaveConfirmation({ savedData, targetMonth, onCalculate, onHome }: SaveConfirmationProps) {
  return (
    <Paper elevation={0} sx={{ border: 1, borderColor: 'divider', overflow: 'hidden' }}>
      {/* ヘッダー */}
      <Box sx={{ bgcolor: 'success.main', color: 'white', p: 3 }}>
        <Stack direction="row" alignItems="center" spacing={2}>
          <CheckCircleIcon sx={{ fontSize: 48 }} />
          <Box>
            <Typography variant="h5" sx={{ fontWeight: 600 }}>
              保存完了
            </Typography>
            <Typography variant="body2" sx={{ opacity: 0.9 }}>
              前月の利用実績をスプレッドシートに保存しました
            </Typography>
          </Box>
        </Stack>
      </Box>

      <Box sx={{ p: 3 }}>
        <Stack spacing={4}>
          {/* 保存データの概要 */}
          <Box>
            <Typography variant="body1" color="text.secondary" gutterBottom>
              対象月: <strong>{targetMonth}</strong>
            </Typography>
            <Typography variant="body2" color="text.secondary">
              {savedData.length}ユニットのデータを保存しました
            </Typography>
          </Box>

          <Divider />

          {/* ユニット別保存データ */}
          <Box>
            <Typography variant="h6" gutterBottom sx={{ fontWeight: 600, display: 'flex', alignItems: 'center' }}>
              <ApartmentIcon sx={{ mr: 1.5, color: 'primary.main' }} />
              ユニット別 保存内容
            </Typography>
            <Stack spacing={3}>
              {savedData.map((unit, index) => (
                <Card key={index} variant="outlined" sx={{ bgcolor: 'grey.50' }}>
                  <CardContent>
                    <Stack spacing={2}>
                      {/* ユニット名 */}
                      <Stack direction="row" justifyContent="space-between" alignItems="center">
                        <Typography variant="h6" sx={{ fontWeight: 600 }}>
                          {unit.unitName}
                        </Typography>
                        {unit.isAdditional && (
                          <Chip label="追加ユニット" size="small" color="secondary" />
                        )}
                      </Stack>

                      {/* 区分別延べ日数 */}
                      <TableContainer>
                        <Table size="small">
                          <TableHead>
                            <TableRow>
                              <TableCell sx={{ fontWeight: 600, bgcolor: 'background.paper' }}>区分</TableCell>
                              <TableCell align="right" sx={{ fontWeight: 600, bgcolor: 'background.paper' }}>延べ日数</TableCell>
                            </TableRow>
                          </TableHead>
                          <TableBody>
                            {Object.entries(unit.byKubun).map(([kubun, days]) => (
                              days > 0 && (
                                <TableRow key={kubun}>
                                  <TableCell>区分 {kubun}</TableCell>
                                  <TableCell align="right">
                                    <Typography variant="body2" sx={{ fontWeight: 600 }}>
                                      {days} 日
                                    </Typography>
                                  </TableCell>
                                </TableRow>
                              )
                            ))}
                            <TableRow sx={{ bgcolor: 'primary.50' }}>
                              <TableCell sx={{ fontWeight: 600 }}>合計</TableCell>
                              <TableCell align="right">
                                <Typography variant="body1" sx={{ fontWeight: 700, color: 'primary.main' }}>
                                  {unit.total} 日
                                </Typography>
                              </TableCell>
                            </TableRow>
                          </TableBody>
                        </Table>
                      </TableContainer>
                    </Stack>
                  </CardContent>
                </Card>
              ))}
            </Stack>
          </Box>

          <Divider />

          {/* アクションボタン */}
          <Box>
            <Typography variant="body1" gutterBottom sx={{ fontWeight: 600 }}>
              次のアクションを選択してください
            </Typography>
            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} sx={{ mt: 2 }}>
              <Button
                variant="contained"
                size="large"
                startIcon={<CalculateIcon />}
                onClick={onCalculate}
                fullWidth
                sx={{ py: 1.5 }}
              >
                人員配置時間の計算に進む
              </Button>
              <Button
                variant="outlined"
                size="large"
                startIcon={<HomeIcon />}
                onClick={onHome}
                fullWidth
                sx={{ py: 1.5 }}
              >
                ホームに戻る
              </Button>
            </Stack>
          </Box>
        </Stack>
      </Box>
    </Paper>
  );
}
