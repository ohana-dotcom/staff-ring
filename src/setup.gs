/**
 * setup.gs
 * 初期設定用ヘルパー関数
 */

/**
 * setupConfig - 全てのスクリプトプロパティを設定
 *
 * 実行方法：
 * 1. GASエディタでこの関数を選択
 * 2. 実行ボタンをクリック
 * 3. 初回は権限承認が必要
 *
 * 設定内容：
 * - RESIDENT_MASTER_SPREADSHEET_ID: 利用者マスタのスプレッドシートID
 * - TEMPLATE_SPREADSHEET_GH_WEST: ONE GROUP HOME 西成のテンプレートスプレッドシートID
 * - FACILITY_META: GH施設情報（テンプレートIDは含まない）
 */
function setupConfig() {
  try {
    var properties = PropertiesService.getScriptProperties();

    // 1. 利用者マスタのスプレッドシートID
    var residentMasterId = '1YGCw66XPxNs8DVH-nimFrkVE6nHLDgh9EupsNvd4q48';
    properties.setProperty('RESIDENT_MASTER_SPREADSHEET_ID', residentMasterId);
    Logger.log('Set RESIDENT_MASTER_SPREADSHEET_ID: ' + residentMasterId);

    // 2. GH別テンプレートスプレッドシートID
    properties.setProperty('TEMPLATE_SPREADSHEET_GH_WEST', '');
    Logger.log('Set TEMPLATE_SPREADSHEET_GH_WEST: (empty - please update)');

    // 他のGHを追加する場合はここに記述
    // properties.setProperty('TEMPLATE_SPREADSHEET_GH_EAST', '');

    // 3. 施設メタ情報（テンプレートIDは含めない）
    var facilityMeta = {
      "gh_west": {
        "name": "ONE GROUP HOME 西成",
        "openingDate": "2024-04-01",
        "capacity": 4,
        "roomNumbers": ["402", "403", "408", "502", "401", "501", "508"],
        "units": [
          {
            "name": "ONE GROUP HOME 西成（追加）",
            "openingDate": "2025-03-01",
            "capacity": 2
          }
        ]
      }
      // 他のGHを追加する場合はここに記述
    };

    properties.setProperty('FACILITY_META', JSON.stringify(facilityMeta));
    Logger.log('Set FACILITY_META for ' + Object.keys(facilityMeta).length + ' facilities');

    Logger.log('=== Setup completed successfully ===');
    Logger.log('');
    Logger.log('Next steps:');
    Logger.log('1. 平均利用人数計算表をGoogleスプレッドシートにアップロード');
    Logger.log('2. updateTemplateSpreadsheetId("gh_west", "実際のID") を実行');

    return 'Setup completed';

  } catch (error) {
    Logger.log('Error in setupConfig: ' + error.message);
    throw new Error('Failed to setup configuration: ' + error.message);
  }
}

/**
 * updateTemplateSpreadsheetId - 特定GHのテンプレートスプレッドシートIDを更新
 * @param {string} ghId - GH ID（例: "gh_west"）
 * @param {string} spreadsheetId - スプレッドシートID
 */
function updateTemplateSpreadsheetId(ghId, spreadsheetId) {
  try {
    var properties = PropertiesService.getScriptProperties();

    // GH IDを大文字に変換してプロパティキーを生成
    var propertyKey = 'TEMPLATE_SPREADSHEET_' + ghId.toUpperCase();

    properties.setProperty(propertyKey, spreadsheetId);

    Logger.log('Updated ' + propertyKey + ': ' + spreadsheetId);
    return 'Update completed';

  } catch (error) {
    Logger.log('Error in updateTemplateSpreadsheetId: ' + error.message);
    throw error;
  }
}

/**
 * getTemplateSpreadsheetId - 特定GHのテンプレートスプレッドシートIDを取得
 * @param {string} ghId - GH ID（例: "gh_west"）
 * @returns {string} スプレッドシートID
 */
function getTemplateSpreadsheetId(ghId) {
  try {
    var properties = PropertiesService.getScriptProperties();
    var propertyKey = 'TEMPLATE_SPREADSHEET_' + ghId.toUpperCase();
    var spreadsheetId = properties.getProperty(propertyKey);

    if (!spreadsheetId) {
      throw new Error('Template spreadsheet ID not found for: ' + ghId + '. Property: ' + propertyKey);
    }

    return spreadsheetId;

  } catch (error) {
    Logger.log('Error in getTemplateSpreadsheetId: ' + error.message);
    throw error;
  }
}

/**
 * setupFacilityMeta - 旧関数（互換性のため残す）
 * @deprecated setupConfig() を使用してください
 */
function setupFacilityMeta() {
  Logger.log('Warning: setupFacilityMeta() is deprecated. Use setupConfig() instead.');
  return setupConfig();
}

/**
 * getAllConfig - 全てのスクリプトプロパティを取得（確認用）
 */
function getAllConfig() {
  try {
    var properties = PropertiesService.getScriptProperties();
    var allProps = properties.getProperties();

    Logger.log('=== All Script Properties ===');
    Logger.log('');

    // RESIDENT_MASTER_SPREADSHEET_ID
    var residentMasterId = allProps['RESIDENT_MASTER_SPREADSHEET_ID'];
    Logger.log('RESIDENT_MASTER_SPREADSHEET_ID:');
    Logger.log(residentMasterId || '(not set)');
    Logger.log('');

    // テンプレートスプレッドシートID
    Logger.log('Template Spreadsheet IDs:');
    for (var key in allProps) {
      if (key.indexOf('TEMPLATE_SPREADSHEET_') === 0) {
        Logger.log('  ' + key + ': ' + allProps[key]);
      }
    }
    Logger.log('');

    // FACILITY_META
    var facilityMetaJson = allProps['FACILITY_META'];
    Logger.log('FACILITY_META:');
    if (facilityMetaJson) {
      var facilityMeta = JSON.parse(facilityMetaJson);
      Logger.log(JSON.stringify(facilityMeta, null, 2));
    } else {
      Logger.log('(not set)');
    }
    Logger.log('');

    Logger.log('=== End ===');
    return allProps;

  } catch (error) {
    Logger.log('Error in getAllConfig: ' + error.message);
    throw error;
  }
}

/**
 * getFacilityMetaConfig - 現在のGHメタ情報を取得（確認用）
 */
function getFacilityMetaConfig() {
  try {
    var properties = PropertiesService.getScriptProperties();
    var facilityMetaJson = properties.getProperty('FACILITY_META');

    if (!facilityMetaJson) {
      Logger.log('FACILITY_META not found. Please run setupConfig() first.');
      return null;
    }

    var facilityMeta = JSON.parse(facilityMetaJson);
    Logger.log('Current FACILITY_META:');
    Logger.log(JSON.stringify(facilityMeta, null, 2));

    return facilityMeta;

  } catch (error) {
    Logger.log('Error in getFacilityMetaConfig: ' + error.message);
    throw error;
  }
}

/**
 * clearFacilityMeta - GHメタ情報をクリア（リセット用）
 */
function clearFacilityMeta() {
  try {
    var properties = PropertiesService.getScriptProperties();
    properties.deleteProperty('FACILITY_META');
    
    Logger.log('FACILITY_META has been cleared');
    return 'Cleared successfully';
    
  } catch (error) {
    Logger.log('Error in clearFacilityMeta: ' + error.message);
    throw error;
  }
}
