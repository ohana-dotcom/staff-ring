/**
 * sheets.gs
 * スプレッドシートアクセス層
 */

/**
 * getFacilityMeta - GHメタ情報を取得
 * @returns {Array<Object>} 施設情報の配列
 */
function getFacilityMeta() {
  try {
    // PropertiesServiceから設定を取得
    var properties = PropertiesService.getScriptProperties();
    var facilityMetaJson = properties.getProperty('FACILITY_META');

    if (!facilityMetaJson) {
      Logger.log('FACILITY_META not found in script properties');
      return [];
    }

    var facilityMeta = JSON.parse(facilityMetaJson);
    var facilities = [];

    // オブジェクトを配列に変換
    for (var ghId in facilityMeta) {
      if (facilityMeta.hasOwnProperty(ghId)) {
        var facility = facilityMeta[ghId];
        facility.id = ghId;
        facilities.push(facility);
      }
    }

    return facilities;

  } catch (error) {
    Logger.log('Error in getFacilityMeta: ' + error.message);
    throw new Error('Failed to fetch facility metadata: ' + error.message);
  }
}

/**
 * fetchResidents - 利用者マスタから対象GHの在籍者を取得
 * @param {string} ghId - GH ID
 * @param {Date} referenceDate - 参照日（前月末日）
 * @returns {Array<Object>} 利用者情報の配列
 */
function fetchResidents(ghId, referenceDate) {
  try {
    // スプレッドシートIDをPropertiesから取得
    var properties = PropertiesService.getScriptProperties();
    var residentMasterId = properties.getProperty('RESIDENT_MASTER_SPREADSHEET_ID');
    if (!residentMasterId) {
      throw new Error('RESIDENT_MASTER_SPREADSHEET_ID not configured. Please run setupConfig() first.');
    }

    var SHEET_NAME = '利用者管理';
    var DATA_START_ROW = 7; // 行6がヘッダー、データは行7から

    Logger.log('Fetching residents for ghId: ' + ghId + ', referenceDate: ' + referenceDate);

    // GHメタ情報を取得してGH名を確認
    var facilityMetaJson = properties.getProperty('FACILITY_META');
    if (!facilityMetaJson) {
      throw new Error('FACILITY_META not found. Please run setupConfig() first.');
    }
    var facilityMeta = JSON.parse(facilityMetaJson);
    var facilityInfo = facilityMeta[ghId];
    if (!facilityInfo) {
      throw new Error('Facility not found: ' + ghId);
    }

    // スプレッドシートを開く
    var ss = SpreadsheetApp.openById(residentMasterId);
    var sheet = ss.getSheetByName(SHEET_NAME);
    if (!sheet) {
      throw new Error('Sheet not found: ' + SHEET_NAME);
    }

    // 全データを取得（C列からAD列まで）
    var lastRow = sheet.getLastRow();
    if (lastRow < DATA_START_ROW) {
      Logger.log('No data found in sheet');
      return [];
    }

    var dataRange = sheet.getRange(DATA_START_ROW, 3, lastRow - DATA_START_ROW + 1, 29); // C列(3)からAD列(31)
    var values = dataRange.getValues();

    var residents = [];
    var targetGhName = facilityInfo.name;

    for (var i = 0; i < values.length; i++) {
      var row = values[i];

      // 列インデックス（0-based）
      var ghName = row[0];          // C列: GH名
      var roomNumber = row[1];      // D列: 部屋番号
      var residentName = row[2];    // E列: 居住者名
      var kubun = row[12];          // O列: 区分
      var contractStart = row[15];  // R列: 契約開始
      var contractEnd = row[16];    // S列: 契約解除
      var exitDate = row[23];       // Z列: 退所日

      // 空行をスキップ
      if (!ghName && !residentName) {
        continue;
      }

      // GH名でフィルタ
      if (ghName !== targetGhName) {
        continue;
      }

      // 退去者除外：利用者名に「申請前退去」「退去」などの文言が含まれる場合は除外
      if (residentName && String(residentName).indexOf('申請前退去') !== -1) {
        Logger.log('Skipping exited resident: ' + residentName);
        continue;
      }
      if (residentName && String(residentName).indexOf('退去') !== -1) {
        Logger.log('Skipping exited resident: ' + residentName);
        continue;
      }

      // 退居済み判定：契約解除または退所日が参照日以前の場合は除外
      var isExited = false;
      if (contractEnd && contractEnd instanceof Date && contractEnd <= referenceDate) {
        isExited = true;
      }
      if (exitDate && exitDate instanceof Date && exitDate <= referenceDate) {
        isExited = true;
      }

      if (isExited) {
        continue;
      }

      // 区分が空の場合は「1以下」として扱う
      var kubunValue = kubun ? String(kubun) : '1以下';

      // 利用者情報を追加
      residents.push({
        ghName: ghName,
        room: String(roomNumber),
        name: residentName,
        kubun: kubunValue,
        contractStart: contractStart,
        contractEnd: contractEnd,
        exitDate: exitDate
      });
    }

    Logger.log('Found ' + residents.length + ' residents for ' + targetGhName);
    return residents;

  } catch (error) {
    Logger.log('Error in fetchResidents: ' + error.message);
    throw new Error('Failed to fetch residents: ' + error.message);
  }
}

/**
 * fetchTemplateData - 年度シートから月次延べ人数を取得
 * @param {string} spreadsheetId - スプレッドシートID
 * @param {string} fiscalYear - 年度（例：'2025年度'）
 * @returns {Object} テンプレートデータ
 */
function fetchTemplateData(spreadsheetId, fiscalYear) {
  try {
    Logger.log('Fetching template data for spreadsheetId: ' + spreadsheetId + ', fiscalYear: ' + fiscalYear);

    if (!spreadsheetId) {
      throw new Error('spreadsheetId is required');
    }

    // スプレッドシートを開く
    var ss = SpreadsheetApp.openById(spreadsheetId);
    var sheet = ss.getSheetByName(fiscalYear);

    if (!sheet) {
      throw new Error('Sheet not found: ' + fiscalYear);
    }

    // 月日数を取得（C8:N8）
    var monthDaysRange = sheet.getRange('C8:N8');
    var monthDays = monthDaysRange.getValues()[0];

    // 区分別月次データを取得（C10:N15）
    // 行10: 区分1以下, 行11: 区分2, 行12: 区分3, 行13: 区分4, 行14: 区分5, 行15: 区分6
    var kubunDataRange = sheet.getRange('C10:N15');
    var kubunData = kubunDataRange.getValues();

    // 年度確定平均利用人数を取得（S16: 合計行の平均）
    var confirmedAverageCell = sheet.getRange('S16');
    var confirmedAverage = confirmedAverageCell.getValue();
    Logger.log('Confirmed average from S16: ' + confirmedAverage);

    // 月ラベルを生成（4月-3月）
    var fiscalYearNum = parseInt(fiscalYear.replace('年度', ''));
    var months = [];
    for (var i = 0; i < 12; i++) {
      var month = (i + 4) % 12; // 4月から開始
      if (month === 0) month = 12;
      var year = i < 9 ? fiscalYearNum : fiscalYearNum + 1;
      months.push({
        year: year,
        month: month,
        days: monthDays[i] || 0
      });
    }

    // 区分別データを整形
    var kubunLabels = ['1以下', '2', '3', '4', '5', '6'];
    var monthlyData = [];

    for (var i = 0; i < 12; i++) {
      var monthData = {
        year: months[i].year,
        month: months[i].month,
        days: months[i].days,
        byKubun: {}
      };

      for (var k = 0; k < 6; k++) {
        var kubun = kubunLabels[k];
        monthData.byKubun[kubun] = kubunData[k][i] || 0;
      }

      monthlyData.push(monthData);
    }

    Logger.log('Fetched template data for ' + monthlyData.length + ' months');

    return {
      fiscalYear: fiscalYear,
      months: monthlyData,
      confirmedAverage: confirmedAverage || null
    };

  } catch (error) {
    Logger.log('Error in fetchTemplateData: ' + error.message);
    throw new Error('Failed to fetch template data: ' + error.message);
  }
}

/**
 * fetchMultiYearTemplateData - 複数年度シートから月次データを取得（年度跨ぎ対応）
 * @param {string} spreadsheetId - スプレッドシートID
 * @param {Array<Object>} periodMonths - 対象月リスト [{year, month}, ...]
 * @returns {Object} 統合されたテンプレートデータ
 */
function fetchMultiYearTemplateData(spreadsheetId, periodMonths) {
  try {
    Logger.log('Fetching multi-year template data for ' + periodMonths.length + ' months');

    if (!spreadsheetId || !periodMonths || periodMonths.length === 0) {
      throw new Error('spreadsheetId and periodMonths are required');
    }

    // 必要な年度シートを判定
    var fiscalYearsNeeded = {};
    for (var i = 0; i < periodMonths.length; i++) {
      var pm = periodMonths[i];
      // 4月〜3月が年度区切りなので、1〜3月は前年度
      var fiscalYear = pm.month >= 4 ? pm.year : pm.year - 1;
      fiscalYearsNeeded[fiscalYear] = true;
    }

    Logger.log('Fiscal years needed: ' + Object.keys(fiscalYearsNeeded).join(', '));

    // 各年度シートからデータを取得
    var allMonthData = [];
    for (var fiscalYear in fiscalYearsNeeded) {
      var fiscalYearStr = fiscalYear + '年度';
      var yearData = fetchTemplateData(spreadsheetId, fiscalYearStr);

      // 必要な月だけをフィルタ
      for (var i = 0; i < yearData.months.length; i++) {
        var monthData = yearData.months[i];
        // periodMonthsに含まれているか確認
        for (var j = 0; j < periodMonths.length; j++) {
          if (monthData.year === periodMonths[j].year && monthData.month === periodMonths[j].month) {
            allMonthData.push(monthData);
            break;
          }
        }
      }
    }

    Logger.log('Fetched ' + allMonthData.length + ' months across fiscal years');

    return {
      months: allMonthData,
      confirmedAverage: null // 複数年度の場合は確定値なし
    };

  } catch (error) {
    Logger.log('Error in fetchMultiYearTemplateData: ' + error.message);
    throw new Error('Failed to fetch multi-year template data: ' + error.message);
  }
}

/**
 * saveResults - 計算結果をスプレッドシートに保存
 * @param {Object} params - 保存パラメータ
 * @returns {Object} 保存結果
 */
function saveResults(params) {
  try {
    var ghId = params.ghId;
    var targetYear = params.targetYear;
    var targetMonth = params.targetMonth;
    var results = params.results;

    Logger.log('Saving results for ghId: ' + ghId + ', targetMonth: ' + targetYear + '-' + targetMonth);

    // テンプレートスプレッドシートIDを取得
    var spreadsheetId = getTemplateSpreadsheetId(ghId);
    if (!spreadsheetId) {
      throw new Error('Template spreadsheet not found for: ' + ghId);
    }

    // 年度シート名を決定（4月〜3月が年度）
    var fiscalYear = targetMonth >= 4 ? targetYear : targetYear - 1;
    var sheetName = fiscalYear + '年度';

    Logger.log('Opening spreadsheet: ' + spreadsheetId + ', sheet: ' + sheetName);

    // スプレッドシートを開く
    var ss = SpreadsheetApp.openById(spreadsheetId);
    var sheet = ss.getSheetByName(sheetName);

    if (!sheet) {
      throw new Error('Sheet not found: ' + sheetName);
    }

    // 対象月の列を計算（4月=C列, 5月=D列, ..., 3月=N列）
    var monthIndex = targetMonth >= 4 ? targetMonth - 4 : targetMonth + 8;
    var targetCol = 3 + monthIndex; // C列=3から始まる

    Logger.log('Target column index: ' + targetCol + ' (month index: ' + monthIndex + ')');

    // 区分別延べ人数を保存（C10:N15）
    var kubunOrder = ['1以下', '2', '3', '4', '5', '6'];
    var startRow = 10;

    for (var i = 0; i < kubunOrder.length; i++) {
      var kubun = kubunOrder[i];
      var totalDays = results.average.byKubun[kubun] || 0;
      var cellRow = startRow + i;

      sheet.getRange(cellRow, targetCol).setValue(totalDays);
      Logger.log('Saved kubun ' + kubun + ' totalDays: ' + totalDays + ' to cell (' + cellRow + ', ' + targetCol + ')');
    }

    // 合計平均利用人数（行16の該当月列）
    sheet.getRange(16, targetCol).setValue(results.average.total);
    Logger.log('Saved total average: ' + results.average.total);

    // 世話人時間（行19の該当月列）
    sheet.getRange(19, targetCol).setValue(results.staffHours.sewanin);
    Logger.log('Saved sewanin hours: ' + results.staffHours.sewanin);

    // 生活支援員時間（行20の該当月列）
    sheet.getRange(20, targetCol).setValue(results.staffHours.seikatsu);
    Logger.log('Saved seikatsu hours: ' + results.staffHours.seikatsu);

    // 加算時間（行21の該当月列）
    sheet.getRange(21, targetCol).setValue(results.staffHours.kasanTotal);
    Logger.log('Saved kasan hours: ' + results.staffHours.kasanTotal);

    // 加算配分（世話人・生活支援員）を保存（行22, 23の該当月列）
    if (results.allocation) {
      sheet.getRange(22, targetCol).setValue(results.allocation.sewanin);
      sheet.getRange(23, targetCol).setValue(results.allocation.seikatsu);
      Logger.log('Saved allocation - sewanin: ' + results.allocation.sewanin + ', seikatsu: ' + results.allocation.seikatsu);
    }

    return {
      success: true,
      spreadsheetId: spreadsheetId,
      sheetName: sheetName,
      savedAt: new Date().toISOString()
    };

  } catch (error) {
    Logger.log('Error in saveResults: ' + error.message);
    Logger.log(error.stack);
    throw new Error('Failed to save results: ' + error.message);
  }
}
