import { useState } from 'react';

function FacilityTable({
  title,
  meta,
  initialRows,
  prevDays,
  prevMonthLabel,
  roomOptions = [],
}: {
  title: string;
  meta: string[];
  initialRows: { room: number | string; name: string; kubun: string; change: string; days: string }[];
  prevDays: number;
  prevMonthLabel: string;
  roomOptions?: Array<number | string>;
}) {
  const [rows, setRows] = useState(initialRows);
  const [pendingDeleteIndex, setPendingDeleteIndex] = useState<number | null>(null);

  function addKubunRowBelow(index: number) {
    const newRow = { room: '' as number | string, name: '', kubun: '2以下', change: '', days: '' };
    setRows((prev) => {
      const copy = [...prev];
      copy.splice(index + 1, 0, newRow);
      return copy;
    });
  }
  function deleteRow(index: number) {
    setRows((prev) => prev.filter((_, i) => i !== index));
  }
  function addBlankRow() {
    const newRow = { room: '' as number | string, name: '', kubun: '2以下', change: '', days: String(prevDays) };
    setRows((prev) => [...prev, newRow]);
  }
  function updateRow<K extends keyof (typeof rows)[number]>(index: number, key: K, value: any) {
    setRows((prev) => {
      const copy = [...prev];
      copy[index] = { ...copy[index], [key]: value } as any;
      return copy;
    });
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
    return a + b > prevDays; // 超過のみエラー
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

export default function MockScreen() {
  const now = new Date();
  const next = new Date(now.getFullYear(), now.getMonth() + 1, 1);
  const [calcYear, setCalcYear] = useState(next.getFullYear());
  const [calcMonth, setCalcMonth] = useState(next.getMonth() + 1); // 1-12
  const calcMonthLabel = `${calcYear}年${String(calcMonth).padStart(2,'0')}月`;
  // 利用日数は「計算月の前月」を対象
  const prevMonthLastDay = new Date(calcYear, calcMonth - 1, 0); // 計算月の前月の最終日
  const prevDays = prevMonthLastDay.getDate();
  const prevMonthLabel = `${prevMonthLastDay.getFullYear()}年${String(prevMonthLastDay.getMonth()+1).padStart(2,'0')}月`;

  const years = Array.from({ length: 5 }, (_, i) => next.getFullYear() - 1 + i);

  return (
    <div className="mx-auto max-w-5xl p-8 bg-stone-50 text-stone-900">
      {/* Header */}
      <div className="border-b pb-4 mb-6">
        <h1 className="text-2xl font-semibold tracking-tight">人員配置計算システム</h1>
        <div className="mt-2 inline-flex items-center gap-2 text-sm rounded-lg border bg-white px-3 py-1.5">
          <span className="text-stone-500">計算月</span>
          <select
            className="h-9 rounded-lg border border-stone-300 bg-white px-2 text-sm text-stone-900 focus:outline-none focus:ring-2 focus:ring-stone-200 focus:border-stone-500"
            value={calcYear}
            onChange={(e) => setCalcYear(Number(e.target.value))}
          >
            {years.map((y) => (
              <option key={y} value={y}>{y}年</option>
            ))}
          </select>
          <select
            className="h-9 rounded-lg border border-stone-300 bg-white px-2 text-sm text-stone-900 focus:outline-none focus:ring-2 focus:ring-stone-200 focus:border-stone-500"
            value={calcMonth}
            onChange={(e) => setCalcMonth(Number(e.target.value))}
          >
            {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => (
              <option key={m} value={m}>{String(m).padStart(2,'0')}月</option>
            ))}
          </select>
          {/* {calcMonthLabel} 表示は不要 */}
        </div>
      </div>

      {/* GH A */}
      <FacilityTable
        title="グループホームA"
        meta={["開所日 2024/12/01", "定員 4名", "部屋番号 402 / 501 / 502 / 503"]}
        initialRows={[
          { room: 402, name: '田中 太郎', kubun: '2以下', change: '21', days: String(prevDays) },
          { room: '', name: '', kubun: '', change: '', days: '' },
          { room: 501, name: '佐藤 次郎', kubun: '3', change: '', days: String(prevDays) },
          { room: 502, name: '山田 花', kubun: '2以下', change: '', days: String(prevDays) },
        ]}
        prevDays={prevDays}
        prevMonthLabel={prevMonthLabel}
        roomOptions={[402, 501, 502, 503]}
      />

      {/* GH A (追加) */}
      <FacilityTable
        title="グループホームA（追加）"
        meta={["開所日 2025/03/01", "定員 2名"]}
        initialRows={[
          { room: 201, name: '鈴木 一郎', kubun: '4', change: '', days: String(prevDays) },
          { room: 202, name: '高橋 花子', kubun: '5', change: '', days: String(prevDays) },
        ]}
        prevDays={prevDays}
        prevMonthLabel={prevMonthLabel}
        roomOptions={[201, 202]}
      />

      {/* GH B */}
      <FacilityTable
        title="グループホームB"
        meta={["開所日 2024/04/01", "定員 3名", "部屋番号 301 / 302 / 303"]}
        initialRows={[
          { room: 301, name: '小林 優', kubun: '3', change: '', days: String(prevDays) },
          { room: 302, name: '松本 理恵', kubun: '2以下', change: '', days: String(prevDays - 2) },
          { room: 303, name: '', kubun: '', change: '', days: '' },
        ]}
        prevDays={prevDays}
        prevMonthLabel={prevMonthLabel}
        roomOptions={[301, 302, 303]}
      />

      <div className="mt-8 flex justify-end">
        <button
          type="button"
          className="px-4 py-2 rounded-lg border bg-white hover:bg-stone-50 text-sm font-medium"
          onClick={() => alert('確定処理（未実装）')}
        >確定する</button>
      </div>

      <div className="h-10" />
    </div>
  );
}
