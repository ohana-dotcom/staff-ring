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
      return apiGetGhMeta();
    }

    if (route === 'api/calc') {
      return apiCalc(e.parameter);
    }

    if (route === 'api/residents') {
      return apiGetResidents(e.parameter);
    }

    if (route === 'api/saveResults') {
      return apiSaveResults(e.parameter);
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
 * apiGetGhMeta - GHメタ情報を取得
 * @returns {TextOutput} JSON応答
 */
function apiGetGhMeta() {
  try {
    const facilities = getFacilityMeta();
    return createJsonResponse({ facilities });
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
 * @param {Object} params - リクエストパラメータ (ghId, year, month)
 * @returns {TextOutput} JSON応答
 */
function apiGetResidents(params) {
  try {
    var ghId = params.ghId;
    var yearNum = parseInt(params.year);
    var monthNum = parseInt(params.month);

    // パラメータ検証
    if (!ghId || !yearNum || !monthNum || monthNum < 1 || monthNum > 12) {
      return createJsonResponse({
        error: 'Invalid parameters: ghId, year, month required'
      }, 400);
    }

    // GHメタ情報を取得
    var properties = PropertiesService.getScriptProperties();
    var facilityMetaJson = properties.getProperty('FACILITY_META');
    if (!facilityMetaJson) {
      return createJsonResponse({ error: 'FACILITY_META not configured' }, 404);
    }

    var facilityMeta = JSON.parse(facilityMetaJson);
    var facility = facilityMeta[ghId];
    if (!facility) {
      return createJsonResponse({ error: 'Facility not found: ' + ghId }, 404);
    }

    // 前月末を計算
    var prevMonthEnd = new Date(yearNum, monthNum - 1, 0);
    var prevMonthDays = prevMonthEnd.getDate();

    // 利用者情報を取得
    var residents = fetchResidents(ghId, prevMonthEnd);

    // レスポンスデータを整形
    var residentRows = [];
    var prevMonthStart = new Date(yearNum, monthNum - 2, 1);

    for (var i = 0; i < residents.length; i++) {
      var r = residents[i];

      // 在籍日数を計算（デフォルトは前月の日数）
      var daysInMonth = prevMonthDays;

      // 月途中入居の場合は日数を調整
      if (r.contractStart) {
        var contractStartDate = new Date(r.contractStart);

        if (contractStartDate > prevMonthStart && contractStartDate <= prevMonthEnd) {
          // 前月内での入居：利用日数 = 前月末日 - 入居日 + 1
          daysInMonth = prevMonthEnd.getDate() - contractStartDate.getDate() + 1;
        }
      }

      // 月途中退去の場合は日数を調整
      if (r.exitDate) {
        var exitDateObj = new Date(r.exitDate);

        if (exitDateObj >= prevMonthStart && exitDateObj <= prevMonthEnd) {
          // 前月内での退去：利用日数 = 退去日 - 前月初日 + 1
          var daysUntilExit = Math.ceil((exitDateObj - prevMonthStart) / (1000 * 60 * 60 * 24)) + 1;

          // 入居日と退去日の両方がある場合は、小さい方を採用
          daysInMonth = Math.min(daysInMonth, daysUntilExit);
        }
      }

      // 契約解除日も同様にチェック
      if (r.contractEnd) {
        var contractEndDate = new Date(r.contractEnd);

        if (contractEndDate >= prevMonthStart && contractEndDate <= prevMonthEnd) {
          var daysUntilEnd = Math.ceil((contractEndDate - prevMonthStart) / (1000 * 60 * 60 * 24)) + 1;
          daysInMonth = Math.min(daysInMonth, daysUntilEnd);
        }
      }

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

      residentRows.push({
        room: r.room || '',
        name: r.name || '',
        kubun: normalizedKubun,
        change: '',
        days: String(daysInMonth)
      });
    }

    Logger.log('apiGetResidents completed for ' + ghId + ' - found ' + residentRows.length + ' residents');

    return createJsonResponse({
      ghId: ghId,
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
 * apiCalc - 平均人数・人員配置を計算
 * @param {Object} params - リクエストパラメータ (ghId, year, month)
 * @returns {TextOutput} JSON応答
 */
function apiCalc(params) {
  try {
    var ghId = params.ghId;
    var yearNum = parseInt(params.year);
    var monthNum = parseInt(params.month);

    // パラメータ検証
    if (!ghId || !yearNum || !monthNum || monthNum < 1 || monthNum > 12) {
      return createJsonResponse({
        error: 'Invalid parameters: ghId, year, month required'
      }, 400);
    }

    // GHメタ情報を取得
    var properties = PropertiesService.getScriptProperties();
    var facilityMetaJson = properties.getProperty('FACILITY_META');
    if (!facilityMetaJson) {
      return createJsonResponse({ error: 'FACILITY_META not configured' }, 404);
    }

    var facilityMeta = JSON.parse(facilityMetaJson);
    var facility = facilityMeta[ghId];
    if (!facility) {
      return createJsonResponse({ error: 'Facility not found: ' + ghId }, 404);
    }

    // 対象月と前月を計算
    var targetMonth = new Date(yearNum, monthNum - 1, 1); // 対象月の1日
    var prevMonthDate = new Date(yearNum, monthNum - 2, 1); // 前月の1日
    var prevMonthEnd = new Date(yearNum, monthNum - 1, 0); // 前月末
    var prevMonthDays = prevMonthEnd.getDate();

    // パターン判定
    var openingDate = new Date(facility.openingDate);
    var pattern = determinePattern(openingDate, targetMonth);

    // 期間月リストを生成（パターン2,3用）
    var periodMonths = [];
    if (pattern === 2 || pattern === 3) {
      var lookbackMonths = pattern === 2 ? 6 : 12;
      for (var i = lookbackMonths - 1; i >= 0; i--) {
        var d = new Date(yearNum, monthNum - 1 - i, 1);
        periodMonths.push({ year: d.getFullYear(), month: d.getMonth() + 1 });
      }
    }

    // テンプレートデータを取得（パターン2,3,4用）
    var templateData = null;
    var templateSpreadsheetId = null;
    if (pattern >= 2) {
      templateSpreadsheetId = getTemplateSpreadsheetId(ghId);

      if (pattern === 2 || pattern === 3) {
        // パターン2,3: 年度を跨ぐ可能性があるため、複数年度シートから取得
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
      capacity: facility.capacity,
      templateData: templateData,
      periodMonths: periodMonths
    };

    // 平均利用人数を計算
    var average = computeAverage(patternContext);

    // 人員配置時間を計算
    var staffHours = computeStaffHours(average);

    // 利用者情報を取得（前月末基準）
    var residents = fetchResidents(ghId, prevMonthEnd);

    // 利用者行データを生成（簡易実装）
    var inputRows = [];
    for (var i = 0; i < residents.length; i++) {
      var r = residents[i];
      inputRows.push({
        facilityUnit: facility.name,
        room: r.room,
        residentName: r.name,
        kubun: r.kubun || '1以下',
        days: prevMonthDays,
        changeDate: '',
        errors: []
      });
    }

    // パターンラベルと期間を生成
    var patternLabels = {
      1: '① 開所から半年以内（定員×0.9）',
      2: '② 直近6か月実績',
      3: '③ 直近12か月実績',
      4: '④ 前年度確定値'
    };

    var period = null;
    if (pattern === 2 || pattern === 3) {
      var fromDate = periodMonths[0];
      var toDate = periodMonths[periodMonths.length - 1];
      var fromMonth = new Date(fromDate.year, fromDate.month - 1, 1);
      var toMonth = new Date(toDate.year, toDate.month, 0);
      var totalDays = 0;
      for (var i = 0; i < periodMonths.length; i++) {
        var d = new Date(periodMonths[i].year, periodMonths[i].month, 0);
        totalDays += d.getDate();
      }

      period = {
        from: fromMonth.toISOString().split('T')[0],
        to: toMonth.toISOString().split('T')[0],
        days: totalDays
      };
    }

    // レスポンスを作成
    var monthStr = String(monthNum).length === 1 ? '0' + monthNum : String(monthNum);
    var prevMonthStr = String(prevMonthDate.getMonth() + 1).length === 1 ? '0' + (prevMonthDate.getMonth() + 1) : String(prevMonthDate.getMonth() + 1);

    var result = {
      facility: {
        id: ghId,
        name: facility.name,
        units: facility.units || []
      },
      targetMonth: yearNum + '-' + monthStr,
      prevMonth: {
        year: prevMonthDate.getFullYear(),
        month: prevMonthDate.getMonth() + 1,
        days: prevMonthDays
      },
      inputRows: inputRows,
      average: {
        pattern: pattern,
        patternLabel: patternLabels[pattern],
        period: period,
        byKubun: average.byKubun,
        total: average.total
      },
      staffHours: staffHours
    };

    Logger.log('apiCalc completed for ' + ghId + ' ' + yearNum + '-' + monthStr);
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
 * createJsonResponse - JSON応答を作成
 * @param {Object} data - レスポンスデータ
 * @param {number} statusCode - HTTPステータスコード (デフォルト: 200)
 * @returns {TextOutput} JSON応答
 */
function createJsonResponse(data, statusCode) {
  if (typeof statusCode === 'undefined') {
    statusCode = 200;
  }

  var output = ContentService.createTextOutput(JSON.stringify(data));
  output.setMimeType(ContentService.MimeType.JSON);

  // ステータスコードをレスポンスに含める（GASではHTTPステータスコードを直接設定できない）
  if (statusCode !== 200) {
    Logger.log('Response status: ' + statusCode);
  }

  return output;
}

/**
 * include - HTMLテンプレートファイルをインクルード
 * @param {string} filename - ファイル名
 * @returns {string} ファイルの内容
 */
function include(filename) {
  return HtmlService.createHtmlOutputFromFile(filename).getContent();
}
