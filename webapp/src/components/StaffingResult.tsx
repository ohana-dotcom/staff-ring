import { useMemo } from 'react';
import { calculateStaffing, type TableRow } from '../utils/staffingCalc';

interface StaffingResultProps {
  rows: TableRow[];
  prevMonthDays: number;
  prevMonthLabel: string;
}

export function StaffingResult({ rows, prevMonthDays, prevMonthLabel }: StaffingResultProps) {
  const result = useMemo(() => {
    return calculateStaffing(rows, prevMonthDays);
  }, [rows, prevMonthDays]);

  const { kubunTotals, average, staffHours } = result;

  return (
    <section className="bg-white rounded-xl shadow-md overflow-hidden border border-gray-100 mt-6">
      {/* Header */}
      <div className="bg-gradient-to-r from-indigo-50 to-purple-50 px-6 py-5 border-b border-indigo-200">
        <h2 className="text-xl font-bold text-gray-800">計算結果</h2>
        <p className="text-sm text-gray-600 mt-1">対象月: {prevMonthLabel}</p>
      </div>

      <div className="p-6 space-y-6">
        {/* 区分別延べ人数 */}
        <div>
          <h3 className="text-lg font-bold text-gray-800 mb-3">区分別延べ人数</h3>
          <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
            {Object.entries(kubunTotals).map(([kubun, total]) => (
              <div key={kubun} className="bg-gradient-to-br from-blue-50 to-indigo-50 p-4 rounded-lg border border-blue-100">
                <div className="text-sm text-gray-600 mb-1">区分 {kubun}</div>
                <div className="text-2xl font-bold text-indigo-600">{total} 人日</div>
              </div>
            ))}
          </div>
        </div>

        {/* 平均利用人数 */}
        <div>
          <h3 className="text-lg font-bold text-gray-800 mb-3">平均利用人数</h3>
          <div className="bg-gradient-to-r from-purple-50 to-pink-50 p-6 rounded-lg border border-purple-200">
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-4">
              {Object.entries(average.byKubun).map(([kubun, avg]) => (
                <div key={kubun} className="text-center">
                  <div className="text-xs text-gray-600 mb-1">区分 {kubun}</div>
                  <div className="text-lg font-semibold text-purple-700">{avg.toFixed(2)} 人</div>
                </div>
              ))}
            </div>
            <div className="border-t border-purple-200 pt-4 text-center">
              <div className="text-sm text-gray-600 mb-1">合計平均利用人数</div>
              <div className="text-3xl font-bold text-purple-600">{average.total.toFixed(2)} 人</div>
            </div>
          </div>
        </div>

        {/* 人員配置時間 */}
        <div>
          <h3 className="text-lg font-bold text-gray-800 mb-3">人員配置時間（週）</h3>
          <div className="space-y-4">
            {/* 世話人 */}
            <div className="bg-gradient-to-r from-green-50 to-emerald-50 p-5 rounded-lg border border-green-200">
              <div className="flex justify-between items-center">
                <div>
                  <div className="text-sm text-gray-600">世話人（サービス費Ⅲ）</div>
                  <div className="text-xs text-gray-500 mt-1">合計平均 ÷ 6 × 40</div>
                </div>
                <div className="text-3xl font-bold text-green-600">{staffHours.sewanin} 時間</div>
              </div>
            </div>

            {/* 生活支援員 */}
            <div className="bg-gradient-to-r from-blue-50 to-cyan-50 p-5 rounded-lg border border-blue-200">
              <div className="flex justify-between items-center">
                <div>
                  <div className="text-sm text-gray-600">生活支援員</div>
                  <div className="text-xs text-gray-500 mt-1">
                    (区分3÷9 + 区分4÷6 + 区分5÷4 + 区分6÷2.5) × 40
                  </div>
                </div>
                <div className="text-3xl font-bold text-blue-600">{staffHours.seikatsu} 時間</div>
              </div>
            </div>

            {/* 加算 */}
            <div className="bg-gradient-to-r from-amber-50 to-orange-50 p-5 rounded-lg border border-amber-200">
              <div className="mb-3">
                <div className="flex justify-between items-center">
                  <div>
                    <div className="text-sm text-gray-600">人員配置体制加算Ⅰ</div>
                    <div className="text-xs text-gray-500 mt-1">合計平均 ÷ 12 × 40</div>
                  </div>
                  <div className="text-3xl font-bold text-amber-600">{staffHours.kasanTotal} 時間</div>
                </div>
              </div>

              {/* 加算配分 */}
              <div className="border-t border-amber-200 pt-3 mt-3">
                <div className="text-xs font-semibold text-gray-700 mb-2">加算配分</div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="bg-white/50 p-3 rounded border border-amber-100">
                    <div className="text-xs text-gray-600">世話人へ配分</div>
                    <div className="text-lg font-bold text-amber-700">{staffHours.kasanAllocation.sewanin} 時間</div>
                  </div>
                  <div className="bg-white/50 p-3 rounded border border-amber-100">
                    <div className="text-xs text-gray-600">生活支援員へ配分</div>
                    <div className="text-lg font-bold text-amber-700">{staffHours.kasanAllocation.seikatsu} 時間</div>
                  </div>
                </div>
                <div className="mt-2 text-center">
                  <span className={`inline-block px-3 py-1 rounded-full text-xs font-semibold ${
                    staffHours.kasanAllocation.status === 'OK'
                      ? 'bg-green-100 text-green-700'
                      : 'bg-red-100 text-red-700'
                  }`}>
                    {staffHours.kasanAllocation.status}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
