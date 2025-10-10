import { useState } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Header } from './components/Header';
import { useGhMeta } from './hooks/useGhMeta';
import { useCalc } from './hooks/useCalc';

const queryClient = new QueryClient();

function AppContent() {
  const currentDate = new Date();
  const [selectedGhId, setSelectedGhId] = useState<string | null>(null);
  const [selectedYear, setSelectedYear] = useState(currentDate.getFullYear());
  const [selectedMonth, setSelectedMonth] = useState(currentDate.getMonth() + 1);

  const { data: ghMetaData, isLoading: isLoadingMeta, error: metaError } = useGhMeta();
  const { data: calcData, isLoading: isLoadingCalc, error: calcError } = useCalc(
    selectedGhId,
    selectedYear,
    selectedMonth
  );

  if (isLoadingMeta) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"></div>
          <p className="mt-4 text-gray-600">読み込み中...</p>
        </div>
      </div>
    );
  }

  if (metaError) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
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
    <div className="min-h-screen bg-gray-50">
      <Header
        facilities={facilities}
        selectedGhId={selectedGhId}
        selectedYear={selectedYear}
        selectedMonth={selectedMonth}
        onGhChange={setSelectedGhId}
        onYearChange={setSelectedYear}
        onMonthChange={setSelectedMonth}
      />

      <main className="max-w-7xl mx-auto px-6 py-8">
        {!selectedGhId ? (
          <div className="bg-blue-50 border border-blue-200 rounded-lg p-6">
            <p className="text-blue-800">
              👆 GHを選択してください
            </p>
          </div>
        ) : isLoadingCalc ? (
          <div className="bg-white rounded-lg shadow p-8 text-center">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"></div>
            <p className="mt-4 text-gray-600">計算中...</p>
          </div>
        ) : calcError ? (
          <div className="bg-red-50 border border-red-200 rounded-lg p-6">
            <h2 className="text-red-800 font-bold text-lg mb-2">計算エラー</h2>
            <p className="text-red-600">
              {calcError instanceof Error ? calcError.message : '計算に失敗しました'}
            </p>
          </div>
        ) : calcData ? (
          <div className="space-y-6">
            {/* 計算パターン表示 */}
            <div className="bg-white rounded-lg shadow p-6">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-lg font-bold text-gray-900">
                    {calcData.facility.name}
                  </h2>
                  <p className="text-sm text-gray-600 mt-1">
                    対象月: {calcData.targetMonth}
                  </p>
                </div>
                <div className="bg-blue-50 px-4 py-2 rounded-lg">
                  <p className="text-sm font-medium text-blue-900">
                    {calcData.average.patternLabel}
                  </p>
                  {calcData.average.period && (
                    <p className="text-xs text-blue-700 mt-1">
                      {calcData.average.period.from} 〜 {calcData.average.period.to}
                      （{calcData.average.period.days}日間）
                    </p>
                  )}
                </div>
              </div>
            </div>

            {/* 平均利用人数 */}
            <div className="bg-white rounded-lg shadow p-6">
              <h3 className="text-lg font-bold text-gray-900 mb-4">平均利用人数</h3>
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-gray-200">
                  <thead className="bg-gray-50">
                    <tr>
                      <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">区分</th>
                      <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase">平均</th>
                    </tr>
                  </thead>
                  <tbody className="bg-white divide-y divide-gray-200">
                    {Object.entries(calcData.average.byKubun).map(([kubun, value]) => (
                      <tr key={kubun}>
                        <td className="px-4 py-3 text-sm text-gray-900">区分{kubun}</td>
                        <td className="px-4 py-3 text-sm text-gray-900 text-right font-mono">{value.toFixed(2)}</td>
                      </tr>
                    ))}
                    <tr className="bg-gray-50 font-bold">
                      <td className="px-4 py-3 text-sm text-gray-900">合計</td>
                      <td className="px-4 py-3 text-sm text-gray-900 text-right font-mono">
                        {calcData.average.total.toFixed(2)}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>

            {/* 人員配置時間 */}
            <div className="bg-white rounded-lg shadow p-6">
              <h3 className="text-lg font-bold text-gray-900 mb-4">人員配置時間（週）</h3>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="bg-blue-50 p-4 rounded-lg">
                  <p className="text-sm text-blue-600 font-medium">世話人（サービス費Ⅲ）</p>
                  <p className="text-2xl font-bold text-blue-900 mt-2">
                    {calcData.staffHours.sewanin.toFixed(1)}
                    <span className="text-sm font-normal ml-1">時間</span>
                  </p>
                </div>
                <div className="bg-green-50 p-4 rounded-lg">
                  <p className="text-sm text-green-600 font-medium">生活支援員</p>
                  <p className="text-2xl font-bold text-green-900 mt-2">
                    {calcData.staffHours.seikatsu.toFixed(1)}
                    <span className="text-sm font-normal ml-1">時間</span>
                  </p>
                </div>
                <div className="bg-purple-50 p-4 rounded-lg">
                  <p className="text-sm text-purple-600 font-medium">加算Ⅰ</p>
                  <p className="text-2xl font-bold text-purple-900 mt-2">
                    {calcData.staffHours.kasanTotal.toFixed(1)}
                    <span className="text-sm font-normal ml-1">時間</span>
                  </p>
                </div>
              </div>
            </div>

            {/* 利用者一覧（簡易版） */}
            <div className="bg-white rounded-lg shadow p-6">
              <h3 className="text-lg font-bold text-gray-900 mb-4">
                利用者一覧（{calcData.prevMonth.year}年{calcData.prevMonth.month}月）
              </h3>
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-gray-200">
                  <thead className="bg-gray-50">
                    <tr>
                      <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">部屋</th>
                      <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">氏名</th>
                      <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">区分</th>
                      <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase">日数</th>
                    </tr>
                  </thead>
                  <tbody className="bg-white divide-y divide-gray-200">
                    {calcData.inputRows.map((row, index) => (
                      <tr key={index} className={row.errors.length > 0 ? 'bg-red-50' : ''}>
                        <td className="px-4 py-3 text-sm text-gray-900">{row.room}</td>
                        <td className="px-4 py-3 text-sm text-gray-900">{row.residentName}</td>
                        <td className="px-4 py-3 text-sm text-gray-900">{row.kubun}</td>
                        <td className="px-4 py-3 text-sm text-gray-900 text-right">{row.days}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        ) : null}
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
