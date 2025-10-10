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
    // TODO: 実装
    // 利用者マスタのスプレッドシートID
    var RESIDENT_MASTER_ID = '1YGCw66XPxNs8DVH-nimFrkVE6nHLDgh9EupsNvd4q48';
    var SHEET_NAME = '利用者管理';

    Logger.log('Fetching residents for ghId: ' + ghId + ', referenceDate: ' + referenceDate);

    // スプレッドシートを開く
    var ss = SpreadsheetApp.openById(RESIDENT_MASTER_ID);
    var sheet = ss.getSheetByName(SHEET_NAME);

    if (!sheet) {
      throw new Error('Sheet not found: ' + SHEET_NAME);
    }

    // TODO: データ取得ロジックを実装
    return [];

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

    // スプレッドシートを開く
    var ss = SpreadsheetApp.openById(spreadsheetId);
    var sheet = ss.getSheetByName(fiscalYear);

    if (!sheet) {
      throw new Error('Sheet not found: ' + fiscalYear);
    }

    // TODO: データ取得ロジックを実装
    return {};

  } catch (error) {
    Logger.log('Error in fetchTemplateData: ' + error.message);
    throw new Error('Failed to fetch template data: ' + error.message);
  }
}
