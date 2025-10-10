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
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-blue-50">
      {/* Header */}
      <div className="bg-white shadow-sm border-b border-gray-200">
        <div className="mx-auto max-w-6xl px-6 py-6">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-3xl font-bold text-gray-900">人員配置計算システム</h1>
              <p className="text-sm text-gray-600 mt-1">ONE GROUP HOME 利用者管理</p>
            </div>
            <div className="flex items-center gap-3 bg-blue-50 px-4 py-3 rounded-lg border border-blue-200">
              <svg className="w-5 h-5 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
              </svg>
              <span className="text-sm font-medium text-blue-900">計算月</span>
              <select
                className="h-10 rounded-md border border-gray-300 bg-white px-3 text-sm text-gray-900 shadow-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                value={calcYear}
                onChange={(e) => setCalcYear(Number(e.target.value))}
              >
                {years.map((y) => (
                  <option key={y} value={y}>{y}年</option>
                ))}
              </select>
              <select
                className="h-10 rounded-md border border-gray-300 bg-white px-3 text-sm text-gray-900 shadow-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                value={calcMonth}
                onChange={(e) => setCalcMonth(Number(e.target.value))}
              >
                {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => (
                  <option key={m} value={m}>{String(m).padStart(2, '0')}月</option>
                ))}
              </select>
            </div>
          </div>
        </div>
      </div>

      <div className="mx-auto max-w-6xl px-6 py-8">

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

      <div className="mt-10 sticky bottom-0 bg-white border-t border-gray-200 shadow-lg rounded-t-xl p-6">
        <div className="flex items-center justify-between">
          <div className="text-sm text-gray-600">
            <p className="font-medium">データ入力が完了したら、確定ボタンを押してください</p>
            <p className="text-xs mt-1">確定後、人員配置時間が自動計算されます</p>
          </div>
          <button
            type="button"
            className="flex items-center gap-2 px-8 py-3 rounded-lg bg-gradient-to-r from-blue-600 to-blue-700 hover:from-blue-700 hover:to-blue-800 text-white font-bold shadow-lg hover:shadow-xl transition-all"
            onClick={() => alert('確定処理（未実装）')}
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            確定する
          </button>
        </div>
      </div>
      </div>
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
