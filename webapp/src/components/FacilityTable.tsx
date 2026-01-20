import { useState, useEffect } from 'react';
import {
  Paper,
  Typography,
  Box,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Select,
  MenuItem,
  IconButton,
  Button,
  Chip,
  Stack,
  FormControl,
  Alert
} from '@mui/material';
import type { SelectChangeEvent } from '@mui/material/Select';
import {
  Add as AddIcon,
  Delete as DeleteIcon,
  PersonAdd as PersonAddIcon,
  HomeWork as HomeWorkIcon
} from '@mui/icons-material';

interface TableRow {
  room: number | string;
  name: string;
  kubun: string;
  change: string;
  days: string;
}

interface FacilityTableProps {
  title: string;
  meta: string[];
  initialRows: TableRow[];
  prevDays: number;
  prevMonthLabel: string;
  roomOptions?: Array<number | string>;
  onChange?: (rows: TableRow[]) => void;
  isDecreased?: boolean;  // 減少ありフラグ
  decreaseDate?: string;  // 減少発効日
}

export function FacilityTable({
  title,
  meta,
  initialRows,
  prevDays,
  prevMonthLabel,
  roomOptions = [],
  onChange,
  isDecreased = false,
  decreaseDate,
}: FacilityTableProps) {
  const [rows, setRows] = useState<TableRow[]>(initialRows);
  const [deleteConfirmIndex, setDeleteConfirmIndex] = useState<number | null>(null);

  useEffect(() => {
    setRows(initialRows);
  }, [initialRows]);

  function updateRows(newRows: TableRow[]) {
    setRows(newRows);
    onChange?.(newRows);
  }

  // 空室かどうかを判定
  function isEmptyRoom(row: TableRow): boolean {
    return row.name === '（空室）';
  }

  // 空室を入居者ありに変更
  function activateRoom(index: number) {
    const copy = [...rows];
    copy[index] = {
      ...copy[index],
      name: '',
      kubun: '1以下',
      days: String(prevDays)
    };
    updateRows(copy);
  }

  // 入居者を空室に変更
  function deactivateRoom(index: number) {
    const copy = [...rows];
    copy[index] = {
      ...copy[index],
      name: '（空室）',
      kubun: '1以下',
      change: '',
      days: '0'
    };
    updateRows(copy);
    setDeleteConfirmIndex(null);
  }

  function addKubunRowBelow(index: number) {
    // 現在の行の部屋番号と名前をコピーして新しい行を作成
    const currentRow = rows[index];
    const newRow: TableRow = {
      room: currentRow.room,
      name: currentRow.name,
      kubun: '1以下',
      change: '',
      days: ''
    };
    const copy = [...rows];
    copy.splice(index + 1, 0, newRow);
    updateRows(copy);
  }

  // 同じ部屋番号の利用日数合計を計算
  function getRoomTotalDays(roomNumber: string | number): number {
    if (!roomNumber || roomNumber === '') return 0;
    return rows
      .filter(r => String(r.room) === String(roomNumber))
      .reduce((sum, r) => sum + (Number(r.days) || 0), 0);
  }

  // 同じ部屋番号の日数が月の最大日数を超過しているかチェック
  function isRoomDaysExceeded(roomNumber: string | number): boolean {
    if (!roomNumber || roomNumber === '') return false;
    return getRoomTotalDays(roomNumber) > prevDays;
  }

  function deleteRow(index: number) {
    updateRows(rows.filter((_, i) => i !== index));
    setDeleteConfirmIndex(null);
  }

  function addBlankRow() {
    const newRow: TableRow = { room: '', name: '', kubun: '1以下', change: '', days: String(prevDays) };
    updateRows([...rows, newRow]);
  }

  function updateRow<K extends keyof TableRow>(index: number, key: K, value: TableRow[K]) {
    const copy = [...rows];
    copy[index] = { ...copy[index], [key]: value };
    updateRows(copy);
  }

  function isSplitRow(index: number) {
    const r = rows[index];
    return (!r.room && !r.name);
  }

  function pairMismatch(index: number) {
    if (!isSplitRow(index)) return false;
    if (index === 0) return false;
    const prev = rows[index - 1];
    const a = Number(prev.days || 0);
    const b = Number(rows[index].days || 0);
    return a + b > prevDays;
  }

  function sameKubunAsAbove(index: number) {
    if (!isSplitRow(index)) return false;
    if (index === 0) return false;
    const prev = rows[index - 1];
    const cur = rows[index];
    if (!prev.kubun || !cur.kubun) return false;
    return prev.kubun === cur.kubun;
  }

  return (
    <Paper elevation={0} sx={{ border: 1, borderColor: 'divider', overflow: 'hidden' }}>
      {/* ヘッダー */}
      <Box sx={{ bgcolor: 'grey.50', p: 2, borderBottom: 1, borderColor: 'divider' }}>
        <Stack direction="row" justifyContent="space-between" alignItems="flex-start">
          <Box sx={{ flex: 1 }}>
            <Typography variant="h6" gutterBottom>{title}</Typography>
            {meta.length > 0 && (
              <Stack direction="row" spacing={2} flexWrap="wrap">
                {meta.map((m, i) => (
                  <Chip key={i} label={m} size="small" variant="outlined" />
                ))}
              </Stack>
            )}
          </Box>
          {isDecreased && decreaseDate && (
            <Box sx={{ ml: 2 }}>
              <Chip
                label="減少あり"
                size="small"
                sx={{
                  bgcolor: 'error.main',
                  color: 'white',
                  fontWeight: 700,
                  fontSize: '0.75rem',
                  mb: 0.5
                }}
              />
              <Typography variant="caption" display="block" color="error.main" sx={{ fontWeight: 600, textAlign: 'right' }}>
                減少発効日: {decreaseDate}
              </Typography>
            </Box>
          )}
        </Stack>
      </Box>

      {/* テーブル */}
      <TableContainer>
        <Table size="small">
          <TableHead>
            <TableRow sx={{ bgcolor: 'grey.50' }}>
              <TableCell width="15%">部屋番号</TableCell>
              <TableCell width="30%">利用者名</TableCell>
              <TableCell width="20%">障害支援区分</TableCell>
              <TableCell width="15%">
                利用日数
                <Typography variant="caption" display="block" color="text.secondary">
                  ({prevMonthLabel})
                </Typography>
              </TableCell>
              <TableCell width="10%">区分変更日</TableCell>
              <TableCell width="10%" align="center">操作</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {rows.map((r, i) => {
              const isEmpty = isEmptyRoom(r);

              return (
                <TableRow
                  key={i}
                  hover
                  sx={isEmpty ? {
                    bgcolor: 'grey.100',
                    '& .MuiTableCell-root': { color: 'text.disabled' }
                  } : {}}
                >
                  {/* 部屋番号 */}
                  <TableCell>
                    {roomOptions && roomOptions.length > 0 ? (
                      <FormControl fullWidth size="small">
                        <Select
                          value={String(r.room ?? '')}
                          onChange={(e: SelectChangeEvent) => updateRow(i, 'room', e.target.value)}
                          displayEmpty
                          disabled={isEmpty}
                        >
                          <MenuItem value="">選択</MenuItem>
                          {roomOptions.map((opt, idx) => (
                            <MenuItem key={idx} value={String(opt)}>{opt}</MenuItem>
                          ))}
                        </Select>
                      </FormControl>
                    ) : (
                      <Typography
                        variant="body2"
                        sx={{
                          fontWeight: isEmpty ? 400 : 500,
                          color: isEmpty ? 'text.disabled' : 'text.primary'
                        }}
                      >
                        {r.room}
                      </Typography>
                    )}
                  </TableCell>

                  {/* 利用者名 */}
                  <TableCell>
                    {isEmpty ? (
                      <Typography
                        variant="body2"
                        sx={{
                          color: 'text.disabled',
                          fontStyle: 'italic'
                        }}
                      >
                        （空室）
                      </Typography>
                    ) : (
                      <TextField
                        fullWidth
                        size="small"
                        placeholder="利用者名を入力"
                        value={r.name}
                        onChange={(e) => updateRow(i, 'name', e.target.value)}
                      />
                    )}
                  </TableCell>

                  {/* 障害支援区分 */}
                  <TableCell>
                    {isEmpty ? (
                      <Typography variant="body2" sx={{ color: 'text.disabled' }}>—</Typography>
                    ) : (
                      <>
                        <Stack direction="row" spacing={1} alignItems="center">
                          <FormControl size="small" sx={{ minWidth: 100 }}>
                            <Select
                              value={r.kubun ?? ''}
                              onChange={(e: SelectChangeEvent) => updateRow(i, 'kubun', e.target.value)}
                              displayEmpty
                            >
                              <MenuItem value="">選択</MenuItem>
                              <MenuItem value="1以下">1以下</MenuItem>
                              <MenuItem value="2">2</MenuItem>
                              <MenuItem value="3">3</MenuItem>
                              <MenuItem value="4">4</MenuItem>
                              <MenuItem value="5">5</MenuItem>
                              <MenuItem value="6">6</MenuItem>
                            </Select>
                          </FormControl>
                          <IconButton
                            size="small"
                            color="primary"
                            onClick={() => addKubunRowBelow(i)}
                            title="区分行を追加"
                          >
                            <AddIcon fontSize="small" />
                          </IconButton>
                        </Stack>
                        {isSplitRow(i) && sameKubunAsAbove(i) && (
                          <Alert severity="error" sx={{ mt: 1, py: 0 }}>
                            上段と区分が同じです
                          </Alert>
                        )}
                      </>
                    )}
                  </TableCell>

                  {/* 利用日数 */}
                  <TableCell>
                    {isEmpty ? (
                      <Typography variant="body2" sx={{ color: 'text.disabled', fontWeight: 600 }}>0</Typography>
                    ) : (
                      <>
                        <FormControl fullWidth size="small">
                          <Select
                            value={r.days ?? ''}
                            onChange={(e: SelectChangeEvent) => updateRow(i, 'days', e.target.value)}
                            displayEmpty
                          >
                            <MenuItem value="">選択</MenuItem>
                            {Array.from({ length: prevDays + 1 }).map((_, n) => (
                              <MenuItem key={n} value={String(n)}>{n}</MenuItem>
                            ))}
                          </Select>
                        </FormControl>
                        {isSplitRow(i) && pairMismatch(i) && (
                          <Alert severity="warning" sx={{ mt: 1, py: 0 }}>
                            上段との合計が{prevDays}日を超過
                          </Alert>
                        )}
                        {r.room && isRoomDaysExceeded(r.room) && (
                          <Alert severity="error" sx={{ mt: 1, py: 0 }}>
                            部屋{r.room}の合計が{prevDays}日を超過（現在: {getRoomTotalDays(r.room)}日）
                          </Alert>
                        )}
                      </>
                    )}
                  </TableCell>

                  {/* 区分変更日 */}
                  <TableCell>
                    {isEmpty ? (
                      <Typography variant="body2" sx={{ color: 'text.disabled' }}>—</Typography>
                    ) : (
                      <FormControl fullWidth size="small">
                        <Select
                          value={r.change}
                          onChange={(e: SelectChangeEvent) => updateRow(i, 'change', e.target.value)}
                          displayEmpty
                        >
                          <MenuItem value="">—</MenuItem>
                          {Array.from({ length: prevDays }).map((_, n) => (
                            <MenuItem key={n + 1} value={String(n + 1)}>{n + 1}日</MenuItem>
                          ))}
                        </Select>
                      </FormControl>
                    )}
                  </TableCell>

                  {/* 操作ボタン */}
                  <TableCell align="center">
                    {isEmpty ? (
                      // 空室の場合: 入居者追加ボタン
                      <Button
                        size="small"
                        variant="outlined"
                        color="primary"
                        onClick={() => activateRoom(i)}
                        startIcon={<PersonAddIcon />}
                        sx={{ minWidth: 'auto', px: 1, fontSize: '0.7rem' }}
                      >
                        入居
                      </Button>
                    ) : deleteConfirmIndex === i ? (
                      // 削除確認中
                      <Stack direction="row" spacing={0.5} justifyContent="center">
                        <Button
                          size="small"
                          variant="outlined"
                          onClick={() => setDeleteConfirmIndex(null)}
                          sx={{ minWidth: 'auto', px: 1, fontSize: '0.7rem' }}
                        >
                          戻る
                        </Button>
                        <Button
                          size="small"
                          color="warning"
                          variant="contained"
                          onClick={() => deactivateRoom(i)}
                          sx={{ minWidth: 'auto', px: 1, fontSize: '0.7rem' }}
                        >
                          空室
                        </Button>
                        <Button
                          size="small"
                          color="error"
                          variant="contained"
                          onClick={() => deleteRow(i)}
                          sx={{ minWidth: 'auto', px: 1, fontSize: '0.7rem' }}
                        >
                          削除
                        </Button>
                      </Stack>
                    ) : (
                      // 入居者の場合: 空室にするボタン
                      <Button
                        size="small"
                        variant="outlined"
                        color="warning"
                        onClick={() => setDeleteConfirmIndex(i)}
                        startIcon={<HomeWorkIcon />}
                        sx={{ minWidth: 'auto', px: 1, fontSize: '0.7rem' }}
                      >
                        空室
                      </Button>
                    )}
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </TableContainer>

      {/* フッター - 行追加ボタン */}
      <Box sx={{ p: 2, bgcolor: 'grey.50', borderTop: 1, borderColor: 'divider' }}>
        <Button
          startIcon={<AddIcon />}
          onClick={addBlankRow}
          variant="outlined"
          size="small"
        >
          利用者を追加
        </Button>
      </Box>
    </Paper>
  );
}
