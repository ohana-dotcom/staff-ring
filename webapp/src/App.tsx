import { useState } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { FacilityTable } from './components/FacilityTable';
import { useGhMeta } from './hooks/useGhMeta';

const queryClient = new QueryClient();

function AppContent() {
  const now = new Date();
  const next = new Date(now.getFullYear(), now.getMonth() + 1, 1);
  const [calcYear, setCalcYear] = useState(next.getFullYear());
  const [calcMonth, setCalcMonth] = useState(next.getMonth() + 1);

  const { data: ghMetaData, isLoading: isLoadingMeta, error: metaError } = useGhMeta();

  // 利用日数は「計算月の前月」を対象
  const prevMonthLastDay = new Date(calcYear, calcMonth - 1, 0);
  const prevDays = prevMonthLastDay.getDate();
  const prevMonthLabel = `${prevMonthLastDay.getFullYear()}年${String(prevMonthLastDay.getMonth() + 1).padStart(2, '0')}月`;

  const years = Array.from({ length: 5 }, (_, i) => next.getFullYear() - 1 + i);

  if (isLoadingMeta) {
    return (
      <div className="min-h-screen bg-stone-50 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"></div>
          <p className="mt-4 text-gray-600">読み込み中...</p>
        </div>
      </div>
    );
  }

  if (metaError) {
    return (
      <div className="min-h-screen bg-stone-50 flex items-center justify-center">
        <div className="bg-red-50 border border-red-200 rounded-lg p-6 max-w-md">
          <h2 className="text-red-800 font-bold text-lg mb-2">エラー</h2>
          <p className="text-red-600">
            {metaError instanceof Error ? metaError.message : '施設情報の取得に失敗しました'}
          </p>
        </div>
      </div>
    );
  }

  const facilities = ghMetaData?.facilities || [];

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
              <option key={m} value={m}>{String(m).padStart(2, '0')}月</option>
            ))}
          </select>
        </div>
      </div>

      {/* 施設ごとのテーブル */}
      {facilities.map((facility) => {
        const units = facility.units || [];

        return units.map((unit, unitIndex) => {
          const meta = [
            `開所日 ${facility.openingDate}`,
            `定員 ${unit.capacity}名`,
            unit.roomNumbers && unit.roomNumbers.length > 0 ? `部屋番号 ${unit.roomNumbers.join(' / ')}` : '',
          ].filter(Boolean);

          // 初期データは空行1つ
          const initialRows = [
            { room: '', name: '', kubun: '2以下', change: '', days: String(prevDays) },
          ];

          return (
            <FacilityTable
              key={`${facility.id}-${unitIndex}`}
              title={unit.unitName || facility.name}
              meta={meta}
              initialRows={initialRows}
              prevDays={prevDays}
              prevMonthLabel={prevMonthLabel}
              roomOptions={unit.roomNumbers}
            />
          );
        });
      })}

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

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AppContent />
    </QueryClientProvider>
  );
}
