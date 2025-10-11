import { useState, useEffect } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { FacilityTable } from './components/FacilityTable';
import { Header } from './components/Header';
import { StaffingResult } from './components/StaffingResult';
import { useGhMeta } from './hooks/useGhMeta';
import { useResidents } from './hooks/useResidents';

const queryClient = new QueryClient();

interface TableRow {
  room: number | string;
  name: string;
  kubun: string;
  change: string;
  days: string;
}

function AppContent() {
  const now = new Date();
  const next = new Date(now.getFullYear(), now.getMonth() + 1, 1);
  const [calcYear, setCalcYear] = useState(next.getFullYear());
  const [calcMonth, setCalcMonth] = useState(next.getMonth() + 1);
  const [facilityRows, setFacilityRows] = useState<Record<string, TableRow[]>>({});
  const [showSuccessMessage, setShowSuccessMessage] = useState(false);
  const [showResults, setShowResults] = useState(false);

  const { data: ghMetaData, isLoading: isLoadingMeta, error: metaError } = useGhMeta();

  // 最初の施設のIDを取得
  const firstFacilityId = ghMetaData?.facilities?.[0]?.id || '';

  // 利用者データを取得
  const { data: residentsData, refetch: refetchResidents, isFetching: isFetchingResidents } = useResidents(
    firstFacilityId,
    calcYear,
    calcMonth
  );

  // 利用者データが取得されたら、施設ごとのrowsを初期化
  useEffect(() => {
    if (residentsData && ghMetaData) {
      const newFacilityRows: Record<string, TableRow[]> = {};

      ghMetaData.facilities.forEach((facility) => {
        facility.units?.forEach((_unit, unitIndex) => {
          const key = `${facility.id}-${unitIndex}`;

          // この施設の利用者データを取得
          if (facility.id === residentsData.ghId && residentsData.residents.length > 0) {
            newFacilityRows[key] = residentsData.residents;
          } else {
            // デフォルトで1行
            newFacilityRows[key] = [
              { room: '', name: '', kubun: '1以下', change: '', days: String(residentsData?.prevMonthDays || 31) }
            ];
          }
        });
      });

      setFacilityRows(newFacilityRows);
      setShowSuccessMessage(true);
      setTimeout(() => setShowSuccessMessage(false), 3000);
    }
  }, [residentsData, ghMetaData]);

  // 年月が変更されたら自動的に利用者データを再取得
  useEffect(() => {
    if (firstFacilityId) {
      refetchResidents();
    }
  }, [calcYear, calcMonth, firstFacilityId]);

  // 利用日数は「計算月の前月」を対象
  const prevMonthLastDay = new Date(calcYear, calcMonth - 1, 0);
  const prevDays = prevMonthLastDay.getDate();
  const prevMonthLabel = `${prevMonthLastDay.getFullYear()}年${String(prevMonthLastDay.getMonth() + 1).padStart(2, '0')}月`;

  const years = Array.from({ length: 5 }, (_, i) => next.getFullYear() - 1 + i);

  if (isLoadingMeta) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="inline-block animate-spin rounded-full h-12 w-12 border-4 border-blue-600 border-t-transparent"></div>
          <p className="mt-4 text-gray-600 text-sm">読み込み中...</p>
        </div>
      </div>
    );
  }

  if (metaError) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
        <div className="bg-white border border-red-200 rounded-lg p-6 max-w-md shadow-sm">
          <div className="flex items-start gap-3">
            <svg className="w-6 h-6 text-red-600 flex-shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            <div>
              <h2 className="text-red-900 font-medium mb-1">エラーが発生しました</h2>
              <p className="text-red-700 text-sm">
                {metaError instanceof Error ? metaError.message : '施設情報の取得に失敗しました'}
              </p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const facilities = ghMetaData?.facilities || [];

  return (
    <div className="min-h-screen bg-gray-50">
      <Header
        calcYear={calcYear}
        calcMonth={calcMonth}
        years={years}
        onYearChange={setCalcYear}
        onMonthChange={setCalcMonth}
      />

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Success Message */}
        {showSuccessMessage && (
          <div className="mb-4 bg-green-100 border-l-4 border-green-500 p-4 rounded-lg shadow-md animate-fade-in">
            <div className="flex items-center gap-2">
              <span className="text-2xl">✅</span>
              <p className="text-green-800 font-medium">利用者データを読み込みました!</p>
            </div>
          </div>
        )}

        {/* Load Residents Button */}
        <div className="mb-8 bg-gradient-to-r from-green-50 to-emerald-50 border-2 border-green-200 rounded-xl p-5 shadow-md">
          <div className="flex items-center justify-between">
            <div className="flex-1">
              <div className="flex items-center gap-2">
                <span className="text-2xl">📊</span>
                <h3 className="text-base font-bold text-gray-800">利用者マスタ連携</h3>
              </div>
              <p className="text-sm text-gray-600 mt-1.5 ml-9">スプレッドシートから最新の利用者データを読み込みます</p>
            </div>
            <button
              type="button"
              className="ml-6 inline-flex items-center gap-2 px-5 py-3 bg-gradient-to-r from-green-600 to-emerald-600 hover:from-green-700 hover:to-emerald-700 text-white font-bold rounded-xl shadow-lg hover:shadow-xl transition-all duration-200 text-sm disabled:opacity-50 disabled:cursor-not-allowed"
              onClick={() => refetchResidents()}
              disabled={isFetchingResidents}
            >
              {isFetchingResidents ? (
                <>
                  <div className="animate-spin rounded-full h-5 w-5 border-2 border-white border-t-transparent"></div>
                  <span>読み込み中...</span>
                </>
              ) : (
                <>
                  <span className="text-lg">🔄</span>
                  <span>データ読み込み</span>
                </>
              )}
            </button>
          </div>
        </div>

        <div className="space-y-6">
          {facilities.map((facility) => {
            const units = facility.units || [];

            return units.map((unit, unitIndex) => {
              const key = `${facility.id}-${unitIndex}`;
              const meta = [
                `開所日 ${facility.openingDate}`,
                `定員 ${unit.capacity}名`
              ];

              const rows = facilityRows[key] || [
                { room: '', name: '', kubun: '1以下', change: '', days: String(prevDays) },
              ];

              return (
                <FacilityTable
                  key={key}
                  title={unit.unitName || facility.name}
                  meta={meta}
                  initialRows={rows}
                  prevDays={prevDays}
                  prevMonthLabel={prevMonthLabel}
                  roomOptions={unit.roomNumbers}
                  onChange={(newRows) => {
                    setFacilityRows(prev => ({
                      ...prev,
                      [key]: newRows
                    }));
                  }}
                />
              );
            });
          })}
        </div>

        {/* 確定ボタン */}
        <div className="mt-8 bg-gradient-to-r from-blue-50 to-indigo-50 border-2 border-blue-200 rounded-xl p-6 shadow-md">
          <div className="flex items-center justify-between">
            <div className="flex-1">
              <div className="flex items-center gap-2">
                <span className="text-2xl">✅</span>
                <p className="text-gray-900 font-bold text-base">データ入力が完了したら、確定ボタンを押してください</p>
              </div>
              <p className="text-gray-600 text-sm mt-2 ml-9">確定後、人員配置時間が自動計算されます</p>
            </div>
            <button
              type="button"
              className="ml-6 inline-flex items-center gap-2 px-6 py-3.5 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white font-bold rounded-xl shadow-lg hover:shadow-xl transition-all duration-200"
              onClick={() => {
                console.log('=== 確定ボタンクリック ===');
                console.log('showResults (before):', showResults);
                console.log('facilityRows:', facilityRows);
                console.log('facilities:', facilities);
                setShowResults(true);
                console.log('setShowResults(true) called');

                // 状態更新後の確認用（次のレンダリングサイクルで実行）
                setTimeout(() => {
                  console.log('showResults (after timeout):', showResults);
                }, 100);
              }}
            >
              <span className="text-lg">✓</span>
              <span>確定する</span>
            </button>
          </div>
        </div>

        {/* 計算結果 */}
        {(() => {
          console.log('=== 計算結果レンダリング ===');
          console.log('showResults:', showResults);

          if (!showResults) {
            console.log('showResults is false, not rendering results');
            return null;
          }

          console.log('Rendering results for facilities:', facilities.length);

          return facilities.map((facility) => {
            const units = facility.units || [];
            console.log(`Facility ${facility.id} has ${units.length} units`);

            return units.map((_unit, unitIndex) => {
              const key = `${facility.id}-${unitIndex}`;
              const rows = facilityRows[key] || [];

              console.log(`Unit ${key}: ${rows.length} rows`);

              if (rows.length === 0) {
                console.log(`Skipping ${key} - no rows`);
                return null;
              }

              console.log(`Rendering StaffingResult for ${key}`);
              return (
                <StaffingResult
                  key={`result-${key}`}
                  rows={rows}
                  prevMonthDays={prevDays}
                  prevMonthLabel={prevMonthLabel}
                />
              );
            });
          });
        })()}
      </main>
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
