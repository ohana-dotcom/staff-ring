/**
 * sheets.gs
 * スプレッドシートアクセス層
 */

/**
 * getWeekdaysInMonth - 指定された年月の平日日数を計算
 * @param {number} year - 年
 * @param {number} month - 月（1-12）
 * @returns {number} 平日の日数
 */
function getWeekdaysInMonth(year, month) {
  var weekdays = 0;
  var date = new Date(year, month - 1, 1); // month は 0-based なので -1
  var daysInMonth = new Date(year, month, 0).getDate();

  for (var day = 1; day <= daysInMonth; day++) {
    var currentDate = new Date(year, month - 1, day);
    var dayOfWeek = currentDate.getDay();
    // 0=日曜, 6=土曜 を除外
    if (dayOfWeek !== 0 && dayOfWeek !== 6) {
      weekdays++;
    }
  }

  Logger.log('Weekdays in ' + year + '/' + month + ': ' + weekdays);
  return weekdays;
}

/**
 * getFacilityMeta - GH管理表からGHメタ情報を取得
 * @param {number} targetYear - 対象年
 * @param {number} targetMonth - 対象月
 * @returns {Array<Object>} 施設情報の配列（GHコード単位でグルーピング）
 */
function getFacilityMeta(targetYear, targetMonth) {
  try {
    // PropertiesServiceから設定を取得
    var properties = PropertiesService.getScriptProperties();
    var managementSpreadsheetId = properties.getProperty('GH_MANAGEMENT_SPREADSHEET_ID');

    if (!managementSpreadsheetId) {
      Logger.log('GH_MANAGEMENT_SPREADSHEET_ID not found in script properties');
      return [];
    }

    Logger.log('Fetching GH metadata from spreadsheet: ' + managementSpreadsheetId + ' for ' + targetYear + '-' + targetMonth);

    // スプレッドシートを開く
    var ss = SpreadsheetApp.openById(managementSpreadsheetId);
    var sheet = ss.getSheets()[0]; // 最初のシートを使用

    // データを取得（A2:F から最終行まで）
    var lastRow = sheet.getLastRow();
    if (lastRow < 2) {
      Logger.log('No data found in GH management sheet');
      return [];
    }

    var dataRange = sheet.getRange('A2:F' + lastRow);
    var values = dataRange.getValues();

    // 対象月の初日を基準日とする
    // targetMonthは1-12の値なので、JavaScriptのDate(month=0-11)に合わせて-1する
    var targetDate = new Date(targetYear, targetMonth - 1, 1);

    // GHコードごとに最新の有効な行のみを抽出
    var ghMap = {};
    var ghRowsMap = {}; // GHコードごとの全行を一時保存

    // ステップ1: GHコードごとに全行を収集
    for (var i = 0; i < values.length; i++) {
      var row = values[i];
      var ghName = row[0];        // A列: GH名
      var ghCode = row[1];        // B列: GHコード
      var openingDate = row[2];   // C列: 開所日
      var capacity = row[3];      // D列: 定員
      var roomNumbers = row[4];   // E列: 部屋番号一覧
      var eventType = row[5];     // F列: イベント種別

      // 空行をスキップ
      if (!ghName || !ghCode) {
        continue;
      }

      var ghCodeStr = String(ghCode).trim();

      if (!ghRowsMap[ghCodeStr]) {
        ghRowsMap[ghCodeStr] = [];
      }

      ghRowsMap[ghCodeStr].push({
        ghName: ghName,
        ghCode: ghCodeStr,
        openingDate: openingDate,
        capacity: capacity,
        roomNumbers: roomNumbers,
        eventType: eventType
      });
    }

    // ステップ2: 各GHコードについて、現在有効な最新の行のみを選択
    for (var ghCode in ghRowsMap) {
      if (!ghRowsMap.hasOwnProperty(ghCode)) continue;

      var rows = ghRowsMap[ghCode];
      var validRows = [];

      // 対象月以前の行のみをフィルタ
      for (var i = 0; i < rows.length; i++) {
        var row = rows[i];
        var openingDate = row.openingDate;

        // 開所日をDate型に変換
        var openingDateObj = null;
        if (openingDate instanceof Date) {
          openingDateObj = new Date(openingDate);
        } else if (openingDate) {
          openingDateObj = new Date(openingDate);
        }

        if (openingDateObj && !isNaN(openingDateObj.getTime()) && openingDateObj <= targetDate) {
          validRows.push({
            ghName: row.ghName,
            ghCode: row.ghCode,
            openingDate: openingDateObj,
            openingDateStr: Utilities.formatDate(openingDateObj, Session.getScriptTimeZone(), 'yyyy-MM-dd'),
            capacity: row.capacity,
            roomNumbers: row.roomNumbers,
            eventType: row.eventType
          });
        }
      }

      if (validRows.length === 0) continue;

      // 開所日の降順でソート（最新が最初）
      validRows.sort(function(a, b) {
        return b.openingDate.getTime() - a.openingDate.getTime();
      });

      // 最新の行を取得
      var latestRow = validRows[0];

      Logger.log('GHCode ' + ghCode + ': using latest row from ' + latestRow.openingDateStr);

      // 定員を数値に変換
      var capacityNum = parseInt(latestRow.capacity) || 0;

      // 部屋番号一覧を配列に変換
      var roomNumbersArray = [];
      if (latestRow.roomNumbers) {
        var roomNumbersStr = String(latestRow.roomNumbers).trim();
        if (roomNumbersStr) {
          roomNumbersArray = roomNumbersStr.split('/').map(function(r) { return r.trim(); });
        }
      }

      // GHコードから追加番号を検出（_ex1〜_ex9のサフィックスのみで判断）
      var additionalNumber = 0; // 0 = 本館, 1-9 = 追加1〜追加9

      // 全角数字を半角に変換するヘルパー関数
      function toHalfWidth(str) {
        return str.replace(/[０-９]/g, function(s) {
          return String.fromCharCode(s.charCodeAt(0) - 0xFEE0);
        });
      }

      // GHコードから検出（例：gh_nishinari_ex1、gh_nishinari_ex１ → 1）
      var ghCodeNormalized = toHalfWidth(String(ghCode));
      var codeMatch = ghCodeNormalized.match(/_ex(\d)$/i);
      if (codeMatch) {
        var num = parseInt(codeMatch[1]);
        if (num >= 1 && num <= 9) {
          additionalNumber = num;
        }
      }

      // イベント種別を文字列として取得（減少時のみ記入、それ以外は空文字）
      var eventTypeStr = latestRow.eventType ? String(latestRow.eventType).trim() : '';

      // 元の開所日を取得（eventTypeが空の最初の行）
      var originalOpeningDateStr = null; // デフォルトは null にする

      // 古い順（開所日順）に確認して、最初のeventTypeが空の行を探す
      for (var j = 0; j < validRows.length; j++) {
        var vRow = validRows[validRows.length - 1 - j]; // 古い順に確認
        var vEventType = vRow.eventType ? String(vRow.eventType).trim() : '';
        if (vEventType === '') {
          // イベント種別が空 = 新規開所または追加
          originalOpeningDateStr = vRow.openingDateStr;
          break;
        }
      }

      // 開所日が見つからなかった場合（全て減少イベントの場合）は最新行の日付を使用
      if (!originalOpeningDateStr) {
        originalOpeningDateStr = latestRow.openingDateStr;
      }

      // 将来の減少イベントを検索（対象月より後の減少行）
      var futureDecreaseRow = null;
      var capacityBeforeDecrease = null; // 減少前の定員
      var roomNumbersBeforeDecrease = null; // 減少前の部屋番号

      for (var j = 0; j < rows.length; j++) {
        var row = rows[j];
        var rowEventType = row.eventType ? String(row.eventType).trim() : '';
        if (rowEventType === '減少') {
          var rowOpeningDateObj = null;
          if (row.openingDate instanceof Date) {
            rowOpeningDateObj = new Date(row.openingDate);
          } else if (row.openingDate) {
            rowOpeningDateObj = new Date(row.openingDate);
          }

          if (rowOpeningDateObj && !isNaN(rowOpeningDateObj.getTime()) && rowOpeningDateObj >= targetDate) {
            futureDecreaseRow = {
              openingDate: rowOpeningDateObj,
              openingDateStr: Utilities.formatDate(rowOpeningDateObj, Session.getScriptTimeZone(), 'yyyy-MM-dd')
            };

            // 減少前の状態を取得（validRowsから減少行の1つ前の行を探す）
            // validRowsは降順ソート済みなので、減少行より古い最新の行を探す
            for (var k = 0; k < validRows.length; k++) {
              var vRow = validRows[k];
              if (vRow.openingDate.getTime() < rowOpeningDateObj.getTime()) {
                // この行が減少前の状態
                capacityBeforeDecrease = parseInt(vRow.capacity) || 0;

                // 部屋番号も取得
                var beforeRoomNumbersArray = [];
                if (vRow.roomNumbers) {
                  var beforeRoomNumbersStr = String(vRow.roomNumbers).trim();
                  if (beforeRoomNumbersStr) {
                    beforeRoomNumbersArray = beforeRoomNumbersStr.split('/').map(function(r) { return r.trim(); });
                  }
                }
                roomNumbersBeforeDecrease = beforeRoomNumbersArray;

                Logger.log('Found pre-decrease state for ' + ghCode + ': capacity=' + capacityBeforeDecrease + ', rooms=' + JSON.stringify(roomNumbersBeforeDecrease));
                break;
              }
            }

            break; // 最初に見つかった将来の減少を使用
          }
        }
      }

      // 減少イベントの日付を取得（eventTypeが「減少」の場合の開所日）
      var decreaseEventDateStr = null;
      if (eventTypeStr === '減少') {
        // 現在の行が減少イベントなので、その開所日が減少日
        decreaseEventDateStr = latestRow.openingDateStr;
      }

      // ユニット情報を作成
      var unit = {
        name: latestRow.ghName,
        openingDate: originalOpeningDateStr, // 元の開所日を表示
        capacity: capacityNum, // 計算月時点の定員を表示
        additionalNumber: additionalNumber, // 0=本館, 1-9=追加1〜追加9
        isAdditional: additionalNumber > 0, // 後方互換性のため残す
        roomNumbers: roomNumbersArray,
        eventType: eventTypeStr, // 減少時のみ「減少」、それ以外は空文字
        decreaseEventDate: decreaseEventDateStr, // 減少イベントの日付（減少済みの場合）
        hasFutureDecrease: !!futureDecreaseRow, // 将来の減少予定あり
        futureDecreaseDate: futureDecreaseRow ? futureDecreaseRow.openingDateStr : null, // 将来の減少発効日
        capacityBeforeDecrease: capacityBeforeDecrease, // 減少前の定員（将来減少がある場合のみ）
        roomNumbersBeforeDecrease: roomNumbersBeforeDecrease // 減少前の部屋番号（将来減少がある場合のみ）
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
      if (additionalNumber === 0 && !ghMap[ghCode].displayName) {
        ghMap[ghCode].displayName = latestRow.ghName;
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
 * getGHConfig - 指定したGHコードと対象月に対して有効なGH設定を取得
 * @param {string} ghCode - GHコード
 * @param {number} targetYear - 対象年
 * @param {number} targetMonth - 対象月
 * @returns {Object} GH設定 {openingDate, capacity, roomNumbers, eventType, originalOpeningDate, monthsSinceDecrease}
 */
function getGHConfig(ghCode, targetYear, targetMonth) {
  try {
    var properties = PropertiesService.getScriptProperties();
    var managementSpreadsheetId = properties.getProperty('GH_MANAGEMENT_SPREADSHEET_ID');

    if (!managementSpreadsheetId) {
      throw new Error('GH_MANAGEMENT_SPREADSHEET_ID not found in script properties');
    }

    var ss = SpreadsheetApp.openById(managementSpreadsheetId);
    var sheet = ss.getSheets()[0];
    var lastRow = sheet.getLastRow();

    if (lastRow < 2) {
      throw new Error('No data found in GH management sheet');
    }

    var dataRange = sheet.getRange('A2:F' + lastRow);
    var values = dataRange.getValues();

    // 対象月の最終日を基準日とする（開所月の途中開所にも対応）
    var targetDate = new Date(targetYear, targetMonth, 0);

    // 該当GHコードの全行を取得し、開所日でフィルタ
    var matchingRows = [];
    var originalOpeningDate = null; // 最初の新規開所日を記録

    for (var i = 0; i < values.length; i++) {
      var row = values[i];
      var rowGhCode = row[1];
      var openingDate = row[2];
      var eventType = row[5] ? String(row[5]).trim() : '';

      if (String(rowGhCode).trim() !== ghCode) {
        continue;
      }

      // 開所日をDate型に変換
      var openingDateObj = null;
      if (openingDate instanceof Date) {
        openingDateObj = new Date(openingDate);
      } else if (openingDate) {
        openingDateObj = new Date(openingDate);
      }

      if (!openingDateObj || isNaN(openingDateObj.getTime())) {
        continue;
      }

      // 対象月以前の行のみ
      if (openingDateObj <= targetDate) {
        matchingRows.push({
          openingDate: openingDateObj,
          capacity: parseInt(row[3]) || 0,
          roomNumbers: row[4] ? String(row[4]).split('/').map(function(r) { return r.trim(); }) : [],
          eventType: eventType,
          rowIndex: i
        });

        // 新規開所日を記録（最初の行で、イベント種別が「減少」ではない行）
        if (eventType !== '減少' && !originalOpeningDate) {
          originalOpeningDate = openingDateObj;
        }
      }
    }

    if (matchingRows.length === 0) {
      throw new Error('No valid configuration found for ghCode: ' + ghCode + ' on ' + targetYear + '-' + targetMonth);
    }

    // 開所日の降順でソート（最新の行が最初）
    matchingRows.sort(function(a, b) {
      return b.openingDate.getTime() - a.openingDate.getTime();
    });

    // 最新の行を取得
    var latestConfig = matchingRows[0];

    // 減少後の月数を計算（イベント種別が「減少」の場合のみ）
    var monthsSinceDecrease = 0;
    if (latestConfig.eventType === '減少') {
      var decreaseDate = latestConfig.openingDate;
      monthsSinceDecrease = (targetYear - decreaseDate.getFullYear()) * 12 + (targetMonth - (decreaseDate.getMonth() + 1)) + 1;
      Logger.log('Months since decrease: ' + monthsSinceDecrease + ' (decrease date: ' + decreaseDate + ', target: ' + targetYear + '-' + targetMonth + ')');
    }

    var result = {
      openingDate: Utilities.formatDate(latestConfig.openingDate, Session.getScriptTimeZone(), 'yyyy-MM-dd'),
      capacity: latestConfig.capacity,
      roomNumbers: latestConfig.roomNumbers,
      eventType: latestConfig.eventType,
      originalOpeningDate: originalOpeningDate ? Utilities.formatDate(originalOpeningDate, Session.getScriptTimeZone(), 'yyyy-MM-dd') : null,
      monthsSinceDecrease: monthsSinceDecrease
    };

    Logger.log('GH config for ' + ghCode + ' on ' + targetYear + '-' + targetMonth + ': ' + JSON.stringify(result));
    return result;

  } catch (error) {
    Logger.log('Error in getGHConfig: ' + error.message);
    throw new Error('Failed to get GH config: ' + error.message);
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
 * normalizeGhName - GH名を正規化（「(追加)」「（追加）」「（追加1）」〜「（追加9）」を除去、空白除去）
 * @param {string} ghName - GH名
 * @returns {string} 正規化されたGH名
 */
function normalizeGhName(ghName) {
  if (!ghName) return '';

  return String(ghName)
    .replace(/\(追加[1-9]?\)/g, '')   // (追加)、(追加1)〜(追加9)を除去
    .replace(/（追加[1-9]?）/g, '')   // （追加）、（追加1）〜（追加9）を除去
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
 * 新形式対応: C=GH名, G=部屋番号, I=利用者名, J=入所日, L=退所日, X=区分
 * 退所者リスト対応: 「退所者リスト」行以下の退所者も過去月計算時に含める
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
    var DATA_START_ROW = 3; // 新形式: 行3からデータ開始（行1-2がヘッダー）

    Logger.log('Fetching residents for ghCode: ' + ghCode + ', referenceDate: ' + referenceDate);

    // 前月の開始日を計算（referenceDate = 前月末日）
    var prevMonthStart = new Date(referenceDate.getFullYear(), referenceDate.getMonth(), 1);

    // GH管理表から全施設情報を取得（前月の年月を使用）
    var targetYear = referenceDate.getFullYear();
    var targetMonth = referenceDate.getMonth() + 1; // 0-based なので +1
    var allFacilities = getFacilityMeta(targetYear, targetMonth);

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

    // 全データを取得（A列からX列まで = 24列）
    var lastRow = sheet.getLastRow();
    if (lastRow < DATA_START_ROW) {
      Logger.log('No data found in sheet');
      return [];
    }

    var dataRange = sheet.getRange(DATA_START_ROW, 1, lastRow - DATA_START_ROW + 1, 28); // A列(1)からAB列(28)
    var values = dataRange.getValues();

    // デバッグ：最初の数行のデータを確認
    Logger.log('Total rows read: ' + values.length);
    for (var debug = 0; debug < Math.min(3, values.length); debug++) {
      var debugRow = values[debug];
      Logger.log('Row ' + (debug + DATA_START_ROW) + ': C=' + debugRow[2] + ', G=' + debugRow[6] + ', I=' + debugRow[8] + ', J=' + debugRow[9]);
    }

    // デバッグ：relatedUnitsの内容を確認
    Logger.log('Related units for matching:');
    for (var u = 0; u < relatedUnits.length; u++) {
      Logger.log('  Unit: ' + relatedUnits[u].unitName + ', normalized: ' + relatedUnits[u].normalizedName + ', rooms: ' + JSON.stringify(relatedUnits[u].roomNumbers));
    }

    var residents = [];
    var isInRetiredSection = false; // 退所者リストセクションにいるかどうか
    var lastGhName = ''; // 直近の有効なC列(GH名)を継承するための保持用

    // 利用者マスタの各行を処理
    for (var i = 0; i < values.length; i++) {
      var row = values[i];

      // 新形式の列インデックス（0-based、A列からの相対位置）
      var ghName = row[2];          // C列: 事業所名（GH名）
      var roomNumber = row[6];      // G列: 居屋番号（部屋番号）
      var residentName = row[8];    // I列: 利用者名
      var usageStart = row[9];      // J列: 入所日
      var exitDate = row[11];       // L列: 退所日
      var kubun = row[26];          // AA列: 障がい支援区分
      var certPeriodStr = row[27];  // AB列: 障がい支援区分の認定有効期間

      // C列(GH名)の継承：ブロック先頭行だけGH名が入っている書式に対応
      // 値があれば最新ブロックとして記憶、空欄なら直近の値を引き継ぐ
      if (ghName && String(ghName).trim() !== '') {
        lastGhName = ghName;
      } else {
        ghName = lastGhName;
      }

      // 「退所者リスト」行の検出
      // I列またはC列に「退所者リスト」が含まれているかチェック
      var rowText = String(row[2] || '') + String(row[8] || '');
      if (rowText.indexOf('退所者リスト') !== -1) {
        isInRetiredSection = true;
        Logger.log('Found 退所者リスト marker at row ' + (i + DATA_START_ROW));
        continue;
      }

      // 空行をスキップ
      if (!ghName && !residentName) {
        continue;
      }

      // 名前が空白の行をスキップ
      if (!residentName || String(residentName).trim() === '') {
        continue;
      }

      // 利用開始日（入所日）が空欄の行をスキップ
      if (!usageStart || (typeof usageStart === 'string' && String(usageStart).trim() === '')) {
        Logger.log('Skipping row with empty usage start date: GH=' + ghName + ', room=' + roomNumber + ', name=' + residentName);
        continue;
      }

      // 退去者除外：利用者名に「申請前退去」「退去」などの文言が含まれる場合は除外
      if (residentName && String(residentName).indexOf('申請前退去') !== -1) {
        continue;
      }
      if (residentName && String(residentName).indexOf('退去') !== -1) {
        continue;
      }

      // 入所日の判定：入所日が参照日より後の場合は除外（まだ入所していない）
      var usageStartObj = parseDate(usageStart);
      if (usageStartObj && usageStartObj > referenceDate) {
        Logger.log('Skipping resident not yet admitted: ' + residentName + ' (admission: ' + usageStart + ', reference: ' + referenceDate + ')');
        continue;
      }

      // 退所済み判定：退所日が前月開始日より前の場合は除外
      var isExitedBeforePrevMonth = false;

      if (exitDate) {
        var exitDateObj = parseDate(exitDate);

        if (exitDateObj && exitDateObj < prevMonthStart) {
          isExitedBeforePrevMonth = true;
        }
      }

      if (isExitedBeforePrevMonth) {
        Logger.log('Skipping already exited resident: ' + residentName + ' (exit: ' + exitDate + ', prevMonthStart: ' + prevMonthStart + ')');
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
        continue;
      }

      // ステップ2: 部屋番号でユニット（本館 or 追加）を判定
      var matchedUnit = findUnitByRoomNumber(roomNumber, relatedUnits);

      // マッチするユニットが見つからない場合はスキップ
      if (!matchedUnit) {
        Logger.log('No matching unit for resident: ' + residentName + ' (room: ' + roomNumber + ', GH: ' + ghName + ') - skipping');
        continue;
      }

      Logger.log('Matched resident: ' + residentName + ' (room: ' + roomNumber + ') to unit: ' + matchedUnit.unitName + (isInRetiredSection ? ' [retired]' : ''));

      // 区分が空の場合は「1以下」として扱う
      var kubunValue = kubun ? String(kubun) : '1以下';

      // 利用者情報を追加
      residents.push({
        unitName: matchedUnit.unitName,
        room: String(roomNumber),
        name: residentName,
        kubun: kubunValue,
        usageStart: usageStart,
        exitDate: exitDate,
        isRetired: isInRetiredSection,
        certificationPeriod: certPeriodStr ? String(certPeriodStr) : null  // Y列: 認定有効期間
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
    var confirmedAverageRaw = confirmedAverageCell.getValue();

    // 数値をサニタイズ（#DIV/0!などのエラーを0に変換）
    function sanitizeNumber(value) {
      if (typeof value === 'number' && !isNaN(value) && isFinite(value)) {
        return value;
      }
      return 0;
    }

    // S16セルの確定平均をサニタイズ
    var confirmedAverage = sanitizeNumber(confirmedAverageRaw);

    // 区分別平均をオブジェクトに変換（サニタイズ適用）
    var confirmedAverageByKubun = {
      '1以下': sanitizeNumber(confirmedAverageByKubunData[0][0]),
      '2': sanitizeNumber(confirmedAverageByKubunData[1][0]),
      '3': sanitizeNumber(confirmedAverageByKubunData[2][0]),
      '4': sanitizeNumber(confirmedAverageByKubunData[3][0]),
      '5': sanitizeNumber(confirmedAverageByKubunData[4][0]),
      '6': sanitizeNumber(confirmedAverageByKubunData[5][0])
    };

    Logger.log('Confirmed average from S16 (sanitized): ' + confirmedAverage);
    Logger.log('Confirmed average by kubun (S10-S15, sanitized): ' + JSON.stringify(confirmedAverageByKubun));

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

    // 区分別データを整形（サニタイズ適用）
    var kubunLabels = ['1以下', '2', '3', '4', '5', '6'];
    var monthlyData = [];

    for (var i = 0; i < 12; i++) {
      var monthData = {
        year: months[i].year,
        month: months[i].month,
        days: months[i].days,
        byKubun: {},
        total: sanitizeNumber(totalData[i])  // 16行目の合計値をサニタイズ
      };

      for (var k = 0; k < 6; k++) {
        var kubun = kubunLabels[k];
        monthData.byKubun[kubun] = sanitizeNumber(kubunData[k][i]);  // 区分別データもサニタイズ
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

/**
 * saveCalculationResults - 計算結果（平均人数と配置時間）をスプレッドシートに保存
 * @param {Object} params - 保存パラメータ
 * @returns {Object} 保存結果
 */
function saveCalculationResults(params) {
  try {
    var ghId = params.ghId;
    var targetYear = params.targetYear;
    var targetMonth = params.targetMonth;
    var results = params.results;

    Logger.log('Saving calculation results for ghId: ' + ghId + ', targetMonth: ' + targetYear + '-' + targetMonth);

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

    // 行28〜33: 区分別平均利用人数を保存（小数点1位表示：第2位を切り上げ）
    var kubunOrder = ['1以下', '2', '3', '4', '5', '6'];
    var startRow = 28;

    for (var i = 0; i < kubunOrder.length; i++) {
      var kubun = kubunOrder[i];
      var avgValue = results.average.byKubun[kubun] || 0;
      var cellRow = startRow + i;

      // 小数第2位を切り上げて小数第1位まで表示
      var avgRounded = Math.ceil(avgValue * 10) / 10;
      var avgText = avgRounded.toFixed(1);

      sheet.getRange(cellRow, targetCol).setValue(avgText);
      Logger.log('Saved kubun ' + kubun + ' average: ' + avgText + ' to cell (' + cellRow + ', ' + targetCol + ')');
    }

    // 行34: 合計平均利用人数を保存（小数点1位表示：第2位を切り上げ）
    var totalAverage = results.average.total || 0;
    var totalAvgRounded = Math.ceil(totalAverage * 10) / 10;
    var totalAvgText = totalAvgRounded.toFixed(1);
    sheet.getRange(34, targetCol).setValue(totalAvgText);
    Logger.log('Saved total average: ' + totalAvgText + ' to cell (34, ' + targetCol + ')');

    // 行35: 世話人「XX(YY)」形式 - 週の配置時間は整数表示（切り上げ）
    var sewaninHours = results.staffHours.sewanin || 0;
    var sewaninKasan = results.allocation.sewanin || 0;
    var sewaninTotal = sewaninHours + sewaninKasan;
    var sewaninText = Math.ceil(sewaninTotal) + '(' + Math.ceil(sewaninKasan) + ')';
    sheet.getRange(35, targetCol).setValue(sewaninText);
    Logger.log('Saved sewanin text: ' + sewaninText + ' to cell (35, ' + targetCol + ')');

    // 行36: 生活支援員「XX(YY)」形式 - 週の配置時間は整数表示（切り上げ）
    var seikatsuHours = results.staffHours.seikatsu || 0;
    var seikatsuKasan = results.allocation.seikatsu || 0;
    var seikatsuTotal = seikatsuHours + seikatsuKasan;
    var seikatsuText = Math.ceil(seikatsuTotal) + '(' + Math.ceil(seikatsuKasan) + ')';
    sheet.getRange(36, targetCol).setValue(seikatsuText);
    Logger.log('Saved seikatsu text: ' + seikatsuText + ' to cell (36, ' + targetCol + ')');

    // 行37: 加算時間合計（整数・切り上げ）
    var kasanTotal = results.staffHours.kasanTotal || 0;
    sheet.getRange(37, targetCol).setValue(Math.ceil(kasanTotal));
    Logger.log('Saved kasan total: ' + Math.ceil(kasanTotal) + ' to cell (37, ' + targetCol + ')');

    // 月の配置時間の保存（行38-41）
    if (results.monthlyStaffHours) {
      // 行38: 平日の日数×8時間（整数・切り上げ）
      var totalMonthlyHours = results.monthlyStaffHours.totalMonthlyHours || 0;
      sheet.getRange(38, targetCol).setValue(Math.ceil(totalMonthlyHours));
      Logger.log('Saved total monthly hours: ' + Math.ceil(totalMonthlyHours) + ' to cell (38, ' + targetCol + ')');

      // 行39: 世話人の月の配置時間「XX(YY)」形式（整数・切り上げ）
      var monthlySewanin = results.monthlyStaffHours.sewanin || 0;
      var monthlySewaninKasan = results.monthlyStaffHours.sewaninKasan || 0;
      var monthlySewaninTotal = monthlySewanin + monthlySewaninKasan;
      var monthlySewaninText = Math.ceil(monthlySewaninTotal) + '(' + Math.ceil(monthlySewaninKasan) + ')';
      sheet.getRange(39, targetCol).setValue(monthlySewaninText);
      Logger.log('Saved monthly sewanin text: ' + monthlySewaninText + ' to cell (39, ' + targetCol + ')');

      // 行40: 生活支援員の月の配置時間「XX(YY)」形式（整数・切り上げ）
      var monthlySeikatsu = results.monthlyStaffHours.seikatsu || 0;
      var monthlySeikatsuKasan = results.monthlyStaffHours.seikatsuKasan || 0;
      var monthlySeikatsuTotal = monthlySeikatsu + monthlySeikatsuKasan;
      var monthlySeikatsuText = Math.ceil(monthlySeikatsuTotal) + '(' + Math.ceil(monthlySeikatsuKasan) + ')';
      sheet.getRange(40, targetCol).setValue(monthlySeikatsuText);
      Logger.log('Saved monthly seikatsu text: ' + monthlySeikatsuText + ' to cell (40, ' + targetCol + ')');

      // 行41: 加算時間の月の配置時間（整数・切り上げ）
      var monthlyKasan = results.monthlyStaffHours.kasanTotal || 0;
      sheet.getRange(41, targetCol).setValue(Math.ceil(monthlyKasan));
      Logger.log('Saved monthly kasan hours: ' + Math.ceil(monthlyKasan) + ' to cell (41, ' + targetCol + ')');
    }

    // 行42: 計算パターン番号を保存（数字のみ、本館と追加はシートが分かれているため）
    if (results.unitResults && results.unitResults.length > 0) {
      // 最初のユニットのパターン番号のみを保存（各ユニット=各シート）
      var patternNumber = results.unitResults[0].pattern || '';
      sheet.getRange(42, targetCol).setValue(patternNumber);
      Logger.log('Saved calculation pattern: ' + patternNumber + ' to cell (42, ' + targetCol + ')');
    }

    // ===== 行43〜57: 【参考】切り上げなしの計算値 =====
    // 行28〜42（切り上げあり・従来どおり）はそのまま残し、比較用に素の値を下に併記する。
    // staffHours は切り上げ済みのため使わず、素の平均（results.average）から再計算する。
    // 各計算式は線形（割り算・掛け算のみ）なので、複数ユニット合算後の平均から直接計算しても
    // ユニットごとに素の値を計算して合算した結果と一致する。
    var round2 = function(v) {
      return Math.round(v * 100) / 100; // 表示用: 小数第2位まで（四捨五入。切り上げはしない）
    };

    // 見出し（B列）
    sheet.getRange(43, 2).setValue('【参考】平均(切上なし)・配置時間(全体合算・切上1回)');

    // 行44〜49: 区分別平均（素の値）
    var rawLabels = ['区分1以下', '区分2', '区分3', '区分4', '区分5', '区分6'];
    for (var i = 0; i < kubunOrder.length; i++) {
      var rawKubun = kubunOrder[i];
      var rawAvg = results.average.byKubun[rawKubun] || 0;
      sheet.getRange(44 + i, 2).setValue(rawLabels[i] + '（切上なし）');
      sheet.getRange(44 + i, targetCol).setValue(round2(rawAvg));
    }

    // 行50: 合計平均（素の値）
    var rawTotal = results.average.total || 0;
    sheet.getRange(50, 2).setValue('合計平均（切上なし）');
    sheet.getRange(50, targetCol).setValue(round2(rawTotal));

    // ===== 行51〜57: 全ユニット合算・切上げ1回の配置時間（各ユニットへ按分） =====
    // 全ユニット（全テンプレート）の素の平均（行44〜50）を合算し、常勤人数の切り上げを
    // 「合算後に1回だけ」行った配置時間を、各ユニットの利用者数比で按分して書き込む。
    // → 全シートの行51〜57を合計すると「合算・切上1回」の総時間に一致する。
    // 保存のたびに、データがある全ユニットのシートをまとめて最新の合算値で更新する。
    try {
      var ceil1 = function(v) { return Math.ceil(v * 10) / 10; };

      // 1) 全ユニットの素の平均を収集（保存中のユニットはメモリ上の最新値を使用）
      var allProps = PropertiesService.getScriptProperties().getProperties();
      var currentPropKey = 'TEMPLATE_SPREADSHEET_' + ghId.toUpperCase().replace(/-/g, '_');
      var unitList = [];

      for (var propKey in allProps) {
        if (propKey.indexOf('TEMPLATE_SPREADSHEET_') !== 0) continue;

        var unitInfo = {
          isCurrent: (propKey === currentPropKey),
          sheet: null,
          total: 0,
          byKubun: { '3': 0, '4': 0, '5': 0, '6': 0 },
          allocRatio: 0.5
        };

        if (unitInfo.isCurrent) {
          // 保存中のユニット: 最新値を使用
          unitInfo.sheet = sheet;
          unitInfo.total = results.average.total || 0;
          unitInfo.byKubun['3'] = results.average.byKubun['3'] || 0;
          unitInfo.byKubun['4'] = results.average.byKubun['4'] || 0;
          unitInfo.byKubun['5'] = results.average.byKubun['5'] || 0;
          unitInfo.byKubun['6'] = results.average.byKubun['6'] || 0;
          var curSew = results.allocation ? (results.allocation.sewanin || 0) : 0;
          var curSei = results.allocation ? (results.allocation.seikatsu || 0) : 0;
          unitInfo.allocRatio = (curSew + curSei) > 0 ? curSew / (curSew + curSei) : 0.5;
        } else {
          // 他ユニット: 保存済みの素の平均（行44〜50）を読む。未保存ならスキップ
          try {
            var otherSs = SpreadsheetApp.openById(allProps[propKey]);
            var otherSheet = otherSs.getSheetByName(sheetName);
            if (!otherSheet) continue;

            var refVals = otherSheet.getRange(44, targetCol, 7, 1).getValues();
            var otherTotal = Number(refVals[6][0]);
            if (!otherTotal || isNaN(otherTotal)) continue; // この月の保存データなし

            unitInfo.sheet = otherSheet;
            unitInfo.total = otherTotal;
            unitInfo.byKubun['3'] = Number(refVals[2][0]) || 0;
            unitInfo.byKubun['4'] = Number(refVals[3][0]) || 0;
            unitInfo.byKubun['5'] = Number(refVals[4][0]) || 0;
            unitInfo.byKubun['6'] = Number(refVals[5][0]) || 0;

            // 加算配分の比率は各ユニットの保存値（行22:23）を使う
            var allocVals = otherSheet.getRange(22, targetCol, 2, 1).getValues();
            var oSew = Number(allocVals[0][0]) || 0;
            var oSei = Number(allocVals[1][0]) || 0;
            unitInfo.allocRatio = (oSew + oSei) > 0 ? oSew / (oSew + oSei) : 0.5;
          } catch (eOpen) {
            Logger.log('Aggregate: skip unit ' + propKey + ' (' + eOpen.message + ')');
            continue;
          }
        }

        unitList.push(unitInfo);
      }

      // 2) 合算して常勤人数を計算し、切り上げは1回だけ
      var aggTotal = 0;
      var aggSeikatsuRawFTE = 0;
      for (var u = 0; u < unitList.length; u++) {
        aggTotal += unitList[u].total;
        unitList[u].seikatsuRawFTE =
          unitList[u].byKubun['3'] / 9 +
          unitList[u].byKubun['4'] / 6 +
          unitList[u].byKubun['5'] / 4 +
          unitList[u].byKubun['6'] / 2.5;
        aggSeikatsuRawFTE += unitList[u].seikatsuRawFTE;
      }

      var aggSewaninFTE = ceil1(aggTotal / 6);        // 例: 18.73/6=3.13 → 3.2人
      var aggSeikatsuFTE = ceil1(aggSeikatsuRawFTE);  // 例: 1.96 → 2.0人
      var aggKasanFTE = ceil1(aggTotal / 12);         // 例: 18.73/12=1.57 → 1.6人

      Logger.log('Aggregate (' + unitList.length + ' units): total=' + aggTotal +
        ', FTE sewanin=' + aggSewaninFTE + ', seikatsu=' + aggSeikatsuFTE + ', kasan=' + aggKasanFTE +
        ', weekly total=' + ((aggSewaninFTE + aggSeikatsuFTE + aggKasanFTE) * 40) + 'h');

      // 3) 各ユニットの利用者数比で按分し、全ユニットのシートに書き込む
      // 月の値は「週40hペース × 月の日数/7」で書く。
      // シフト作成ツールが月の値を「×7÷月の日数」で週換算するため、この形式にすると
      // 週換算後がちょうど FTE×40（例: 272h/週）に一致する。
      var daysInMonth = new Date(targetYear, targetMonth, 0).getDate();
      var monthlyFactor = 40 * daysInMonth / 7;

      for (var w = 0; w < unitList.length; w++) {
        var unit = unitList[w];
        var shareTotal = aggTotal > 0 ? unit.total / aggTotal : 0;
        var shareSeikatsu = aggSeikatsuRawFTE > 0 ? unit.seikatsuRawFTE / aggSeikatsuRawFTE : 0;

        // 週: 合算FTE×40 を按分
        var aggSewaninWeek = aggSewaninFTE * 40 * shareTotal;
        var aggSeikatsuWeek = aggSeikatsuFTE * 40 * shareSeikatsu;
        var aggKasanWeek = aggKasanFTE * 40 * shareTotal;
        var aggKasanWeekSew = aggKasanWeek * unit.allocRatio;
        var aggKasanWeekSei = aggKasanWeek - aggKasanWeekSew;

        unit.sheet.getRange(51, 2).setValue('世話人 週（全体合算・切上1回）');
        unit.sheet.getRange(51, targetCol).setValue(round2(aggSewaninWeek + aggKasanWeekSew) + '(' + round2(aggKasanWeekSew) + ')');

        unit.sheet.getRange(52, 2).setValue('生活支援員 週（全体合算・切上1回）');
        unit.sheet.getRange(52, targetCol).setValue(round2(aggSeikatsuWeek + aggKasanWeekSei) + '(' + round2(aggKasanWeekSei) + ')');

        unit.sheet.getRange(53, 2).setValue('加算時間 週（全体合算・切上1回）');
        unit.sheet.getRange(53, targetCol).setValue(round2(aggKasanWeek));

        // 月: 合算FTE×平日日数×8 を按分（同一対象月のため平日日数は共通）
        if (monthlyFactor > 0) {
          var aggSewaninMonth = aggSewaninFTE * monthlyFactor * shareTotal;
          var aggSeikatsuMonth = aggSeikatsuFTE * monthlyFactor * shareSeikatsu;
          var aggKasanMonth = aggKasanFTE * monthlyFactor * shareTotal;
          var aggKasanMonthSew = aggKasanMonth * unit.allocRatio;
          var aggKasanMonthSei = aggKasanMonth - aggKasanMonthSew;

          unit.sheet.getRange(54, 2).setValue('総月間時間');
          unit.sheet.getRange(54, targetCol).setValue(
            results.monthlyStaffHours ? (results.monthlyStaffHours.weekdaysInMonth || 0) * 8 : 0
          );

          unit.sheet.getRange(55, 2).setValue('世話人 月（全体合算・切上1回）');
          unit.sheet.getRange(55, targetCol).setValue(round2(aggSewaninMonth + aggKasanMonthSew) + '(' + round2(aggKasanMonthSew) + ')');

          unit.sheet.getRange(56, 2).setValue('生活支援員 月（全体合算・切上1回）');
          unit.sheet.getRange(56, targetCol).setValue(round2(aggSeikatsuMonth + aggKasanMonthSei) + '(' + round2(aggKasanMonthSei) + ')');

          unit.sheet.getRange(57, 2).setValue('加算時間 月（全体合算・切上1回）');
          unit.sheet.getRange(57, targetCol).setValue(round2(aggKasanMonth));
        }
      }

      Logger.log('Saved aggregated (single round-up) reference values to rows 51-57 of ' + unitList.length + ' unit sheets');
    } catch (eAgg) {
      // 参考値の書き込み失敗で保存全体を失敗させない
      Logger.log('Warning: failed to write aggregated reference rows 51-57: ' + eAgg.message);
    }

    Logger.log('Saved reference values to rows 43-57');

    return {
      success: true,
      spreadsheetId: spreadsheetId,
      sheetName: sheetName,
      savedAt: new Date().toISOString()
    };

  } catch (error) {
    Logger.log('Error in saveCalculationResults: ' + error.message);
    Logger.log(error.stack);
    throw new Error('Failed to save calculation results: ' + error.message);
  }
}

/**
 * getHistoricalResults - 過去の計算結果をスプレッドシートから取得
 * @param {string} ghCode - GHコード
 * @param {number} year - 年
 * @param {number} month - 月
 * @returns {Object} 過去の計算結果
 */
function getHistoricalResults(ghCode, year, month) {
  try {
    Logger.log('Getting historical results for ghCode: ' + ghCode + ', year: ' + year + ', month: ' + month);

    // テンプレートスプレッドシートIDを取得
    var spreadsheetId = getTemplateSpreadsheetId(ghCode);
    if (!spreadsheetId) {
      throw new Error('Template spreadsheet not found for: ' + ghCode);
    }

    // 年度シート名を決定（4月〜3月が年度）
    var fiscalYear = month >= 4 ? year : year - 1;
    var sheetName = fiscalYear + '年度';

    Logger.log('Opening spreadsheet: ' + spreadsheetId + ', sheet: ' + sheetName);

    // スプレッドシートを開く
    var ss = SpreadsheetApp.openById(spreadsheetId);
    var sheet = ss.getSheetByName(sheetName);

    if (!sheet) {
      throw new Error('Sheet not found: ' + sheetName);
    }

    // 対象月の列を計算（4月=C列, 5月=D列, ..., 3月=N列）
    var monthIndex = month >= 4 ? month - 4 : month + 8;
    var targetCol = 3 + monthIndex; // C列=3から始まる

    Logger.log('Target column index: ' + targetCol + ' (month index: ' + monthIndex + ')');

    // 行28-33: 区分別平均利用人数を取得
    var kubunOrder = ['1以下', '2', '3', '4', '5', '6'];
    var startRow = 28;
    var averageByKubun = {};

    for (var i = 0; i < kubunOrder.length; i++) {
      var kubun = kubunOrder[i];
      var cellRow = startRow + i;
      var avgText = sheet.getRange(cellRow, targetCol).getValue();
      var avgValue = 0;

      if (avgText) {
        avgValue = parseFloat(String(avgText)) || 0;
      }

      averageByKubun[kubun] = avgValue;
    }

    // 行34: 合計平均利用人数を取得
    var totalAverageText = sheet.getRange(34, targetCol).getValue();
    var totalAverage = 0;

    if (totalAverageText) {
      totalAverage = parseFloat(String(totalAverageText)) || 0;
    }

    Logger.log('Parsed average - total: ' + totalAverage + ', byKubun: ' + JSON.stringify(averageByKubun));

    // 行35: 世話人「XX.X(YY.Y)」形式をパース
    var sewaninText = sheet.getRange(35, targetCol).getValue();
    var sewaninTotal = 0;
    var sewaninKasan = 0;

    if (sewaninText) {
      var sewaninStr = String(sewaninText);
      var sewaninMatch = sewaninStr.match(/([\d.]+)\(([\d.]+)\)/);
      if (sewaninMatch) {
        sewaninTotal = parseFloat(sewaninMatch[1]) || 0;
        sewaninKasan = parseFloat(sewaninMatch[2]) || 0;
      }
    }

    Logger.log('Parsed sewanin: total=' + sewaninTotal + ', kasan=' + sewaninKasan);

    // 行36: 生活支援員「XX.X(YY.Y)」形式をパース
    var seikatsuText = sheet.getRange(36, targetCol).getValue();
    var seikatsuTotal = 0;
    var seikatsuKasan = 0;

    if (seikatsuText) {
      var seikatsuStr = String(seikatsuText);
      var seikatsuMatch = seikatsuStr.match(/([\d.]+)\(([\d.]+)\)/);
      if (seikatsuMatch) {
        seikatsuTotal = parseFloat(seikatsuMatch[1]) || 0;
        seikatsuKasan = parseFloat(seikatsuMatch[2]) || 0;
      }
    }

    Logger.log('Parsed seikatsu: total=' + seikatsuTotal + ', kasan=' + seikatsuKasan);

    // 行37: 加算時間合計
    var kasanTotal = sheet.getRange(37, targetCol).getValue() || 0;
    kasanTotal = parseFloat(kasanTotal) || 0;

    Logger.log('Parsed kasan total: ' + kasanTotal);

    // 月間配置時間の取得（行38-41）
    var monthlyStaffHours = null;

    // 行38: 平日の日数×8時間
    var totalMonthlyHours = sheet.getRange(38, targetCol).getValue() || 0;
    totalMonthlyHours = parseFloat(totalMonthlyHours) || 0;

    if (totalMonthlyHours > 0) {
      // 行39: 世話人の月の配置時間「XX(YY)」形式をパース
      var monthlySewaninText = sheet.getRange(39, targetCol).getValue();
      var monthlySewaninTotal = 0;
      var monthlySewaninKasan = 0;

      if (monthlySewaninText) {
        var monthlySewaninStr = String(monthlySewaninText);
        var monthlySewaninMatch = monthlySewaninStr.match(/([\d.]+)\(([\d.]+)\)/);
        if (monthlySewaninMatch) {
          monthlySewaninTotal = parseFloat(monthlySewaninMatch[1]) || 0;
          monthlySewaninKasan = parseFloat(monthlySewaninMatch[2]) || 0;
        }
      }

      // 行40: 生活支援員の月の配置時間「XX(YY)」形式をパース
      var monthlySeikatsuText = sheet.getRange(40, targetCol).getValue();
      var monthlySeikatsuTotal = 0;
      var monthlySeikatsuKasan = 0;

      if (monthlySeikatsuText) {
        var monthlySeikatsuStr = String(monthlySeikatsuText);
        var monthlySeikatsuMatch = monthlySeikatsuStr.match(/([\d.]+)\(([\d.]+)\)/);
        if (monthlySeikatsuMatch) {
          monthlySeikatsuTotal = parseFloat(monthlySeikatsuMatch[1]) || 0;
          monthlySeikatsuKasan = parseFloat(monthlySeikatsuMatch[2]) || 0;
        }
      }

      // 行41: 加算時間の月の配置時間
      var monthlyKasanTotal = sheet.getRange(41, targetCol).getValue() || 0;
      monthlyKasanTotal = parseFloat(monthlyKasanTotal) || 0;

      // 平日日数を逆算（totalMonthlyHours ÷ 8）
      var weekdaysInMonth = Math.round(totalMonthlyHours / 8);

      monthlyStaffHours = {
        totalMonthlyHours: totalMonthlyHours,
        weekdaysInMonth: weekdaysInMonth,
        sewanin: monthlySewaninTotal,
        sewaninKasan: monthlySewaninKasan,
        seikatsu: monthlySeikatsuTotal,
        seikatsuKasan: monthlySeikatsuKasan,
        kasanTotal: monthlyKasanTotal
      };

      Logger.log('Parsed monthly staff hours: ' + JSON.stringify(monthlyStaffHours));
    }

    // 行42: 計算パターン情報を取得
    var calculationPattern = sheet.getRange(42, targetCol).getValue() || '';
    calculationPattern = String(calculationPattern).trim();
    Logger.log('Parsed calculation pattern: ' + calculationPattern);

    // データが存在しない場合はnullを返す
    if (sewaninTotal === 0 && seikatsuTotal === 0 && kasanTotal === 0) {
      Logger.log('No historical data found for this month');
      return null;
    }

    var result = {
      ghCode: ghCode,
      targetMonth: year + '-' + String(month).padStart(2, '0'),
      average: {
        byKubun: averageByKubun,
        total: totalAverage
      },
      sewanin: {
        total: sewaninTotal,
        kasan: sewaninKasan
      },
      seikatsu: {
        total: seikatsuTotal,
        kasan: seikatsuKasan
      },
      kasanTotal: kasanTotal,
      monthlyStaffHours: monthlyStaffHours,
      calculationPattern: calculationPattern || null
    };

    Logger.log('Historical results: ' + JSON.stringify(result));
    return result;

  } catch (error) {
    Logger.log('Error in getHistoricalResults: ' + error.message);
    Logger.log(error.stack);
    throw new Error('Failed to get historical results: ' + error.message);
  }
}
