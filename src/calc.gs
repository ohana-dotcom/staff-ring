/**
 * calc.gs
 * 計算ロジック
 */

/**
 * determinePattern - 平均利用人数の計算パターンを判定
 * @param {Date} openingDate - 開所日
 * @param {Date} targetMonth - 対象月の1日
 * @returns {number} パターン番号 (1-4)
 */
function determinePattern(openingDate, targetMonth) {
  try {
    // 対象月の月末
    var targetMonthEnd = new Date(targetMonth.getFullYear(), targetMonth.getMonth() + 1, 0);

    // 開所日からの経過月数を計算
    var monthsDiff = (targetMonthEnd.getFullYear() - openingDate.getFullYear()) * 12 +
                     (targetMonthEnd.getMonth() - openingDate.getMonth());

    // パターン1: 開所から半年以内
    if (monthsDiff < 6) {
      return 1;
    }

    // パターン2: 半年超～1年以内
    if (monthsDiff < 12) {
      return 2;
    }

    // パターン3または4: 1年超
    // 年度経験の判定（4月～3月を一度でも満了しているか）
    var firstFiscalYearEnd = new Date(
      openingDate.getMonth() >= 3 ? openingDate.getFullYear() + 1 : openingDate.getFullYear(),
      2, // 3月（0-indexed）
      31
    );

    // パターン4: 年度経験済み
    if (targetMonthEnd > firstFiscalYearEnd) {
      return 4;
    }

    // パターン3: 1年超かつ年度未経験
    return 3;

  } catch (error) {
    Logger.log('Error in determinePattern: ' + error.message);
    throw new Error('Failed to determine pattern: ' + error.message);
  }
}

/**
 * computeAverage - 区分別・合計の平均人数を算出
 * @param {Array<Object>} residentLogs - 利用者実績
 * @param {Object} patternContext - パターン情報
 * @returns {Object} 平均人数
 */
function computeAverage(residentLogs, patternContext) {
  try {
    // TODO: 実装
    Logger.log('Computing average for pattern: ' + patternContext.pattern);

    return {
      byKubun: {
        '1以下': 0,
        '2': 0,
        '3': 0,
        '4': 0,
        '5': 0,
        '6': 0
      },
      total: 0
    };

  } catch (error) {
    Logger.log('Error in computeAverage: ' + error.message);
    throw new Error('Failed to compute average: ' + error.message);
  }
}

/**
 * computeStaffHours - 世話人/生活支援員/加算の週時間を計算
 * @param {Object} avgTotals - 平均人数
 * @returns {Object} 人員配置時間
 */
function computeStaffHours(avgTotals) {
  try {
    var total = avgTotals.total;
    var byKubun = avgTotals.byKubun;

    // 世話人（サービス費Ⅲ）: 合計平均利用人数 ÷ 6 × 40
    var sewanin = Math.round((total / 6) * 40 * 10) / 10;

    // 生活支援員: (区分3÷9 + 区分4÷6 + 区分5÷4 + 区分6÷2.5) × 40
    var seikatsu = Math.round((
      (byKubun['3'] / 9) +
      (byKubun['4'] / 6) +
      (byKubun['5'] / 4) +
      (byKubun['6'] / 2.5)
    ) * 40 * 10) / 10;

    // 人員配置体制加算Ⅰ: 合計平均利用人数 ÷ 12 × 40
    var kasanTotal = Math.round((total / 12) * 40 * 10) / 10;

    return {
      sewanin: sewanin,
      seikatsu: seikatsu,
      kasanTotal: kasanTotal,
      kasanAllocation: {
        sewanin: 0,
        seikatsu: kasanTotal,
        status: kasanTotal === 0 ? 'OK' : '要調整'
      }
    };

  } catch (error) {
    Logger.log('Error in computeStaffHours: ' + error.message);
    throw new Error('Failed to compute staff hours: ' + error.message);
  }
}
