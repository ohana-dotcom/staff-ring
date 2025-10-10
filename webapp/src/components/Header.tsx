import React from 'react';
import type { Facility } from '../types/api';

interface HeaderProps {
  facilities: Facility[];
  selectedGhId: string | null;
  selectedYear: number;
  selectedMonth: number;
  onGhChange: (ghId: string) => void;
  onYearChange: (year: number) => void;
  onMonthChange: (month: number) => void;
}

export function Header({
  facilities,
  selectedGhId,
  selectedYear,
  selectedMonth,
  onGhChange,
  onYearChange,
  onMonthChange,
}: HeaderProps) {
  const currentYear = new Date().getFullYear();
  const years = Array.from({ length: 5 }, (_, i) => currentYear + 1 - i);
  const months = Array.from({ length: 12 }, (_, i) => i + 1);

  return (
    <header className="bg-white border-b border-gray-200 px-6 py-4">
      <div className="max-w-7xl mx-auto">
        <h1 className="text-2xl font-bold text-gray-900 mb-4">
          人員配置計算システム
        </h1>

        <div className="flex flex-wrap gap-4">
          {/* GHセレクタ */}
          <div className="flex items-center gap-2">
            <label htmlFor="gh-select" className="text-sm font-medium text-gray-700">
              GH:
            </label>
            <select
              id="gh-select"
              value={selectedGhId || ''}
              onChange={(e) => onGhChange(e.target.value)}
              className="block rounded-md border-gray-300 shadow-sm focus:border-blue-500 focus:ring-blue-500 text-sm"
            >
              <option value="">選択してください</option>
              {facilities.map((facility) => (
                <option key={facility.id} value={facility.id}>
                  {facility.name}
                </option>
              ))}
            </select>
          </div>

          {/* 年セレクタ */}
          <div className="flex items-center gap-2">
            <label htmlFor="year-select" className="text-sm font-medium text-gray-700">
              年:
            </label>
            <select
              id="year-select"
              value={selectedYear}
              onChange={(e) => onYearChange(Number(e.target.value))}
              className="block rounded-md border-gray-300 shadow-sm focus:border-blue-500 focus:ring-blue-500 text-sm"
            >
              {years.map((year) => (
                <option key={year} value={year}>
                  {year}年
                </option>
              ))}
            </select>
          </div>

          {/* 月セレクタ */}
          <div className="flex items-center gap-2">
            <label htmlFor="month-select" className="text-sm font-medium text-gray-700">
              月:
            </label>
            <select
              id="month-select"
              value={selectedMonth}
              onChange={(e) => onMonthChange(Number(e.target.value))}
              className="block rounded-md border-gray-300 shadow-sm focus:border-blue-500 focus:ring-blue-500 text-sm"
            >
              {months.map((month) => (
                <option key={month} value={month}>
                  {month}月
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>
    </header>
  );
}
