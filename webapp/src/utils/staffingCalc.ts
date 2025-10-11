/**
 * staffingCalc.ts
 * 人員配置時間計算ロジック（クライアント側実装）
 */

export interface TableRow {
  room: number | string;
  name: string;
  kubun: string;
  change: string;
  days: string;
}

export interface KubunTotals {
  '1以下': number;
  '2': number;
  '3': number;
  '4': number;
  '5': number;
  '6': number;
}

export interface AverageTotals {
  byKubun: KubunTotals;
  total: number;
}

export interface StaffingHours {
  sewanin: number;
  seikatsu: number;
  kasanTotal: number;
  kasanAllocation: {
    sewanin: number;
    seikatsu: number;
    status: 'OK' | '要調整';
  };
}

/**
 * 利用者データから区分別延べ人数を計算
 * @param rows - 利用者データ行
 * @param prevMonthDays - 前月の日数
 * @returns 区分別延べ人数
 */
export function computeKubunTotals(rows: TableRow[], prevMonthDays: number): KubunTotals {
  const totals: KubunTotals = {
    '1以下': 0,
    '2': 0,
    '3': 0,
    '4': 0,
    '5': 0,
    '6': 0,
  };

  console.log('computeKubunTotals called with', rows.length, 'rows, prevMonthDays:', prevMonthDays);

  for (const row of rows) {
    // 空行をスキップ
    if (!row.name && !row.room) continue;

    // 区分が空または「選択」の場合は「1以下」として扱う（仕様書より）
    let kubun = row.kubun && row.kubun !== '' && row.kubun !== '選択' ? row.kubun : '1以下';

    // 区分の正規化：「区分２」→「2」、全角数字を半角に変換
    if (kubun.startsWith('区分')) {
      const numberPart = kubun.replace('区分', '').trim();
      // 全角数字を半角に変換: ０→0, １→1, ２→2, etc.
      kubun = numberPart.replace(/[０-９]/g, (s) => String.fromCharCode(s.charCodeAt(0) - 0xFEE0));
    }

    const days = parseInt(row.days) || 0;

    console.log('Row:', row.name, '| kubun:', row.kubun, '→', kubun, '| days:', days);

    // 区分変更がある場合は分割処理
    if (row.change) {
      const changeDay = parseInt(row.change);

      // この行の区分は変更日以降の区分
      const daysAfterChange = prevMonthDays - changeDay + 1;

      if (kubun === '2以下') {
        // '2以下'は区分2として扱う
        totals['2'] += daysAfterChange;
      } else if (kubun in totals) {
        totals[kubun as keyof KubunTotals] += daysAfterChange;
      }

      // 前の行（変更前の区分）を探す必要があるが、
      // ここでは簡易的に次の行が同じ利用者（部屋・名前なし）の場合にその区分を使う
      // 実際の実装では、行の並び順に依存
    } else {
      // 通常処理
      if (kubun === '2以下') {
        // '2以下'は区分2として扱う
        totals['2'] += days;
      } else if (kubun in totals) {
        totals[kubun as keyof KubunTotals] += days;
      }
    }
  }

  console.log('Final totals:', totals);
  return totals;
}

/**
 * 区分別延べ人数から平均利用人数を計算
 * @param kubunTotals - 区分別延べ人数
 * @param prevMonthDays - 前月の日数
 * @returns 平均利用人数
 */
export function computeAverage(kubunTotals: KubunTotals, prevMonthDays: number): AverageTotals {
  const byKubun: KubunTotals = {
    '1以下': 0,
    '2': 0,
    '3': 0,
    '4': 0,
    '5': 0,
    '6': 0,
  };

  let total = 0;

  for (const kubun in kubunTotals) {
    const avg = kubunTotals[kubun as keyof KubunTotals] / prevMonthDays;
    byKubun[kubun as keyof KubunTotals] = Math.round(avg * 100) / 100;
    total += kubunTotals[kubun as keyof KubunTotals];
  }

  return {
    byKubun,
    total: Math.round((total / prevMonthDays) * 100) / 100,
  };
}

/**
 * 平均利用人数から人員配置時間を計算
 * @param avgTotals - 平均利用人数
 * @returns 人員配置時間
 */
export function computeStaffHours(avgTotals: AverageTotals): StaffingHours {
  const { total, byKubun } = avgTotals;

  // 世話人（サービス費Ⅲ）: 合計平均利用人数 ÷ 6 × 40
  const sewanin = Math.round((total / 6) * 40 * 10) / 10;

  // 生活支援員: (区分3÷9 + 区分4÷6 + 区分5÷4 + 区分6÷2.5) × 40
  const seikatsu = Math.round((
    (byKubun['3'] / 9) +
    (byKubun['4'] / 6) +
    (byKubun['5'] / 4) +
    (byKubun['6'] / 2.5)
  ) * 40 * 10) / 10;

  // 人員配置体制加算Ⅰ: 合計平均利用人数 ÷ 12 × 40
  const kasanTotal = Math.round((total / 12) * 40 * 10) / 10;

  return {
    sewanin,
    seikatsu,
    kasanTotal,
    kasanAllocation: {
      sewanin: 0,
      seikatsu: kasanTotal,
      status: kasanTotal === 0 ? 'OK' : '要調整',
    },
  };
}

/**
 * 利用者データから人員配置時間を一括計算
 * @param rows - 利用者データ行
 * @param prevMonthDays - 前月の日数
 * @returns 人員配置時間
 */
export function calculateStaffing(rows: TableRow[], prevMonthDays: number): {
  kubunTotals: KubunTotals;
  average: AverageTotals;
  staffHours: StaffingHours;
} {
  const kubunTotals = computeKubunTotals(rows, prevMonthDays);
  const average = computeAverage(kubunTotals, prevMonthDays);
  const staffHours = computeStaffHours(average);

  return {
    kubunTotals,
    average,
    staffHours,
  };
}
