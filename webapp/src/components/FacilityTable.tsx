import { useState } from 'react';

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
}

export function FacilityTable({
  title,
  meta,
  initialRows,
  prevDays,
  prevMonthLabel,
  roomOptions = [],
  onChange,
}: FacilityTableProps) {
  const [rows, setRows] = useState<TableRow[]>(initialRows);
  const [pendingDeleteIndex, setPendingDeleteIndex] = useState<number | null>(null);

  function updateRows(newRows: TableRow[]) {
    setRows(newRows);
    onChange?.(newRows);
  }

  function addKubunRowBelow(index: number) {
    const newRow: TableRow = { room: '', name: '', kubun: '2以下', change: '', days: '' };
    const copy = [...rows];
    copy.splice(index + 1, 0, newRow);
    updateRows(copy);
  }

  function deleteRow(index: number) {
    updateRows(rows.filter((_, i) => i !== index));
  }

  function addBlankRow() {
    const newRow: TableRow = { room: '', name: '', kubun: '2以下', change: '', days: String(prevDays) };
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
    <section className="space-y-4 mt-8 first:mt-0">
      <div className="bg-gradient-to-r from-blue-600 to-blue-700 text-white px-6 py-4 rounded-t-lg">
        <h2 className="text-xl font-bold">{title}</h2>
        {meta.length > 0 && (
          <div className="flex flex-wrap gap-4 mt-2 text-sm text-blue-100">
            {meta.map((m, i) => (
              <span key={i} className="flex items-center gap-1">
                <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
                  <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                </svg>
                {m}
              </span>
            ))}
          </div>
        )}
      </div>

      <div className="overflow-hidden rounded-b-lg border border-gray-200 bg-white shadow-md">
        <div className="grid grid-cols-12 bg-gradient-to-r from-gray-50 to-gray-100 text-xs font-semibold text-gray-700 border-b border-gray-200">
          <div className="col-span-2 p-3">部屋番号</div>
          <div className="col-span-4 p-3">利用者名</div>
          <div className="col-span-2 p-3">障害支援区分</div>
          <div className="col-span-2 p-3">利用日数<br/><span className="text-xs font-normal text-gray-500">({prevMonthLabel})</span></div>
          <div className="col-span-2 p-3">区分変更日</div>
        </div>

        {rows.map((r, i) => (
          <div key={i} className="grid grid-cols-12 border-t border-gray-100 text-sm items-start hover:bg-blue-50 transition-colors">
            {/* 部屋 */}
            <div className="col-span-2 p-3">
              {roomOptions && roomOptions.length > 0 ? (
                <select
                  className="h-10 w-full rounded-md border border-gray-300 bg-white px-3 text-sm text-gray-900 shadow-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  value={String(r.room ?? '')}
                  onChange={(e) => updateRow(i, 'room', e.target.value)}
                >
                  <option value="">選択</option>
                  {roomOptions.map((opt, idx) => (
                    <option key={idx} value={String(opt)}>{opt}</option>
                  ))}
                </select>
              ) : (
                <input
                  className="h-10 w-full rounded-md border border-gray-300 bg-white px-3 text-sm text-gray-900 shadow-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  placeholder="部屋番号"
                  value={String(r.room ?? '')}
                  onChange={(e) => updateRow(i, 'room', e.target.value)}
                />
              )}
            </div>
            {/* 利用者名 */}
            <div className="col-span-4 p-3">
              <input
                className="h-10 w-full rounded-md border border-gray-300 bg-white px-3 text-sm text-gray-900 shadow-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                placeholder="利用者名を入力"
                value={r.name}
                onChange={(e) => updateRow(i, 'name', e.target.value)}
              />
            </div>
            {/* 区分 + 追加ボタン */}
            <div className="col-span-2 p-3">
              <div className="flex items-center gap-2">
                <select
                  className="h-10 rounded-md border border-gray-300 bg-white px-3 text-sm w-28 text-gray-900 shadow-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  value={r.kubun ?? ''}
                  onChange={(e) => updateRow(i, 'kubun', e.target.value)}
                >
                  <option value="">選択</option>
                  <option value="2以下">2以下</option>
                  <option value="3">3</option>
                  <option value="4">4</option>
                  <option value="5">5</option>
                  <option value="6">6</option>
                </select>
                <button
                  type="button"
                  className="h-10 w-10 flex items-center justify-center rounded-md border border-blue-300 bg-blue-50 text-blue-600 hover:bg-blue-100 transition-colors"
                  onClick={() => addKubunRowBelow(i)}
                  aria-label="区分行を下に追加"
                  title="区分行を追加"
                >
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
                  </svg>
                </button>
              </div>
              {isSplitRow(i) && sameKubunAsAbove(i) && (
                <div className="mt-1 text-xs text-red-600">エラー：上段と区分が同じです</div>
              )}
            </div>
            {/* 利用日数 */}
            <div className="col-span-2 p-3">
              <select
                className="h-10 rounded-md border border-gray-300 bg-white px-3 text-sm w-24 text-gray-900 shadow-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                value={r.days ?? ''}
                onChange={(e) => updateRow(i, 'days', e.target.value)}
              >
                <option value="">選択</option>
                {Array.from({ length: prevDays + 1 }).map((_, n) => (
                  <option key={n} value={String(n)}>{n}</option>
                ))}
              </select>
              {isSplitRow(i) && pairMismatch(i) && (
                <div className="mt-1 text-xs text-red-600 font-semibold">⚠ 上段との合計が{prevDays}日を超過</div>
              )}
            </div>
            {/* 変更日 + 削除二段階 */}
            <div className="col-span-2 p-3">
              <div className="flex items-center gap-2 flex-wrap">
                <select
                  className="h-10 rounded-md border border-gray-300 bg-white px-3 text-sm w-24 text-gray-900 shadow-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  value={r.change}
                  onChange={(e) => updateRow(i, 'change', e.target.value)}
                >
                  <option value="">—</option>
                  {Array.from({ length: prevDays }).map((_, n) => (
                    <option key={n + 1} value={String(n + 1)}>{n + 1}日</option>
                  ))}
                </select>
                {pendingDeleteIndex === i ? (
                  <div className="flex items-center gap-1">
                    <button type="button" className="text-xs px-3 py-1.5 border border-gray-300 rounded-md bg-white hover:bg-gray-50" onClick={() => setPendingDeleteIndex(null)}>キャンセル</button>
                    <button type="button" className="text-xs px-3 py-1.5 border border-red-300 rounded-md bg-red-50 text-red-700 hover:bg-red-100" onClick={() => { deleteRow(i); setPendingDeleteIndex(null); }}>削除</button>
                  </div>
                ) : (
                  <button type="button" className="h-10 px-3 border border-red-300 rounded-md bg-red-50 text-red-600 text-sm hover:bg-red-100 transition-colors" onClick={() => setPendingDeleteIndex(i)}>削除</button>
                )}
              </div>
            </div>
          </div>
        ))}

        <div className="border-t bg-gray-50 p-4">
          <button
            type="button"
            className="w-full flex items-center justify-center gap-2 px-4 py-3 border-2 border-dashed border-gray-300 rounded-lg bg-white hover:bg-gray-50 hover:border-blue-400 text-gray-700 hover:text-blue-600 transition-all"
            onClick={addBlankRow}
            aria-label="行を追加（部屋・利用者名）"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
            </svg>
            <span className="font-medium">利用者を追加</span>
          </button>
        </div>
      </div>
    </section>
  );
}
