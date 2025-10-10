interface HeaderProps {
  calcYear: number;
  calcMonth: number;
  years: number[];
  onYearChange: (year: number) => void;
  onMonthChange: (month: number) => void;
}

export function Header({ calcYear, calcMonth, years, onYearChange, onMonthChange }: HeaderProps) {
  return (
    <header className="bg-gradient-to-r from-blue-600 to-blue-700 sticky top-0 z-10 shadow-md">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          {/* Left: Title */}
          <div className="flex items-center gap-3">
            <div className="flex items-center justify-center w-10 h-10 bg-white/20 rounded-lg backdrop-blur-sm">
              <span className="text-2xl">👥</span>
            </div>
            <div>
              <h1 className="text-lg font-bold text-white">人員配置計算システム</h1>
              <p className="text-xs text-blue-100">ONE GROUP HOME</p>
            </div>
          </div>

          {/* Right: Month Selector */}
          <div className="flex items-center gap-2 bg-white/10 rounded-lg px-4 py-2 backdrop-blur-sm">
            <span className="text-sm font-medium text-white">📅</span>
            <select
              className="h-8 rounded-md border-0 bg-white px-3 text-sm text-gray-900 focus:outline-none focus:ring-2 focus:ring-white shadow-sm"
              value={calcYear}
              onChange={(e) => onYearChange(Number(e.target.value))}
            >
              {years.map((y) => (
                <option key={y} value={y}>{y}年</option>
              ))}
            </select>
            <select
              className="h-8 rounded-md border-0 bg-white px-3 text-sm text-gray-900 focus:outline-none focus:ring-2 focus:ring-white shadow-sm"
              value={calcMonth}
              onChange={(e) => onMonthChange(Number(e.target.value))}
            >
              {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => (
                <option key={m} value={m}>{String(m).padStart(2, '0')}月</option>
              ))}
            </select>
          </div>
        </div>
      </div>
    </header>
  );
}
