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
      // ルートが指定されていない場合はHTML UIを返す
      return HtmlService.createHtmlOutputFromFile('index')
        .setTitle('人員配置計算システム')
        .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
    }

    // API呼び出し
    if (route === 'api/ghMeta') {
      return apiGetGhMeta();
    }

    if (route === 'api/calc') {
      return apiCalc(e.parameter);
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
 * apiCalc - 平均人数・人員配置を計算
 * @param {Object} params - リクエストパラメータ (ghId, year, month)
 * @returns {TextOutput} JSON応答
 */
function apiCalc(params) {
  try {
    var ghId = params.ghId;
    var year = params.year;
    var month = params.month;

    // パラメータ検証
    if (!ghId || !year || !month) {
      return createJsonResponse({
        error: 'Missing required parameters: ghId, year, month'
      }, 400);
    }

    // TODO: 実装
    var monthStr = String(month).length === 1 ? '0' + month : String(month);
    var result = {
      facility: { id: ghId, name: 'テスト施設' },
      targetMonth: year + '-' + monthStr,
      message: 'Not implemented yet'
    };

    return createJsonResponse(result);

  } catch (error) {
    Logger.log('Error in apiCalc: ' + error.message);
    return createJsonResponse({
      error: 'Failed to calculate',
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
