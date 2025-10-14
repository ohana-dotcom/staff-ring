// 開発用モックデータ

export const mockGhMeta = {
  spreadsheetUrl: 'https://docs.google.com/spreadsheets/d/1234567890abcdef/edit',
  spreadsheetName: '人員配置計算シート（2025年度）',
  facilities: [
    {
      id: 'gh001',
      name: 'ONE GROUP HOME 第1施設',
      url: 'https://example.com/gh001',
      openingDate: '2020年4月1日',
      capacity: 10,
      roomNumbers: ['101', '102', '103', '104', '105'],
      units: [
        {
          name: 'Aユニット',
          unitName: 'Aユニット',
          openingDate: '2020-04-01',
          capacity: 10,
          roomNumbers: ['101', '102', '103', '104', '105', '106', '107', '108', '109', '110']
        },
        {
          name: 'Bユニット',
          unitName: 'Bユニット',
          openingDate: '2020-04-01',
          capacity: 8,
          roomNumbers: ['201', '202', '203', '204', '205', '206', '207', '208']
        }
      ]
    },
    {
      id: 'gh002',
      name: 'ONE GROUP HOME 第2施設',
      url: 'https://example.com/gh002',
      openingDate: '2021年10月1日',
      capacity: 6,
      roomNumbers: ['301', '302', '303'],
      units: [
        {
          name: 'Cユニット',
          unitName: 'Cユニット',
          openingDate: '2021-10-01',
          capacity: 6,
          roomNumbers: ['301', '302', '303', '304', '305', '306']
        }
      ]
    },
    {
      id: 'gh003',
      name: 'ONE GROUP HOME 第3施設',
      url: 'https://example.com/gh003',
      openingDate: '2022年4月1日',
      capacity: 12,
      roomNumbers: ['401', '402', '403'],
      units: [
        {
          name: 'Dユニット',
          unitName: 'Dユニット',
          openingDate: '2022-04-01',
          capacity: 12,
          roomNumbers: ['401', '402', '403', '404', '405', '406', '407', '408', '409', '410', '411', '412']
        }
      ]
    }
  ]
};

export const mockResidents = {
  ghCode: 'gh001',
  targetMonth: '2025年10月',
  prevMonthDays: 30,
  residents: [
    { unitName: 'Aユニット', room: '101', name: '山田 太郎', kubun: '4', change: '', days: '30' },
    { unitName: 'Aユニット', room: '102', name: '佐藤 花子', kubun: '5', change: '', days: '30' },
    { unitName: 'Aユニット', room: '103', name: '鈴木 一郎', kubun: '3', change: '15', days: '15' },
    { unitName: 'Aユニット', room: '103', name: '鈴木 一郎', kubun: '4', change: '', days: '15' },
    { unitName: 'Aユニット', room: '104', name: '田中 次郎', kubun: '6', change: '', days: '28' },
    { unitName: 'Aユニット', room: '105', name: '伊藤 美咲', kubun: '2', change: '', days: '30' },
    { unitName: 'Bユニット', room: '106', name: '渡辺 健太', kubun: '4', change: '', days: '25' },
    { unitName: 'Bユニット', room: '107', name: '中村 さくら', kubun: '5', change: '', days: '30' },
    { unitName: 'Bユニット', room: '108', name: '小林 大輔', kubun: '3', change: '', days: '30' },
  ]
};

export const mockCalcResult = {
  ghId: 'gh001',
  targetMonth: '2025年10月',
  kubunTotals: {
    '1以下': 0,
    '2': 30,
    '3': 45,
    '4': 70,
    '5': 60,
    '6': 28
  },
  average: {
    byKubun: {
      '1以下': 0,
      '2': 1.0,
      '3': 1.5,
      '4': 2.33,
      '5': 2.0,
      '6': 0.93
    },
    total: 7.76
  },
  staffHours: {
    sewanin: 51.73,
    seikatsu: 45.33,
    kasanTotal: 25.87,
    kasanAllocation: {
      sewanin: 12.93,
      seikatsu: 12.94,
      status: 'OK'
    }
  }
};
