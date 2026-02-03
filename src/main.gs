/**
 * main.gs
 * エントリーポイント：HTMLサービスとAPIルーティング
 */

/**
 * doGet - HTTPリクエストを処理
 * @param {Object} e - リクエストパラメータ
 * @returns {HtmlOutput|TextOutput} HTMLまたはJSON応答
 */
function doGet(e) {
  try {
    // APIルーティング
    const route = e.parameter.route;

    if (!route) {
      // ルートが指定されていない場合はWebアプリUIを返す
      return HtmlService.createHtmlOutputFromFile('webapp/webapp_index')
        .setTitle('人員配置計算システム - ONE GROUP HOME')
        .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
    }

    // API呼び出し
    if (route === 'api/ghMeta') {
      return apiGetGhMeta(e.parameter);
    }

    if (route === 'api/residents') {
      return apiGetResidents(e.parameter);
    }

    if (route === 'api/saveResults') {
      return apiSaveResults(e.parameter);
    }

    if (route === 'api/saveCalculationResults') {
      return apiSaveCalculationResults(e.parameter);
    }

    if (route === 'api/historicalResults') {
      return apiGetHistoricalResults(e.parameter);
    }

    // 未知のルート
    return createJsonResponse({ error: 'Unknown route' }, 404);

  } catch (error) {
    Logger.log('Error in doGet: ' + error.message);
    return createJsonResponse({
      error: 'Internal server error',
      message: error.message
    }, 500);
  }
}

/**
 * doPost - HTTPポストリクエストを処理
 * @param {Object} e - リクエストパラメータ
 * @returns {TextOutput} JSON応答
 */
function doPost(e) {
  try {
    const route = e.parameter.route;

    if (route === 'api/calc') {
      // POSTボディからJSONを取得
      var requestBody = JSON.parse(e.postData.contents);
      return apiCalc(requestBody);
    }

    // 未知のルート
    return createJsonResponse({ error: 'Unknown route' }, 404);

  } catch (error) {
    Logger.log('Error in doPost: ' + error.message);
    Logger.log(error.stack);
    return createJsonResponse({
      error: 'Internal server error',
      message: error.message
    }, 500);
  }
}

/**
 * apiGetGhMeta - GHメタ情報を取得
 * @param {Object} params - リクエストパラメータ (year, month)
 * @returns {TextOutput} JSON応答
 */
function apiGetGhMeta(params) {
  try {
    // パラメータから年月を取得、なければ現在の日付を使用
    var targetYear, targetMonth;

    if (params && params.year && params.month) {
      targetYear = parseInt(params.year);
      targetMonth = parseInt(params.month);
    } else {
      // デフォルトは現在の日付
      var now = new Date();
      targetYear = now.getFullYear();
      targetMonth = now.getMonth() + 1; // 0-based なので +1
    }

    var facilities = getFacilityMeta(targetYear, targetMonth);
    var shiftScheduleUrl = PropertiesService.getScriptProperties().getProperty('SHIFT_SCHEDULE_SPREADSHEET_URL');
    
    return createJsonResponse({ 
      facilities: facilities,
      shiftScheduleUrl: shiftScheduleUrl 
    });
  } catch (error) {
    Logger.log('Error in apiGetGhMeta: ' + error.message);
    return createJsonResponse({
      error: 'Failed to fetch facility metadata',
      message: error.message
    }, 500);
  }
}

/**
 * apiGetResidents - 利用者マスタから対象GHの在籍者を取得
 * @param {Object} params - リクエストパラメータ (ghCode, year, month)
 * @returns {TextOutput} JSON応答
 */
function apiGetResidents(params) {
  try {
    Logger.log('=== apiGetResidents called ===');
    Logger.log('params: ' + JSON.stringify(params));
    
    var ghCode = params.ghCode;
    var yearNum = parseInt(params.year);
    var monthNum = parseInt(params.month);

    Logger.log('ghCode: ' + ghCode + ', year: ' + yearNum + ', month: ' + monthNum);

    // パラメータ検証
    if (!ghCode || !yearNum || !monthNum || monthNum < 1 || monthNum > 12) {
      Logger.log('Invalid parameters - returning 400');
      return createJsonResponse({
        error: 'Invalid parameters: ghCode, year, month required'
      }, 400);
    }

    // 前月末を計算
    var prevMonthEnd = new Date(yearNum, monthNum - 1, 0);
    var prevMonthDays = prevMonthEnd.getDate();

    // 利用者情報を取得
    var residents = fetchResidents(ghCode, prevMonthEnd);

    // レスポンスデータを整形
    var residentRows = [];
    var prevMonthStart = new Date(yearNum, monthNum - 2, 1);

    for (var i = 0; i < residents.length; i++) {
      var r = residents[i];

      // 入所日・退所日をパース
      var parsedStartDate = r.usageStart ? parseDate(r.usageStart) : null;
      var exitDateObj = r.exitDate ? parseDate(r.exitDate) : null;

      // 区分を正規化: 「区分２」→「2」、「1以下」はそのまま
      var normalizedKubun = r.kubun || '1以下';
      if (normalizedKubun.indexOf('区分') !== -1) {
        // 「区分２」→「２」を抽出
        var numberPart = normalizedKubun.replace('区分', '').trim();
        // 全角数字を半角に変換
        normalizedKubun = numberPart.replace(/[０-９]/g, function(s) {
          return String.fromCharCode(s.charCodeAt(0) - 0xFEE0);
        });
      }

      // 認定有効期間をパース
      var certPeriod = null;
      if (r.certificationPeriod) {
        certPeriod = parseCertificationPeriod(r.certificationPeriod);
      }

      // 日数分割を計算
      var daysSplit = calculateDaysSplit(
        certPeriod,
        prevMonthStart,
        prevMonthEnd,
        parsedStartDate,
        exitDateObj
      );

      // 認定期間前の日数がある場合は2行に分割
      if (daysSplit.daysBeforeCert > 0) {
        // 1行目: 認定期間前（区分空欄、入力が必要）
        residentRows.push({
          unitName: r.unitName || '',
          room: r.room || '',
          name: r.name || '',
          kubun: '',  // 区分は空欄
          change: '',
          days: String(daysSplit.daysBeforeCert),
          needsManualInput: true,  // 手動入力が必要
          isSplitRow: true,
          splitType: 'beforeCert',
          certificationPeriod: r.certificationPeriod || ''
        });

        // 2行目: 認定期間内（X列の区分を使用）
        if (daysSplit.daysWithinCert > 0) {
          residentRows.push({
            unitName: r.unitName || '',
            room: r.room || '',
            name: r.name || '',
            kubun: normalizedKubun,
            change: '',
            days: String(daysSplit.daysWithinCert),
            needsManualInput: false,
            isSplitRow: true,
            splitType: 'withinCert',
            certificationPeriod: r.certificationPeriod || ''
          });
        }
      } else {
        // 分割なし: 通常の1行表示
        residentRows.push({
          unitName: r.unitName || '',
          room: r.room || '',
          name: r.name || '',
          kubun: normalizedKubun,
          change: '',
          days: String(daysSplit.daysWithinCert),
          needsManualInput: false,
          isSplitRow: false,
          certificationPeriod: r.certificationPeriod || ''
        });
      }
    }

    Logger.log('apiGetResidents completed for ' + ghCode + ' - found ' + residentRows.length + ' residents (including split rows)');

    return createJsonResponse({
      ghCode: ghCode,
      targetMonth: yearNum + '-' + String(monthNum).padStart(2, '0'),
      prevMonthDays: prevMonthDays,
      residents: residentRows
    });

  } catch (error) {
    Logger.log('Error in apiGetResidents: ' + error.message);
    Logger.log(error.stack);
    return createJsonResponse({
      error: 'Failed to fetch residents',
      message: error.message
    }, 500);
  }
}

/**
 * apiCalc - 平均人数・人員配置を計算（ユニット別対応 + 保存処理統合）
 * @param {Object} params - リクエストパラメータ
 *   - ghCode: GHコード
 *   - year: 対象年
 *   - month: 対象月
 *   - inputRows: 利用者データ（保存用）
 * @returns {TextOutput} JSON応答
 */
function apiCalc(params) {
  try {
    var ghCode = params.ghCode;
    var yearNum = parseInt(params.year);
    var monthNum = parseInt(params.month);
    var inputRows = params.inputRows || [];

    // パラメータ検証
    if (!ghCode || !yearNum || !monthNum || monthNum < 1 || monthNum > 12) {
      return createJsonResponse({
        error: 'Invalid parameters: ghCode, year, month required'
      }, 400);
    }

    Logger.log('apiCalc: ghCode=' + ghCode + ', year=' + yearNum + ', month=' + monthNum + ', inputRows=' + inputRows.length);

    // GH管理表から施設情報を取得（対象月の年月を使用）
    var allFacilities = getFacilityMeta(yearNum, monthNum);
    var targetFacility = null;

    for (var i = 0; i < allFacilities.length; i++) {
      if (allFacilities[i].ghCode === ghCode) {
        targetFacility = allFacilities[i];
        break;
      }
    }

    if (!targetFacility) {
      return createJsonResponse({
        error: 'Facility not found: ' + ghCode
      }, 404);
    }

    Logger.log('Found facility: ' + targetFacility.displayName + ' with ' + targetFacility.units.length + ' units');

    // 対象月と前月を計算
    var targetMonth = new Date(yearNum, monthNum - 1, 1); // 対象月の1日
    var prevMonthDate = new Date(yearNum, monthNum - 2, 1); // 前月の1日
    var prevMonthEnd = new Date(yearNum, monthNum - 1, 0); // 前月末
    var prevMonthDays = prevMonthEnd.getDate();

    // 全利用者を取得（ユニット情報付き）
    var allResidents = [];
    try {
      allResidents = fetchResidents(ghCode, prevMonthEnd);
    } catch (fetchError) {
      Logger.log('fetchResidents failed for ' + ghCode + ': ' + fetchError.message + ' - continuing with empty residents');
    }
    Logger.log('Fetched ' + allResidents.length + ' residents');

    // テンプレートスプレッドシートIDを取得
    var templateSpreadsheetId = getTemplateSpreadsheetId(ghCode);
    if (!templateSpreadsheetId) {
      return createJsonResponse({
        error: 'Template spreadsheet not configured for: ' + ghCode
      }, 404);
    }

    // ユニット別に計算
    var unitResults = [];

    for (var i = 0; i < targetFacility.units.length; i++) {
      var unit = targetFacility.units[i];
      Logger.log('Processing unit: ' + unit.name);

      // ユニットの利用者をフィルタ
      var unitResidents = [];
      for (var j = 0; j < allResidents.length; j++) {
        if (allResidents[j].unitName === unit.name) {
          unitResidents.push(allResidents[j]);
        }
      }

      Logger.log('  Unit ' + unit.name + ' has ' + unitResidents.length + ' residents');

      // GH設定を取得（減少判定のため）
      var ghConfig = getGHConfig(ghCode, yearNum, monthNum);
      Logger.log('  GH config: eventType=' + ghConfig.eventType + ', monthsSinceDecrease=' + ghConfig.monthsSinceDecrease);

      // パターン判定（ユニットごと、GH設定を渡す）
      var openingDate = parseDate(ghConfig.openingDate);
      if (!openingDate) {
        Logger.log('  WARNING: Invalid opening date for unit ' + unit.name);
        continue;
      }

      var pattern = determinePattern(openingDate, targetMonth, ghConfig);
      Logger.log('  Pattern: ' + pattern);

      // 期間月リストを生成（パターン2,3,5用）
      // 対象月の前月までのN ヶ月を取得
      var periodMonths = [];
      if (pattern === 2 || pattern === 3 || pattern === 5) {
        var lookbackMonths = pattern === 2 ? 6 : (pattern === 3 ? 12 : 3); // パターン5は3か月
        for (var k = lookbackMonths - 1; k >= 0; k--) {
          // monthNum - 2 で前月を基準にする
          var d = new Date(yearNum, monthNum - 2 - k, 1);
          periodMonths.push({ year: d.getFullYear(), month: d.getMonth() + 1 });
        }
      }

      // テンプレートデータを取得（パターン2,3,4,5用）
      var templateData = null;
      if (pattern >= 2) {
        if (pattern === 2 || pattern === 3 || pattern === 5) {
          // パターン2,3,5: 年度を跨ぐ可能性があるため、複数年度シートから取得
          templateData = fetchMultiYearTemplateData(templateSpreadsheetId, periodMonths);
        } else {
          // パターン4: 前年度の単一年度シートから取得
          var fiscalYear = monthNum >= 4 ? (yearNum - 1) + '年度' : (yearNum - 2) + '年度';
          templateData = fetchTemplateData(templateSpreadsheetId, fiscalYear);
        }
      }

      // パターンコンテキストを作成
      var patternContext = {
        pattern: pattern,
        capacity: unit.capacity,
        templateData: templateData,
        periodMonths: periodMonths
      };

      // 平均利用人数を計算
      var average = computeAverage(patternContext);

      // 人員配置時間を計算
      var staffHours = computeStaffHours(average);

      // パターンラベルを生成
      var patternLabels = {
        1: '① 開所から半年以内（定員×0.9）',
        2: '② 直近6か月実績',
        3: '③ 直近12か月実績',
        4: '④ 前年度確定値',
        5: '⑤ 減少後3か月平均'
      };

      // ユニット計算結果を追加
      var unitResult = {
        unitName: unit.name,
        openingDate: unit.openingDate,
        capacity: unit.capacity,
        isAdditional: unit.isAdditional,  // 後方互換性のため残す
        additionalNumber: unit.additionalNumber || 0,  // 0=本館, 1-9=追加1〜追加9
        pattern: pattern,
        patternLabel: patternLabels[pattern],
        average: average,
        staffHours: staffHours,
        // 減少日情報を追加
        decreaseEventDate: unit.decreaseEventDate || null,
        hasFutureDecrease: unit.hasFutureDecrease || false,
        futureDecreaseDate: unit.futureDecreaseDate || null
      };

      // パターン2,3,5の場合は過去データ詳細を追加
      if ((pattern === 2 || pattern === 3 || pattern === 5) && templateData && templateData.months) {
        unitResult.periodDetails = {
          months: periodMonths,
          data: templateData.months
        };
      }

      // パターン4の場合は前年度データ詳細を追加
      if (pattern === 4 && templateData) {
        unitResult.fiscalYearData = {
          fiscalYear: templateData.fiscalYear,
          confirmedAverage: templateData.confirmedAverage,
          confirmedAverageByKubun: templateData.confirmedAverageByKubun,
          months: templateData.months
        };
      }

      unitResults.push(unitResult);

      Logger.log('  Completed unit: ' + unit.name + ', average=' + average.total + ', sewanin=' + staffHours.sewanin);
    }

    // 全ユニットを合算
    var totalStaffHours = aggregateStaffHours(unitResults);
    Logger.log('Total staff hours - sewanin: ' + totalStaffHours.sewanin + ', seikatsu: ' + totalStaffHours.seikatsu);

    // 対象月の平日日数を計算
    var weekdaysInMonth = getWeekdaysInMonth(yearNum, monthNum);
    var totalMonthlyHours = weekdaysInMonth * 8;
    Logger.log('Weekdays in target month: ' + weekdaysInMonth + ', total monthly hours: ' + totalMonthlyHours);

    // 全ユニットの平均利用人数を合算
    var totalAverage = {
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

    for (var i = 0; i < unitResults.length; i++) {
      var avg = unitResults[i].average;
      for (var kubun in totalAverage.byKubun) {
        totalAverage.byKubun[kubun] += avg.byKubun[kubun] || 0;
      }
      totalAverage.total += avg.total || 0;
    }

    // 月の配置時間を計算（平均利用人数から直接計算）
    var monthlyStaffHours = computeMonthlyStaffHours(totalAverage, weekdaysInMonth);
    monthlyStaffHours.weekdaysInMonth = weekdaysInMonth;
    monthlyStaffHours.totalMonthlyHours = totalMonthlyHours;
    Logger.log('Monthly staff hours - sewanin: ' + monthlyStaffHours.sewanin + ', seikatsu: ' + monthlyStaffHours.seikatsu);

    // totalStaffHoursにmonthlyStaffHoursを追加
    totalStaffHours.monthlyStaffHours = monthlyStaffHours;

    // 各ユニットにもmonthlyStaffHoursを追加（各ユニットの平均利用人数から計算）
    for (var i = 0; i < unitResults.length; i++) {
      var ur = unitResults[i];
      var unitMonthly = computeMonthlyStaffHours(ur.average, weekdaysInMonth);
      ur.monthlyStaffHours = {
        weekdaysInMonth: weekdaysInMonth,
        totalMonthlyHours: totalMonthlyHours,
        sewanin: unitMonthly.sewanin,
        seikatsu: unitMonthly.seikatsu,
        kasanTotal: unitMonthly.kasanTotal
      };
    }

    // レスポンス用のinputRowsを生成（フロントエンド表示用）
    var responseInputRows = [];
    if (inputRows && inputRows.length > 0) {
      responseInputRows = inputRows;
    } else {
      // inputRowsが渡されていない場合は、allResidentsから生成
      for (var i = 0; i < allResidents.length; i++) {
        var r = allResidents[i];
        responseInputRows.push({
          unitName: r.unitName || '',
          room: r.room,
          residentName: r.name,
          kubun: r.kubun || '1以下',
          days: prevMonthDays,
          changeDate: '',
          errors: []
        });
      }
    }

    // レスポンスを作成
    var monthStr = String(monthNum).padStart(2, '0');

    var result = {
      facility: {
        ghCode: ghCode,
        displayName: targetFacility.displayName
      },
      targetMonth: yearNum + '-' + monthStr,
      prevMonth: {
        year: prevMonthDate.getFullYear(),
        month: prevMonthDate.getMonth() + 1,
        days: prevMonthDays
      },
      unitResults: unitResults,
      totalStaffHours: totalStaffHours,
      inputRows: responseInputRows
    };

    Logger.log('apiCalc completed for ' + ghCode + ' ' + yearNum + '-' + monthStr);
    return createJsonResponse(result);

  } catch (error) {
    Logger.log('Error in apiCalc: ' + error.message);
    Logger.log(error.stack);
    return createJsonResponse({
      error: 'Failed to calculate',
      message: error.message
    }, 500);
  }
}

/**
 * apiSaveResults - 計算結果をスプレッドシートに保存
 * @param {Object} params - リクエストパラメータ
 * @returns {TextOutput} JSON応答
 */
function apiSaveResults(params) {
  try {
    var ghId = params.ghId;
    var targetYear = parseInt(params.targetYear);
    var targetMonth = parseInt(params.targetMonth);
    var resultsJson = params.results;

    // パラメータ検証
    if (!ghId || !targetYear || !targetMonth) {
      return createJsonResponse({
        error: 'Invalid parameters: ghId, targetYear, targetMonth required'
      }, 400);
    }

    // results が JSON文字列の場合はパース
    var results = typeof resultsJson === 'string' ? JSON.parse(resultsJson) : resultsJson;

    // 保存処理を実行
    var saveParams = {
      ghId: ghId,
      targetYear: targetYear,
      targetMonth: targetMonth,
      results: results
    };

    var result = saveResults(saveParams);

    Logger.log('apiSaveResults completed for ' + ghId + ' ' + targetYear + '-' + targetMonth);
    return createJsonResponse(result);

  } catch (error) {
    Logger.log('Error in apiSaveResults: ' + error.message);
    Logger.log(error.stack);
    return createJsonResponse({
      error: 'Failed to save results',
      message: error.message
    }, 500);
  }
}

/**
 * apiSaveCalculationResults - 計算結果（平均人数と配置時間）をスプレッドシートに保存
 * @param {Object} params - リクエストパラメータ
 * @returns {TextOutput} JSON応答
 */
function apiSaveCalculationResults(params) {
  try {
    var ghId = params.ghId;
    var targetYear = parseInt(params.targetYear);
    var targetMonth = parseInt(params.targetMonth);
    var resultsJson = params.results;

    // パラメータ検証
    if (!ghId || !targetYear || !targetMonth) {
      return createJsonResponse({
        error: 'Invalid parameters: ghId, targetYear, targetMonth required'
      }, 400);
    }

    // results が JSON文字列の場合はパース
    var results = typeof resultsJson === 'string' ? JSON.parse(resultsJson) : resultsJson;

    // 保存処理を実行
    var saveParams = {
      ghId: ghId,
      targetYear: targetYear,
      targetMonth: targetMonth,
      results: results
    };

    var result = saveCalculationResults(saveParams);

    Logger.log('apiSaveCalculationResults completed for ' + ghId + ' ' + targetYear + '-' + targetMonth);
    return createJsonResponse(result);

  } catch (error) {
    Logger.log('Error in apiSaveCalculationResults: ' + error.message);
    Logger.log(error.stack);
    return createJsonResponse({
      error: 'Failed to save calculation results',
      message: error.message
    }, 500);
  }
}

/**
 * apiGetHistoricalResults - 過去の計算結果を取得
 * @param {Object} params - リクエストパラメータ (ghCode, year, month)
 * @returns {TextOutput} JSON応答
 */
function apiGetHistoricalResults(params) {
  try {
    var ghCode = params.ghCode;
    var year = parseInt(params.year);
    var month = parseInt(params.month);

    // パラメータ検証
    if (!ghCode || !year || !month || month < 1 || month > 12) {
      return createJsonResponse({
        error: 'Invalid parameters: ghCode, year, month required'
      }, 400);
    }

    Logger.log('apiGetHistoricalResults: ghCode=' + ghCode + ', year=' + year + ', month=' + month);

    // 過去データを取得
    var result = getHistoricalResults(ghCode, year, month);

    if (!result) {
      // データが存在しない場合
      return createJsonResponse({
        ghCode: ghCode,
        targetMonth: year + '-' + String(month).padStart(2, '0'),
        dataExists: false
      });
    }

    // データが存在する場合
    result.dataExists = true;
    Logger.log('apiGetHistoricalResults completed for ' + ghCode + ' ' + year + '-' + month);
    return createJsonResponse(result);

  } catch (error) {
    Logger.log('Error in apiGetHistoricalResults: ' + error.message);
    Logger.log(error.stack);
    return createJsonResponse({
      error: 'Failed to get historical results',
      message: error.message
    }, 500);
  }
}

/**
 * createJsonResponse - JSON応答を作成
 * @param {Object} data - レスポンスデータ
 * @param {number} statusCode - HTTPステータスコード (デフォルト: 200)
 * @returns {TextOutput} JSON応答
 *
 * 注意: GASのTextOutputはsetHeaderメソッドをサポートしていません。
 * Web AppのデプロイでCORSを有効にするには、appsscript.jsonで設定する必要があります。
 */
function createJsonResponse(data, statusCode) {
  if (typeof statusCode === 'undefined') {
    statusCode = 200;
  }

  var json = JSON.stringify(data);
  return ContentService.createTextOutput(json)
    .setMimeType(ContentService.MimeType.JSON);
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

  // 日本の元号形式をサポート（令和、平成、昭和）
  // 例: "令和6年7月30日", "令和7年4月7日"
  var eraMatch = dateStr.match(/^(令和|平成|昭和)(\d+)年(\d+)月(\d+)日$/);
  if (eraMatch) {
    var era = eraMatch[1];
    var eraYear = parseInt(eraMatch[2]);
    var month = parseInt(eraMatch[3]);
    var day = parseInt(eraMatch[4]);

    var westernYear;
    if (era === '令和') {
      westernYear = 2018 + eraYear; // 令和1年 = 2019年
    } else if (era === '平成') {
      westernYear = 1988 + eraYear; // 平成1年 = 1989年
    } else if (era === '昭和') {
      westernYear = 1925 + eraYear; // 昭和1年 = 1926年
    }

    if (westernYear) {
      var parsedDate = new Date(westernYear, month - 1, day);
      Logger.log('Parsed Japanese era date: ' + dateStr + ' -> ' + parsedDate);
      return parsedDate;
    }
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
 * parseCertificationPeriod - 認定有効期間文字列をパースして開始日・終了日を取得
 * @param {string} periodStr - 認定有効期間（例：「令和6年10月10日から令和9年7月31日まで」）
 * @returns {Object|null} { startDate: Date, endDate: Date } または null
 */
function parseCertificationPeriod(periodStr) {
  if (!periodStr || typeof periodStr !== 'string') {
    return null;
  }

  var str = String(periodStr).trim();
  if (!str) {
    return null;
  }

  // 「〜から〜まで」形式をパース
  // 例: 「令和6年10月10日から令和9年7月31日まで」
  var match = str.match(/^(.+?)から(.+?)まで$/);
  if (!match) {
    // 「〜～〜」形式もサポート
    match = str.match(/^(.+?)[～〜](.+?)$/);
  }
  if (!match) {
    Logger.log('Failed to parse certification period format: ' + str);
    return null;
  }

  var startDateStr = match[1].trim();
  var endDateStr = match[2].trim();

  var startDate = parseDate(startDateStr);
  var endDate = parseDate(endDateStr);

  if (!startDate || !endDate) {
    Logger.log('Failed to parse certification period dates: start=' + startDateStr + ', end=' + endDateStr);
    return null;
  }

  Logger.log('Parsed certification period: ' + startDateStr + ' -> ' + endDateStr);
  return {
    startDate: startDate,
    endDate: endDate
  };
}

/**
 * calculateDaysSplit - 認定有効期間に基づいて利用日数を分割計算
 * @param {Object} certPeriod - 認定有効期間 { startDate: Date, endDate: Date }
 * @param {Date} monthStart - 対象月の開始日
 * @param {Date} monthEnd - 対象月の終了日
 * @param {Date} usageStartDate - 利用開始日（入所日）
 * @param {Date} exitDate - 退所日（null可）
 * @returns {Object} { daysBeforeCert: number, daysWithinCert: number, totalDays: number }
 */
function calculateDaysSplit(certPeriod, monthStart, monthEnd, usageStartDate, exitDate) {
  // デフォルト：全日数が認定期間内
  var totalDaysInMonth = monthEnd.getDate();
  var result = {
    daysBeforeCert: 0,
    daysWithinCert: totalDaysInMonth,
    totalDays: totalDaysInMonth
  };

  // 利用期間で調整（入所日・退所日のどちらか遅い/早い方）
  var effectiveStart = monthStart;
  var effectiveEnd = monthEnd;

  if (usageStartDate && usageStartDate > monthStart) {
    effectiveStart = usageStartDate;
  }
  if (exitDate && exitDate < monthEnd) {
    effectiveEnd = exitDate;
  }

  // 利用期間が月の範囲外の場合
  if (effectiveStart > effectiveEnd) {
    result.daysBeforeCert = 0;
    result.daysWithinCert = 0;
    result.totalDays = 0;
    return result;
  }

  // 実際の利用日数を計算
  var actualDays = Math.floor((effectiveEnd - effectiveStart) / (1000 * 60 * 60 * 24)) + 1;
  result.totalDays = actualDays;

  // 認定期間がない場合は全日数を期間内として扱う
  if (!certPeriod || !certPeriod.startDate) {
    result.daysWithinCert = actualDays;
    result.daysBeforeCert = 0;
    return result;
  }

  var certStart = certPeriod.startDate;
  var certEnd = certPeriod.endDate;

  // 認定期間が対象月より後に開始する場合
  if (certStart > effectiveEnd) {
    // 全日数が認定期間前
    result.daysBeforeCert = actualDays;
    result.daysWithinCert = 0;
    return result;
  }

  // 認定期間が対象月より前に終了している場合
  if (certEnd && certEnd < effectiveStart) {
    // 認定期間終了後なので、全日数が期間外（認定後だが期限切れ）
    // この場合は「入力してください」とする
    result.daysBeforeCert = actualDays;
    result.daysWithinCert = 0;
    return result;
  }

  // 認定期間開始日が月の途中の場合
  if (certStart > effectiveStart && certStart <= effectiveEnd) {
    // 認定期間開始日より前の日数
    result.daysBeforeCert = Math.floor((certStart - effectiveStart) / (1000 * 60 * 60 * 24));
    // 認定期間開始日以降の日数
    var certStartInMonth = certStart;
    var certEndInMonth = effectiveEnd;
    if (certEnd && certEnd < effectiveEnd) {
      certEndInMonth = certEnd;
    }
    result.daysWithinCert = Math.floor((certEndInMonth - certStartInMonth) / (1000 * 60 * 60 * 24)) + 1;
  } else if (certStart <= effectiveStart) {
    // 認定期間開始日が月の開始日以前
    result.daysBeforeCert = 0;
    var certEndInMonth = effectiveEnd;
    if (certEnd && certEnd < effectiveEnd) {
      certEndInMonth = certEnd;
    }
    result.daysWithinCert = Math.floor((certEndInMonth - effectiveStart) / (1000 * 60 * 60 * 24)) + 1;
  }

  Logger.log('Days split: beforeCert=' + result.daysBeforeCert + ', withinCert=' + result.daysWithinCert + ', total=' + result.totalDays);
  return result;
}

/**
 * include - HTMLテンプレートファイルをインクルード
 * @param {string} filename - ファイル名
 * @returns {string} ファイルの内容
 */
function include(filename) {
  return HtmlService.createHtmlOutputFromFile(filename).getContent();
}
