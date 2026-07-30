/**
 * calc.gs
 * 計算ロジック
 */

/**
 * determinePattern - 平均利用人数の計算パターンを判定
 * @param {Date} openingDate - 開所日（最新の有効な開所日）
 * @param {Date} targetMonth - 対象月の1日
 * @param {Object} ghConfig - GH設定（getGHConfigの戻り値、オプション）
 * @returns {number} パターン番号 (1-5)
 */
function determinePattern(openingDate, targetMonth, ghConfig) {
  try {
    // 対象月の月末
    var targetMonthEnd = new Date(targetMonth.getFullYear(), targetMonth.getMonth() + 1, 0);

    // 減少後の判定（ghConfigが渡された場合）
    if (ghConfig && ghConfig.eventType === '減少' && ghConfig.monthsSinceDecrease > 0) {
      Logger.log('Decrease event detected: monthsSinceDecrease=' + ghConfig.monthsSinceDecrease);

      // M1-M3: 元の開所日基準で通常パターン(1-4)を判定
      if (ghConfig.monthsSinceDecrease <= 3) {
        Logger.log('Using normal pattern for M1-M3 after decrease');
        // 元の新規開所日を使用して通常パターンを判定
        if (ghConfig.originalOpeningDate) {
          var originalDate = new Date(ghConfig.originalOpeningDate);
          return determinePattern(originalDate, targetMonth, null); // 再帰呼び出し（ghConfigなし）
        }
      }

      // M4以降: パターン5（ロール3：直近3か月平均）
      Logger.log('Using pattern 5 (Rolling-3) for M4+ after decrease');
      return 5;
    }

    // 通常判定（減少がない場合、またはM1-M3の再帰呼び出し）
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
    // 年度経験の判定（開所後、丸1年度（4月～翌3月）を完了しているか）
    // 開所した年度の翌年度末（翌々年の3月31日）を計算
    var openingFiscalYearStart = openingDate.getMonth() >= 3 ? openingDate.getFullYear() : openingDate.getFullYear() - 1;
    var firstCompleteFiscalYearEnd = new Date(openingFiscalYearStart + 2, 2, 31); // 翌年度末

    // パターン4: 丸1年度を経験済み（翌年度末を越えた）
    if (targetMonthEnd > firstCompleteFiscalYearEnd) {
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
 * @param {Object} patternContext - パターン情報
 * @returns {Object} 平均人数
 */
function computeAverage(patternContext) {
  try {
    var pattern = patternContext.pattern;
    Logger.log('Computing average for pattern: ' + pattern);

    var result = {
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

    // パターン1: 開所から半年以内 - 定員 × 0.9
    if (pattern === 1) {
      var capacity = patternContext.capacity || 0;
      var adjustedCapacity = capacity * 0.9;
      // 合計平均（世話人・加算の計算根拠）は 定員 × 0.9
      result.total = Math.round(adjustedCapacity * 100) / 100;

      // 仕様: 区分3に定員を設定（生活支援員の計算根拠。例：定員5名なら5として計算）
      // ※ 合計平均（total）は 定員×0.9 だが、区分3は定員そのままを使う
      result.byKubun['3'] = capacity;

      Logger.log('Pattern 1: capacity=' + capacity + ', average=' + result.total + ', kubun3=' + capacity);
      return result;
    }

    // パターン2,3,4: テンプレートデータから計算
    var templateData = patternContext.templateData;
    if (!templateData || !templateData.months) {
      throw new Error('Template data is required for pattern ' + pattern);
    }

    var periodMonths = patternContext.periodMonths || [];

    // パターン4: 前年度の確定値（S16セルから合計平均、S10-S15セルから区分別平均を取得）
    if (pattern === 4) {
      var confirmedAverage = templateData.confirmedAverage;
      var confirmedAverageByKubun = templateData.confirmedAverageByKubun;

      // 確定値が未設定の場合は警告
      if (!confirmedAverage || confirmedAverage === 0) {
        Logger.log('WARNING: Pattern 4 confirmed average not set in S16. Falling back to calculation.');

        // フォールバック：年度累計から計算
        var yearTotal = 0;
        var yearDays = 0;
        for (var i = 0; i < templateData.months.length; i++) {
          yearDays += templateData.months[i].days;
          for (var kubun in templateData.months[i].byKubun) {
            yearTotal += templateData.months[i].byKubun[kubun];
          }
        }

        // 区分別に計算
        for (var kubun in result.byKubun) {
          var kubunTotal = 0;
          for (var i = 0; i < templateData.months.length; i++) {
            kubunTotal += templateData.months[i].byKubun[kubun] || 0;
          }
          result.byKubun[kubun] = yearDays > 0 ? Math.round((kubunTotal / yearDays) * 100) / 100 : 0;
        }

        result.total = yearDays > 0 ? Math.round((yearTotal / yearDays) * 100) / 100 : 0;
      } else {
        // S16セルの合計平均を使用
        result.total = Math.round(confirmedAverage * 100) / 100;

        // S10-S15セルから区分別平均を使用
        if (confirmedAverageByKubun) {
          for (var kubun in result.byKubun) {
            result.byKubun[kubun] = confirmedAverageByKubun[kubun] || 0;
          }
          Logger.log('Pattern 4: using confirmed average by kubun from S10-S15');
        } else {
          // フォールバック：年度累計から区分別を計算
          var yearDays = 0;
          for (var i = 0; i < templateData.months.length; i++) {
            yearDays += templateData.months[i].days;
          }

          if (yearDays > 0) {
            for (var kubun in result.byKubun) {
              var kubunTotal = 0;
              for (var i = 0; i < templateData.months.length; i++) {
                kubunTotal += templateData.months[i].byKubun[kubun] || 0;
              }
              result.byKubun[kubun] = Math.round((kubunTotal / yearDays) * 100) / 100;
            }
          }
        }

        Logger.log('Pattern 4: using confirmed average from S16=' + confirmedAverage);
      }

      return result;
    }

    // パターン2,3,5: 直近N か月の実績平均
    if (pattern === 2 || pattern === 3 || pattern === 5) {
      var totalDays = 0;
      var kubunTotals = {
        '1以下': 0,
        '2': 0,
        '3': 0,
        '4': 0,
        '5': 0,
        '6': 0
      };

      // 対象期間の月データを集計
      for (var i = 0; i < periodMonths.length; i++) {
        var periodMonth = periodMonths[i];

        // templateDataから該当月を探す
        for (var j = 0; j < templateData.months.length; j++) {
          var monthData = templateData.months[j];
          if (monthData.year === periodMonth.year && monthData.month === periodMonth.month) {
            totalDays += monthData.days;

            for (var kubun in kubunTotals) {
              kubunTotals[kubun] += monthData.byKubun[kubun] || 0;
            }
            break;
          }
        }
      }

      // 平均を計算
      if (totalDays > 0) {
        for (var kubun in result.byKubun) {
          result.byKubun[kubun] = Math.round((kubunTotals[kubun] / totalDays) * 100) / 100;
        }

        var grandTotal = 0;
        for (var kubun in kubunTotals) {
          grandTotal += kubunTotals[kubun];
        }
        result.total = Math.round((grandTotal / totalDays) * 100) / 100;
      }

      var patternName = pattern === 5 ? '(Rolling-3)' : '';
      Logger.log('Pattern ' + pattern + patternName + ': totalDays=' + totalDays + ', average=' + result.total);
      return result;
    }

    throw new Error('Unsupported pattern: ' + pattern);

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
    var total = avgTotals.total || 0;
    var byKubun = avgTotals.byKubun;

    // 安全な数値変換（NaN対策）
    function safeNumber(value) {
      var num = Number(value);
      return (typeof num === 'number' && !isNaN(num) && isFinite(num)) ? num : 0;
    }

    // 世話人（サービス費Ⅲ）: 合計平均利用人数 ÷ 6 × 40
    // 常勤人数を小数第1位で切り上げてから計算
    var sewaninFTE = roundToOneDecimal(safeNumber(total) / 6);
    var sewanin = Math.round(sewaninFTE * 40 * 10) / 10;

    // 生活支援員: (区分3÷9 + 区分4÷6 + 区分5÷4 + 区分6÷2.5) × 40
    // 常勤人数を小数第1位で切り上げてから計算
    var seikatsuFTE = roundToOneDecimal(
      (safeNumber(byKubun['3']) / 9) +
      (safeNumber(byKubun['4']) / 6) +
      (safeNumber(byKubun['5']) / 4) +
      (safeNumber(byKubun['6']) / 2.5)
    );
    var seikatsu = Math.round(seikatsuFTE * 40 * 10) / 10;

    // 人員配置体制加算Ⅰ: 合計平均利用人数 ÷ 12 × 40
    // 常勤人数を小数第1位で切り上げてから計算
    var kasanFTE = roundToOneDecimal(safeNumber(total) / 12);
    var kasanTotal = Math.round(kasanFTE * 40 * 10) / 10;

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

/**
 * roundToOneDecimal - 小数第1位で切り上げ
 * @param {number} value - 元の値
 * @returns {number} 小数第1位で切り上げた値
 */
function roundToOneDecimal(value) {
  return Math.ceil(value * 10) / 10;
}

/**
 * computeMonthlyStaffHours - 平均利用人数から月の配置時間を直接計算
 * @param {Object} avgTotals - 平均人数
 * @param {number} weekdaysInMonth - 対象月の平日日数
 * @returns {Object} 月の人員配置時間
 */
function computeMonthlyStaffHours(avgTotals, weekdaysInMonth) {
  try {
    var total = avgTotals.total || 0;
    var byKubun = avgTotals.byKubun;

    // 安全な数値変換（NaN対策）
    function safeNumber(value) {
      var num = Number(value);
      return (typeof num === 'number' && !isNaN(num) && isFinite(num)) ? num : 0;
    }

    // 平均利用人数を小数第1位に切り上げ（表示と同じ値を使用）
    var totalRounded = Math.ceil(safeNumber(total) * 10) / 10;
    var kubun3Rounded = Math.ceil(safeNumber(byKubun['3']) * 10) / 10;
    var kubun4Rounded = Math.ceil(safeNumber(byKubun['4']) * 10) / 10;
    var kubun5Rounded = Math.ceil(safeNumber(byKubun['5']) * 10) / 10;
    var kubun6Rounded = Math.ceil(safeNumber(byKubun['6']) * 10) / 10;

    // 世話人: 合計平均利用人数（切り上げ後） ÷ 6 × 平日日数 × 8
    // 常勤人数を小数第1位で切り上げてから計算
    var sewaninFTE = roundToOneDecimal(totalRounded / 6);
    var sewanin = Math.round(sewaninFTE * weekdaysInMonth * 8 * 10) / 10;

    // 生活支援員: (区分3÷9 + 区分4÷6 + 区分5÷4 + 区分6÷2.5) × 平日日数 × 8
    // 常勤人数を小数第1位で切り上げてから計算
    var seikatsuFTE = roundToOneDecimal(
      (kubun3Rounded / 9) +
      (kubun4Rounded / 6) +
      (kubun5Rounded / 4) +
      (kubun6Rounded / 2.5)
    );
    var seikatsu = Math.round(seikatsuFTE * weekdaysInMonth * 8 * 10) / 10;

    // 人員配置体制加算Ⅰ: 合計平均利用人数（切り上げ後） ÷ 12 × 平日日数 × 8
    // 常勤人数を小数第1位で切り上げてから計算
    var kasanFTE = roundToOneDecimal(totalRounded / 12);
    var kasanTotal = Math.round(kasanFTE * weekdaysInMonth * 8 * 10) / 10;

    return {
      sewanin: sewanin,
      seikatsu: seikatsu,
      kasanTotal: kasanTotal
    };

  } catch (error) {
    Logger.log('Error in computeMonthlyStaffHours: ' + error.message);
    throw new Error('Failed to compute monthly staff hours: ' + error.message);
  }
}

/**
 * aggregateStaffHours - 複数ユニットの人員配置時間を合算
 * @param {Array<Object>} unitResults - ユニット別計算結果の配列
 * @returns {Object} 合算された人員配置時間
 */
function aggregateStaffHours(unitResults) {
  try {
    var totalSewanin = 0;
    var totalSeikatsu = 0;
    var totalKasan = 0;

    for (var i = 0; i < unitResults.length; i++) {
      var staffHours = unitResults[i].staffHours;
      totalSewanin += staffHours.sewanin || 0;
      totalSeikatsu += staffHours.seikatsu || 0;
      totalKasan += staffHours.kasanTotal || 0;
    }

    // 小数第1位に丸める
    totalSewanin = Math.round(totalSewanin * 10) / 10;
    totalSeikatsu = Math.round(totalSeikatsu * 10) / 10;
    totalKasan = Math.round(totalKasan * 10) / 10;

    return {
      sewanin: totalSewanin,
      seikatsu: totalSeikatsu,
      kasanTotal: totalKasan,
      kasanAllocation: {
        sewanin: 0,
        seikatsu: totalKasan,
        status: totalKasan === 0 ? 'OK' : '要調整'
      }
    };

  } catch (error) {
    Logger.log('Error in aggregateStaffHours: ' + error.message);
    throw new Error('Failed to aggregate staff hours: ' + error.message);
  }
}
