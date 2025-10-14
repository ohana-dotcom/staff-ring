/**
 * setup.gs
 * 初期設定用ヘルパー関数（GH管理表ベース）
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
 * - GH_MANAGEMENT_SPREADSHEET_ID: GH管理表のスプレッドシートID
 * - RESIDENT_MASTER_SPREADSHEET_ID: 利用者マスタのスプレッドシートID
 */
function setupConfig() {
  try {
    var properties = PropertiesService.getScriptProperties();

    // 1. GH管理表のスプレッドシートID（要更新）
    var ghManagementId = ''; // ← ここに実際のスプレッドシートIDを入力
    if (ghManagementId) {
      properties.setProperty('GH_MANAGEMENT_SPREADSHEET_ID', ghManagementId);
      Logger.log('Set GH_MANAGEMENT_SPREADSHEET_ID: ' + ghManagementId);
    } else {
      Logger.log('WARNING: GH_MANAGEMENT_SPREADSHEET_ID not set. Please update setupConfig() with actual ID.');
    }

    // 2. 利用者マスタのスプレッドシートID
    var residentMasterId = '1YGCw66XPxNs8DVH-nimFrkVE6nHLDgh9EupsNvd4q48';
    properties.setProperty('RESIDENT_MASTER_SPREADSHEET_ID', residentMasterId);
    Logger.log('Set RESIDENT_MASTER_SPREADSHEET_ID: ' + residentMasterId);

    Logger.log('');
    Logger.log('=== Setup completed successfully ===');
    Logger.log('');
    Logger.log('Next steps:');
    Logger.log('1. GH管理表スプレッドシートを作成（A列：GH名、B列：GHコード、C列：開所日、D列：定員）');
    Logger.log('2. setupConfig() 内の ghManagementId を実際のIDに更新して再実行');
    Logger.log('3. listAllGhsFromManagementSheet() を実行してGH一覧を確認');
    Logger.log('4. addTemplateForGh("GHコード", "テンプレートスプレッドシートID") を実行');

    return 'Setup completed';

  } catch (error) {
    Logger.log('Error in setupConfig: ' + error.message);
    throw new Error('Failed to setup configuration: ' + error.message);
  }
}

/**
 * listAllGhsFromManagementSheet - GH管理表から全GHを一覧表示
 */
function listAllGhsFromManagementSheet() {
  try {
    var properties = PropertiesService.getScriptProperties();
    var managementSpreadsheetId = properties.getProperty('GH_MANAGEMENT_SPREADSHEET_ID');

    if (!managementSpreadsheetId) {
      Logger.log('ERROR: GH_MANAGEMENT_SPREADSHEET_ID not set. Please run setupConfig() first.');
      return null;
    }

    Logger.log('=== GH一覧（GH管理表より） ===');
    Logger.log('');

    var ss = SpreadsheetApp.openById(managementSpreadsheetId);
    var sheet = ss.getSheets()[0];
    var lastRow = sheet.getLastRow();

    if (lastRow < 2) {
      Logger.log('No data found in GH management sheet');
      return [];
    }

    var dataRange = sheet.getRange('A2:E' + lastRow);
    var values = dataRange.getValues();

    var ghMap = {};

    for (var i = 0; i < values.length; i++) {
      var row = values[i];
      var ghName = row[0];
      var ghCode = row[1];
      var openingDate = row[2];
      var capacity = row[3];
      var roomNumbers = row[4];

      if (!ghName || !ghCode) continue;

      var propertyKey = 'TEMPLATE_SPREADSHEET_' + ghCode.toUpperCase().replace(/-/g, '_');
      var templateId = properties.getProperty(propertyKey);

      if (!ghMap[ghCode]) {
        ghMap[ghCode] = {
          ghCode: ghCode,
          propertyKey: propertyKey,
          templateId: templateId || '（未設定）',
          units: []
        };
      }

      // Parse room numbers: "402/403/408" → ["402", "403", "408"]
      var roomNumbersArray = [];
      if (roomNumbers) {
        roomNumbersArray = String(roomNumbers).trim().split('/').map(function(r) {
          return r.trim();
        }).filter(function(r) {
          return r !== '';
        });
      }

      ghMap[ghCode].units.push({
        name: ghName,
        openingDate: openingDate,
        capacity: capacity,
        roomNumbers: roomNumbersArray
      });
    }

    for (var ghCode in ghMap) {
      var gh = ghMap[ghCode];
      Logger.log('GHコード: ' + gh.ghCode);
      Logger.log('  プロパティ名: ' + gh.propertyKey);
      Logger.log('  テンプレートID: ' + gh.templateId);
      Logger.log('  ユニット:');
      for (var i = 0; i < gh.units.length; i++) {
        var unit = gh.units[i];
        Logger.log('    - ' + unit.name + ' (開所: ' + unit.openingDate + ', 定員: ' + unit.capacity + ')');
        if (unit.roomNumbers && unit.roomNumbers.length > 0) {
          Logger.log('      部屋: ' + unit.roomNumbers.join('/'));
        }
      }
      Logger.log('');
    }

    Logger.log('=== 合計 ' + Object.keys(ghMap).length + ' 件のGH ===');
    return ghMap;

  } catch (error) {
    Logger.log('Error in listAllGhsFromManagementSheet: ' + error.message);
    throw error;
  }
}

/**
 * addTemplateForGh - 特定GHのテンプレートスプレッドシートIDを設定
 * @param {string} ghCode - GHコード（例: "gh_nishinari"）
 * @param {string} spreadsheetId - テンプレートスプレッドシートID
 */
function addTemplateForGh(ghCode, spreadsheetId) {
  try {
    if (!ghCode || !spreadsheetId) {
      throw new Error('ghCode and spreadsheetId are required');
    }

    var properties = PropertiesService.getScriptProperties();

    // GHコードを大文字に変換してプロパティキーを生成
    // 例: gh_nishinari → TEMPLATE_SPREADSHEET_GH_NISHINARI
    var propertyKey = 'TEMPLATE_SPREADSHEET_' + ghCode.toUpperCase().replace(/-/g, '_');

    properties.setProperty(propertyKey, spreadsheetId);

    Logger.log('✅ テンプレートIDを設定しました');
    Logger.log('  GHコード: ' + ghCode);
    Logger.log('  プロパティ名: ' + propertyKey);
    Logger.log('  スプレッドシートID: ' + spreadsheetId);
    Logger.log('');
    Logger.log('確認: getAllConfig() を実行してください');

    return 'Template ID added successfully';

  } catch (error) {
    Logger.log('Error in addTemplateForGh: ' + error.message);
    throw error;
  }
}

/**
 * removeTemplateForGh - 特定GHのテンプレートスプレッドシートIDを削除
 * @param {string} ghCode - GHコード（例: "gh_nishinari"）
 */
function removeTemplateForGh(ghCode) {
  try {
    if (!ghCode) {
      throw new Error('ghCode is required');
    }

    var properties = PropertiesService.getScriptProperties();
    var propertyKey = 'TEMPLATE_SPREADSHEET_' + ghCode.toUpperCase().replace(/-/g, '_');

    properties.deleteProperty(propertyKey);

    Logger.log('✅ テンプレートIDを削除しました');
    Logger.log('  GHコード: ' + ghCode);
    Logger.log('  プロパティ名: ' + propertyKey);

    return 'Template ID removed successfully';

  } catch (error) {
    Logger.log('Error in removeTemplateForGh: ' + error.message);
    throw error;
  }
}

/**
 * getAllConfig - 全てのスクリプトプロパティを取得（確認用）
 */
function getAllConfig() {
  try {
    var properties = PropertiesService.getScriptProperties();
    var allProps = properties.getProperties();

    Logger.log('=== 全スクリプトプロパティ ===');
    Logger.log('');

    // GH_MANAGEMENT_SPREADSHEET_ID
    var ghManagementId = allProps['GH_MANAGEMENT_SPREADSHEET_ID'];
    Logger.log('GH_MANAGEMENT_SPREADSHEET_ID:');
    Logger.log('  ' + (ghManagementId || '(未設定)'));
    Logger.log('');

    // RESIDENT_MASTER_SPREADSHEET_ID
    var residentMasterId = allProps['RESIDENT_MASTER_SPREADSHEET_ID'];
    Logger.log('RESIDENT_MASTER_SPREADSHEET_ID:');
    Logger.log('  ' + (residentMasterId || '(未設定)'));
    Logger.log('');

    // テンプレートスプレッドシートID
    Logger.log('テンプレートスプレッドシートID:');
    var templateCount = 0;
    for (var key in allProps) {
      if (key.indexOf('TEMPLATE_SPREADSHEET_') === 0) {
        Logger.log('  ' + key + ': ' + allProps[key]);
        templateCount++;
      }
    }
    if (templateCount === 0) {
      Logger.log('  (未設定)');
    }
    Logger.log('');

    // 旧FACILITY_META（互換性確認用）
    var facilityMetaJson = allProps['FACILITY_META'];
    if (facilityMetaJson) {
      Logger.log('FACILITY_META (deprecated):');
      Logger.log('  存在します（旧形式）');
      Logger.log('');
    }

    Logger.log('=== 終了 ===');
    return allProps;

  } catch (error) {
    Logger.log('Error in getAllConfig: ' + error.message);
    throw error;
  }
}

/**
 * quickSetupGuide - クイックセットアップガイドを表示
 */
function quickSetupGuide() {
  Logger.log('=== クイックセットアップガイド ===');
  Logger.log('');
  Logger.log('1. GH管理表スプレッドシートを作成');
  Logger.log('   - A列：GH名');
  Logger.log('   - B列：GHコード（例：gh_nishinari）');
  Logger.log('   - C列：開所日');
  Logger.log('   - D列：定員');
  Logger.log('');
  Logger.log('2. setupConfig() を編集してGH管理表IDを設定');
  Logger.log('   - ghManagementId に実際のスプレッドシートIDを入力');
  Logger.log('   - 再度 setupConfig() を実行');
  Logger.log('');
  Logger.log('3. GH一覧を確認');
  Logger.log('   listAllGhsFromManagementSheet()');
  Logger.log('');
  Logger.log('4. 各GHのテンプレートIDを設定');
  Logger.log('   addTemplateForGh("gh_nishinari", "テンプレートのスプレッドシートID")');
  Logger.log('   addTemplateForGh("gh_higashiosaka", "テンプレートのスプレッドシートID")');
  Logger.log('');
  Logger.log('5. 設定を確認');
  Logger.log('   getAllConfig()');
  Logger.log('');
  Logger.log('=== 終了 ===');
}

// ========================================
// 旧互換性関数（非推奨）
// ========================================

/**
 * updateTemplateSpreadsheetId - 旧関数（互換性のため残す）
 * @deprecated addTemplateForGh() を使用してください
 */
function updateTemplateSpreadsheetId(ghId, spreadsheetId) {
  Logger.log('Warning: updateTemplateSpreadsheetId() is deprecated. Use addTemplateForGh() instead.');
  return addTemplateForGh(ghId, spreadsheetId);
}

/**
 * getTemplateSpreadsheetId - 旧関数（互換性のため残す）
 * @deprecated sheets.gs の getTemplateSpreadsheetId() を使用してください
 */
function getTemplateSpreadsheetIdOld(ghId) {
  Logger.log('Warning: This function is deprecated. Use sheets.gs getTemplateSpreadsheetId() instead.');
  try {
    var properties = PropertiesService.getScriptProperties();
    var propertyKey = 'TEMPLATE_SPREADSHEET_' + ghId.toUpperCase().replace(/-/g, '_');
    var spreadsheetId = properties.getProperty(propertyKey);

    if (!spreadsheetId) {
      throw new Error('Template spreadsheet ID not found for: ' + ghId);
    }

    return spreadsheetId;
  } catch (error) {
    Logger.log('Error: ' + error.message);
    throw error;
  }
}

/**
 * setupFacilityMeta - 旧関数（非推奨）
 * @deprecated setupConfig() を使用してください
 */
function setupFacilityMeta() {
  Logger.log('Warning: setupFacilityMeta() is deprecated. Use setupConfig() instead.');
  Logger.log('GH管理表ベースの新しいセットアップに移行してください。');
  Logger.log('詳細: quickSetupGuide() を実行してください');
  return null;
}

/**
 * getFacilityMetaConfig - 旧関数（非推奨）
 * @deprecated listAllGhsFromManagementSheet() を使用してください
 */
function getFacilityMetaConfig() {
  Logger.log('Warning: getFacilityMetaConfig() is deprecated.');
  Logger.log('Use listAllGhsFromManagementSheet() instead.');
  return null;
}

/**
 * clearFacilityMeta - 旧関数（非推奨）
 * @deprecated 使用しないでください
 */
function clearFacilityMeta() {
  Logger.log('Warning: clearFacilityMeta() is deprecated.');
  Logger.log('FACILITY_META is no longer used. Use GH_MANAGEMENT_SPREADSHEET_ID instead.');
  return null;
}
