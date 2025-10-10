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
    <section className="space-y-3 mt-10 first:mt-0">
      <div className="flex items-center gap-3">
        <span className="h-4 w-4 rounded border-2 border-stone-400" />
        <h2 className="text-lg font-semibold">{title}</h2>
      </div>
      {meta.length > 0 && (
        <ul className="text-sm text-stone-700 pl-7 list-disc">
          {meta.map((m, i) => (<li key={i}>{m}</li>))}
        </ul>
      )}

      <div className="mt-2 overflow-hidden rounded-xl border bg-white">
        <div className="grid grid-cols-12 bg-stone-100 text-xs font-medium">
          <div className="col-span-2 p-2">部屋</div>
          <div className="col-span-4 p-2">利用者名</div>
          <div className="col-span-2 p-2">区分</div>
          <div className="col-span-2 p-2">利用日数（前月: {prevMonthLabel}）</div>
          <div className="col-span-2 p-2">新区分変更日（日）</div>
        </div>

        {rows.map((r, i) => (
          <div key={i} className="grid grid-cols-12 border-t text-sm items-start">
            {/* 部屋 */}
            <div className="col-span-2 p-2">
              {roomOptions && roomOptions.length > 0 ? (
                <select
                  className="h-9 w-full rounded-lg border border-stone-300 bg-white px-2 text-sm text-stone-900 focus:outline-none focus:ring-2 focus:ring-stone-200 focus:border-stone-500"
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
                  className="h-9 w-full rounded-lg border border-stone-300 bg-white px-2 text-sm text-stone-900 focus:outline-none focus:ring-2 focus:ring-stone-200 focus:border-stone-500"
                  placeholder="部屋"
                  value={String(r.room ?? '')}
                  onChange={(e) => updateRow(i, 'room', e.target.value)}
                />
              )}
            </div>
            {/* 利用者名 */}
            <div className="col-span-4 p-2">
              <input
                className="h-9 w-full rounded-lg border border-stone-300 bg-white px-2 text-sm text-stone-900 focus:outline-none focus:ring-2 focus:ring-stone-200 focus:border-stone-500"
                placeholder="利用者名"
                value={r.name}
                onChange={(e) => updateRow(i, 'name', e.target.value)}
              />
            </div>
            {/* 区分 + 追加ボタン */}
            <div className="col-span-2 p-2">
              <div className="flex items-center gap-2">
                <select
                  className="h-9 rounded-lg border border-stone-300 bg-white px-2 text-sm w-28 text-stone-900 focus:outline-none focus:ring-2 focus:ring-stone-200 focus:border-stone-500"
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
                  className="text-xs px-2 py-1 border rounded hover:bg-stone-50"
                  onClick={() => addKubunRowBelow(i)}
                  aria-label="区分行を下に追加"
                >＋</button>
              </div>
              {isSplitRow(i) && sameKubunAsAbove(i) && (
                <div className="mt-1 text-xs text-red-600">エラー：上段と区分が同じです</div>
              )}
            </div>
            {/* 利用日数 */}
            <div className="col-span-2 p-2">
              <select
                className="h-9 rounded-lg border border-stone-300 bg-white px-2 text-sm w-24 text-stone-900 focus:outline-none focus:ring-2 focus:ring-stone-200 focus:border-stone-500"
                value={r.days ?? ''}
                onChange={(e) => updateRow(i, 'days', e.target.value)}
              >
                <option value="">選択</option>
                {Array.from({ length: prevDays + 1 }).map((_, n) => (
                  <option key={n} value={String(n)}>{n}</option>
                ))}
              </select>
              {isSplitRow(i) && pairMismatch(i) && (
                <div className="mt-1 text-xs text-red-600">エラー：上段との合計が{prevDays}日を超えています</div>
              )}
            </div>
            {/* 変更日 + 削除二段階 */}
            <div className="col-span-2 p-2">
              <div className="flex items-center gap-2 flex-wrap">
                <select
                  className="h-9 rounded-lg border border-stone-300 bg-white px-2 text-sm w-24 text-stone-900 focus:outline-none focus:ring-2 focus:ring-stone-200 focus:border-stone-500"
                  value={r.change}
                  onChange={(e) => updateRow(i, 'change', e.target.value)}
                >
                  <option value="">—</option>
                  {Array.from({ length: prevDays }).map((_, n) => (
                    <option key={n + 1} value={String(n + 1)}>{n + 1}</option>
                  ))}
                </select>
                {pendingDeleteIndex === i ? (
                  <div className="flex items-center gap-1">
                    <button type="button" className="text-xs px-2 py-1 border rounded hover:bg-stone-50" onClick={() => setPendingDeleteIndex(null)}>削除しない</button>
                    <button type="button" className="text-xs px-2 py-1 border rounded text-red-700 hover:bg-red-50" onClick={() => { deleteRow(i); setPendingDeleteIndex(null); }}>削除する</button>
                  </div>
                ) : (
                  <button type="button" className="text-xs px-2 py-1 border rounded text-red-600 hover:bg-red-50" onClick={() => setPendingDeleteIndex(i)}>削除</button>
                )}
              </div>
            </div>
          </div>
        ))}

        <div className="border-t bg-stone-50 p-3 text-right">
          <button
            type="button"
            className="text-sm px-3 py-1.5 border rounded hover:bg-white"
            onClick={addBlankRow}
            aria-label="行を追加（部屋・利用者名）"
          >＋ 行を追加（部屋・利用者名）</button>
        </div>
      </div>
    </section>
  );
}
