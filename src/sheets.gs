/**
 * sheets.gs
 * スプレッドシートアクセス層
 */

/**
 * getFacilityMeta - GH管理表からGHメタ情報を取得
 * @returns {Array<Object>} 施設情報の配列（GHコード単位でグルーピング）
 */
function getFacilityMeta() {
  try {
    // PropertiesServiceから設定を取得
    var properties = PropertiesService.getScriptProperties();
    var managementSpreadsheetId = properties.getProperty('GH_MANAGEMENT_SPREADSHEET_ID');

    if (!managementSpreadsheetId) {
      Logger.log('GH_MANAGEMENT_SPREADSHEET_ID not found in script properties');
      return [];
    }

    Logger.log('Fetching GH metadata from spreadsheet: ' + managementSpreadsheetId);

    // スプレッドシートを開く
    var ss = SpreadsheetApp.openById(managementSpreadsheetId);
    var sheet = ss.getSheets()[0]; // 最初のシートを使用

    // データを取得（A2:E から最終行まで）
    var lastRow = sheet.getLastRow();
    if (lastRow < 2) {
      Logger.log('No data found in GH management sheet');
      return [];
    }

    var dataRange = sheet.getRange('A2:E' + lastRow);
    var values = dataRange.getValues();

    // GHコードでグルーピング
    var ghMap = {};

    for (var i = 0; i < values.length; i++) {
      var row = values[i];
      var ghName = row[0];        // A列: GH名
      var ghCode = row[1];        // B列: GHコード
      var openingDate = row[2];   // C列: 開所日
      var capacity = row[3];      // D列: 定員
      var roomNumbers = row[4];   // E列: 部屋番号一覧

      // 空行をスキップ
      if (!ghName || !ghCode) {
        continue;
      }

      // 開所日をDate型に変換
      var openingDateStr = '';
      if (openingDate instanceof Date) {
        openingDateStr = Utilities.formatDate(openingDate, Session.getScriptTimeZone(), 'yyyy-MM-dd');
      } else if (openingDate) {
        openingDateStr = String(openingDate);
      }

      // 定員を数値に変換
      var capacityNum = parseInt(capacity) || 0;

      // 部屋番号一覧を配列に変換
      var roomNumbersArray = [];
      if (roomNumbers) {
        var roomNumbersStr = String(roomNumbers).trim();
        if (roomNumbersStr) {
          roomNumbersArray = roomNumbersStr.split('/').map(function(r) { return r.trim(); });
        }
      }

      // GH名に「（追加）」が含まれているかチェック
      var isAdditional = ghName.indexOf('（追加）') !== -1 || ghName.indexOf('(追加)') !== -1;

      // ユニット情報を作成
      var unit = {
        name: ghName,
        openingDate: openingDateStr,
        capacity: capacityNum,
        isAdditional: isAdditional,
        roomNumbers: roomNumbersArray
      };

      // GHコードでグルーピング
      if (!ghMap[ghCode]) {
        ghMap[ghCode] = {
          ghCode: ghCode,
          displayName: '', // 後で本館の名前で上書き
          units: []
        };
      }

      ghMap[ghCode].units.push(unit);

      // 本館（非追加ユニット）の名前をdisplayNameとして使用
      if (!isAdditional && !ghMap[ghCode].displayName) {
        ghMap[ghCode].displayName = ghName;
      }
    }

    // 配列に変換
    var facilities = [];
    for (var ghCode in ghMap) {
      if (ghMap.hasOwnProperty(ghCode)) {
        var facility = ghMap[ghCode];

        // displayNameが設定されていない場合（本館がない場合）は最初のユニット名を使用
        if (!facility.displayName && facility.units.length > 0) {
          facility.displayName = facility.units[0].name;
        }

        facilities.push(facility);
      }
    }

    Logger.log('Fetched ' + facilities.length + ' facilities from GH management sheet');
    return facilities;

  } catch (error) {
    Logger.log('Error in getFacilityMeta: ' + error.message);
    throw new Error('Failed to fetch facility metadata: ' + error.message);
  }
}

/**
 * getTemplateSpreadsheetId - GHコードに対応するテンプレートスプレッドシートIDを取得
 * @param {string} ghCode - GHコード（例：gh_nishinari）
 * @returns {string} スプレッドシートID
 */
function getTemplateSpreadsheetId(ghCode) {
  try {
    var properties = PropertiesService.getScriptProperties();

    // GHコードを大文字に変換してプロパティキーを生成
    // 例: gh_nishinari → TEMPLATE_SPREADSHEET_GH_NISHINARI
    var propertyKey = 'TEMPLATE_SPREADSHEET_' + ghCode.toUpperCase().replace(/-/g, '_');
    var spreadsheetId = properties.getProperty(propertyKey);

    if (!spreadsheetId) {
      Logger.log('Template spreadsheet ID not found for: ' + ghCode + ' (property: ' + propertyKey + ')');
      return null;
    }

    return spreadsheetId;

  } catch (error) {
    Logger.log('Error in getTemplateSpreadsheetId: ' + error.message);
    throw new Error('Failed to get template spreadsheet ID: ' + error.message);
  }
}

/**
 * getBaseGhCode - GHコードから基本コードを取得（追加ユニット判定用）
 * @param {string} ghCode - GHコード（例：gh_nishinari_ex）
 * @returns {string} 基本コード（例：gh_nishinari）
 *
 * 命名規則：
 * - 本館: gh_nishinari
 * - 追加: gh_nishinari_ex (または gh_nishinari_additional)
 */
function getBaseGhCode(ghCode) {
  if (!ghCode) return '';

  // _ex または _additional を削除
  return ghCode.replace(/_ex$/, '').replace(/_additional$/, '');
}

/**
 * areRelatedGhs - 2つのGHコードが同じGHグループか判断
 * @param {string} ghCode1 - GHコード1
 * @param {string} ghCode2 - GHコード2
 * @returns {boolean} 同じGHグループならtrue
 *
 * 使用例：
 * areRelatedGhs("gh_nishinari", "gh_nishinari_ex") → true
 * areRelatedGhs("gh_nishinari", "gh_higashiosaka") → false
 */
function areRelatedGhs(ghCode1, ghCode2) {
  if (!ghCode1 || !ghCode2) return false;

  return getBaseGhCode(ghCode1) === getBaseGhCode(ghCode2);
}

/**
 * getAllRelatedGhs - 関連する全GHコードを取得
 * @param {string} ghCode - GHコード
 * @returns {Array<string>} 関連GHコードの配列
 *
 * 使用例：
 * getAllRelatedGhs("gh_nishinari") → ["gh_nishinari", "gh_nishinari_ex"]
 */
function getAllRelatedGhs(ghCode) {
  try {
    var facilities = getFacilityMeta();
    var baseCode = getBaseGhCode(ghCode);
    var related = [];

    for (var i = 0; i < facilities.length; i++) {
      if (getBaseGhCode(facilities[i].ghCode) === baseCode) {
        related.push(facilities[i].ghCode);
      }
    }

    Logger.log('Found ' + related.length + ' related GHs for base code: ' + baseCode);
    return related;

  } catch (error) {
    Logger.log('Error in getAllRelatedGhs: ' + error.message);
    throw new Error('Failed to get related GHs: ' + error.message);
  }
}

/**
 * isAdditionalUnit - GHコードが追加ユニットかどうか判定
 * @param {string} ghCode - GHコード
 * @returns {boolean} 追加ユニットならtrue
 */
function isAdditionalUnit(ghCode) {
  if (!ghCode) return false;

  return ghCode.endsWith('_ex') || ghCode.endsWith('_additional');
}

/**
 * normalizeGhName - GH名を正規化（「(追加)」「（追加）」を除去、空白除去）
 * @param {string} ghName - GH名
 * @returns {string} 正規化されたGH名
 */
function normalizeGhName(ghName) {
  if (!ghName) return '';

  return String(ghName)
    .replace(/\(追加\)/g, '')
    .replace(/（追加）/g, '')
    .replace(/\s+/g, '')
    .trim();
}

/**
 * getAllRelatedUnits - 指定されたGHコードに属するユニット情報のみを取得
 * @param {string} ghCode - GHコード
 * @param {Array} allFacilities - 全施設情報（getFacilityMeta()の戻り値）
 * @returns {Array<Object>} ユニット情報の配列 [{ghCode, unitName, roomNumbers, normalizedName}, ...]
 */
function getAllRelatedUnits(ghCode, allFacilities) {
  var relatedUnits = [];

  Logger.log('getAllRelatedUnits: ghCode=' + ghCode);

  // 指定されたGHコードに完全一致する施設のみを検索
  for (var i = 0; i < allFacilities.length; i++) {
    var facility = allFacilities[i];

    Logger.log('  Checking facility: ' + facility.ghCode + ', match=' + (facility.ghCode === ghCode));

    // 完全一致のみ（関連するGHではなく、指定されたGHコードのみ）
    if (facility.ghCode === ghCode) {
      for (var j = 0; j < facility.units.length; j++) {
        var unit = facility.units[j];
        var unitInfo = {
          ghCode: facility.ghCode,
          unitName: unit.name,
          roomNumbers: unit.roomNumbers || [],
          normalizedName: normalizeGhName(unit.name)
        };
        relatedUnits.push(unitInfo);
        Logger.log('    Added unit: ' + unit.name + ', rooms=' + JSON.stringify(unit.roomNumbers));
      }
    }
  }

  Logger.log('Found ' + relatedUnits.length + ' units for ghCode: ' + ghCode);
  return relatedUnits;
}

/**
 * findUnitByRoomNumber - 部屋番号から該当ユニットを検索
 * @param {string} roomNumber - 部屋番号
 * @param {Array<Object>} unitMappings - ユニットマッピング情報
 * @returns {Object|null} マッチしたユニット情報 {ghCode, unitName} または null
 */
function findUnitByRoomNumber(roomNumber, unitMappings) {
  if (!roomNumber) return null;

  var roomNumberStr = String(roomNumber).trim();
  Logger.log('findUnitByRoomNumber: searching for room ' + roomNumberStr);

  for (var i = 0; i < unitMappings.length; i++) {
    var mapping = unitMappings[i];
    Logger.log('  Checking unit: ' + mapping.unitName + ', rooms: ' + JSON.stringify(mapping.roomNumbers));

    if (mapping.roomNumbers && mapping.roomNumbers.length > 0) {
      for (var j = 0; j < mapping.roomNumbers.length; j++) {
        var mappingRoom = String(mapping.roomNumbers[j]).trim();
        Logger.log('    Comparing "' + roomNumberStr + '" === "' + mappingRoom + '"');
        if (roomNumberStr === mappingRoom) {
          Logger.log('    MATCH! Returning unit: ' + mapping.unitName);
          return {
            ghCode: mapping.ghCode,
            unitName: mapping.unitName
          };
        }
      }
    }
  }

  Logger.log('  No match found for room ' + roomNumberStr);
  return null;
}

/**
 * fetchResidents - 利用者マスタから対象GHの在籍者を取得（全ユニット対応）
 * @param {string} ghCode - GHコード
 * @param {Date} referenceDate - 参照日（前月末日）
 * @returns {Array<Object>} 利用者情報の配列（unitName を含む）
 */
function fetchResidents(ghCode, referenceDate) {
  try {
    // スプレッドシートIDをPropertiesから取得
    var properties = PropertiesService.getScriptProperties();
    var residentMasterId = properties.getProperty('RESIDENT_MASTER_SPREADSHEET_ID');
    if (!residentMasterId) {
      throw new Error('RESIDENT_MASTER_SPREADSHEET_ID not configured. Please run setupConfig() first.');
    }

    var SHEET_NAME = '利用者管理';
    var DATA_START_ROW = 7; // 行6がヘッダー、データは行7から

    Logger.log('Fetching residents for ghCode: ' + ghCode + ', referenceDate: ' + referenceDate);

    // 前月の開始日を計算（referenceDate = 前月末日）
    var prevMonthStart = new Date(referenceDate.getFullYear(), referenceDate.getMonth(), 1);

    // GH管理表から全施設情報を取得
    var allFacilities = getFacilityMeta();

    // 指定されたGHコードに属するユニット情報のみを取得
    var relatedUnits = getAllRelatedUnits(ghCode, allFacilities);

    if (relatedUnits.length === 0) {
      throw new Error('No units found for ghCode: ' + ghCode);
    }

    Logger.log('Found ' + relatedUnits.length + ' units for ' + ghCode);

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

    // 利用者マスタの各行を処理
    for (var i = 0; i < values.length; i++) {
      var row = values[i];

      // 列インデックス（0-based、C列からの相対位置）
      var ghName = row[0];          // C列: GH名
      var roomNumber = row[1];      // D列: 部屋番号
      var residentName = row[2];    // E列: 居住者名
      var kubun = row[12];          // O列: 区分（C列から12列目）
      var contractStart = row[15];  // R列: 契約開始（C列から15列目）
      var usageStart = row[22];     // Y列: 利用開始日（C列から22列目）
      var exitDate = row[23];       // Z列: 退所日（C列から23列目）

      // 空行をスキップ
      if (!ghName && !residentName) {
        continue;
      }

      // 退去者除外：利用者名に「申請前退去」「退去」などの文言が含まれる場合は除外
      if (residentName && String(residentName).indexOf('申請前退去') !== -1) {
        continue;
      }
      if (residentName && String(residentName).indexOf('退去') !== -1) {
        continue;
      }

      // 退居済み判定：退所日が前月開始日より前の場合は除外
      var isExitedBeforePrevMonth = false;

      if (exitDate) {
        var exitDateObj = parseDate(exitDate);

        if (exitDateObj && exitDateObj < prevMonthStart) {
          isExitedBeforePrevMonth = true;
        }
      }

      if (isExitedBeforePrevMonth) {
        continue;
      }

      // ステップ1: GH名を正規化して、このGHグループの利用者かどうかを判定
      var normalizedGhName = normalizeGhName(ghName);
      var ghNameMatches = false;

      for (var j = 0; j < relatedUnits.length; j++) {
        var unitNameNormalized = relatedUnits[j].normalizedName;
        if (normalizedGhName === unitNameNormalized) {
          ghNameMatches = true;
          break;
        }
      }

      // GH名が一致しない場合はスキップ（異なるGHの利用者は除外）
      if (!ghNameMatches) {
        Logger.log('GH name mismatch for resident: ' + residentName + ' (GH: ' + ghName + ', normalized: ' + normalizedGhName + ') - skipping');
        continue;
      }

      // ステップ2: 部屋番号でユニット（本館 or 追加）を判定
      var matchedUnit = findUnitByRoomNumber(roomNumber, relatedUnits);

      // マッチするユニットが見つからない場合はスキップ
      if (!matchedUnit) {
        Logger.log('No matching unit for resident: ' + residentName + ' (room: ' + roomNumber + ', GH: ' + ghName + ') - skipping');
        continue;
      }

      Logger.log('Matched resident: ' + residentName + ' (room: ' + roomNumber + ') to unit: ' + matchedUnit.unitName);

      // 区分が空の場合は「1以下」として扱う
      var kubunValue = kubun ? String(kubun) : '1以下';

      // 利用者情報を追加
      residents.push({
        unitName: matchedUnit.unitName,
        room: String(roomNumber),
        name: residentName,
        kubun: kubunValue,
        contractStart: contractStart,
        usageStart: usageStart,
        exitDate: exitDate
      });
    }

    Logger.log('Found ' + residents.length + ' residents for ' + ghCode);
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

    // 合計行データを取得（C16:N16）← 数式の計算結果を取得
    var totalDataRange = sheet.getRange('C16:N16');
    var totalData = totalDataRange.getValues()[0];
    Logger.log('Total data from row 16: ' + JSON.stringify(totalData));

    // 年度確定平均利用人数を取得（S列: 区分別＋合計の平均）
    // S10-S15: 区分別の平均、S16: 合計平均
    var confirmedAverageByKubunRange = sheet.getRange('S10:S15');
    var confirmedAverageByKubunData = confirmedAverageByKubunRange.getValues();

    var confirmedAverageCell = sheet.getRange('S16');
    var confirmedAverage = confirmedAverageCell.getValue();

    // 区分別平均をオブジェクトに変換
    var confirmedAverageByKubun = {
      '1以下': confirmedAverageByKubunData[0][0] || 0,
      '2': confirmedAverageByKubunData[1][0] || 0,
      '3': confirmedAverageByKubunData[2][0] || 0,
      '4': confirmedAverageByKubunData[3][0] || 0,
      '5': confirmedAverageByKubunData[4][0] || 0,
      '6': confirmedAverageByKubunData[5][0] || 0
    };

    Logger.log('Confirmed average from S16: ' + confirmedAverage);
    Logger.log('Confirmed average by kubun (S10-S15): ' + JSON.stringify(confirmedAverageByKubun));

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
        byKubun: {},
        total: totalData[i] || 0  // 16行目の合計値（数式の計算結果）を追加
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
      confirmedAverage: confirmedAverage || null,
      confirmedAverageByKubun: confirmedAverageByKubun || null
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
 * parseDate - 様々な形式の日付文字列をDate型に変換
 * @param {*} dateValue - 日付値（Date型、文字列、数値）
 * @returns {Date|null} パースされた日付、または null
 */
function parseDate(dateValue) {
  if (!dateValue) {
    return null;
  }

  // 既にDate型の場合はそのまま返す
  if (dateValue instanceof Date) {
    return dateValue;
  }

  // 文字列に変換
  var dateStr = String(dateValue).trim();
  if (!dateStr) {
    return null;
  }

  // 様々な形式をサポート
  // 例: "2025.10.06", "2025/10/06", "2025-10-06"
  var normalized = dateStr.replace(/\./g, '-').replace(/\//g, '-');

  var parsedDate = new Date(normalized);

  // 無効な日付の場合はnullを返す
  if (isNaN(parsedDate.getTime())) {
    Logger.log('Failed to parse date: ' + dateStr);
    return null;
  }

  return parsedDate;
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

    // 行16: 保存しない（数式 =SUM(C10:C15) を保護するため）
    Logger.log('Skipping row 16 to preserve formula');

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
