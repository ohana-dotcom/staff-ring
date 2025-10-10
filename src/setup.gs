/**
 * setup.gs
 * 初期設定用ヘルパー関数
 */

/**
 * setupFacilityMeta - GHメタ情報をPropertiesServiceに設定
 * 
 * 実行方法：
 * 1. GASエディタでこの関数を選択
 * 2. 実行ボタンをクリック
 * 3. 初回は権限承認が必要
 */
function setupFacilityMeta() {
  var facilityMeta = {
    "gh_west": {
      "name": "ONE GROUP HOME 西成",
      "openingDate": "2024-04-01",
      "capacity": 4,
      "templateSpreadsheetId": "", // TODO: 実際のスプレッドシートIDを設定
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

  try {
    var properties = PropertiesService.getScriptProperties();
    properties.setProperty('FACILITY_META', JSON.stringify(facilityMeta));
    
    Logger.log('FACILITY_META has been set successfully');
    Logger.log('Facility count: ' + Object.keys(facilityMeta).length);
    
    // 設定内容を確認
    var stored = properties.getProperty('FACILITY_META');
    Logger.log('Stored data: ' + stored);
    
    return 'Setup completed successfully';
    
  } catch (error) {
    Logger.log('Error in setupFacilityMeta: ' + error.message);
    throw new Error('Failed to setup facility metadata: ' + error.message);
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
      Logger.log('FACILITY_META not found. Please run setupFacilityMeta() first.');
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
