import type { GhMetaResponse, CalcResponse, HistoricalResult } from '../types/api';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || '';

export class ApiClient {
  private baseUrl: string;

  constructor(baseUrl: string = API_BASE_URL) {
    this.baseUrl = baseUrl;

    // 環境変数が設定されているか確認
    if (!this.baseUrl) {
      console.error('VITE_API_BASE_URL が設定されていません。Vercel の環境変数を確認してください。');
    }
  }

  async fetchGhMeta(year: number, month: number): Promise<GhMetaResponse> {
    if (!this.baseUrl) {
      throw new Error(
        'API設定エラー: VITE_API_BASE_URL環境変数が設定されていません。\n' +
        'Vercelダッシュボードで環境変数を設定し、再デプロイしてください。'
      );
    }

    const url = `${this.baseUrl}?route=api/ghMeta&year=${year}&month=${month}`;
    const response = await fetch(url);

    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }

    const rawData = await response.json();

    // GASから返されるデータ構造: {facilities: [{ghCode, displayName, units: [...]}], shiftScheduleUrl: "..."}
    // フロントエンドが期待する構造: {facilities: [{id, name, displayName, openingDate, capacity, roomNumbers, units}]}
    const transformedData: GhMetaResponse = {
      spreadsheetUrl: rawData.spreadsheetUrl,
      spreadsheetName: rawData.spreadsheetName,
      shiftScheduleUrl: rawData.shiftScheduleUrl,
      facilities: rawData.facilities.map((facility: any) => {
        // メインユニット（isAdditional: false）の情報を取得
        const mainUnit = facility.units?.find((u: any) => !u.isAdditional) || facility.units?.[0];

        return {
          id: facility.ghCode,
          name: facility.displayName,
          displayName: facility.displayName, // displayNameも明示的に保持
          url: facility.url || '',
          openingDate: mainUnit?.openingDate || '',
          capacity: mainUnit?.capacity || 0,
          roomNumbers: mainUnit?.roomNumbers || [],
          units: facility.units?.map((u: any) => ({
            name: u.name,
            unitName: u.name, // 完全なユニット名を保持（例: "ONE GROUP HOME 西成（追加）"）
            openingDate: u.openingDate,
            capacity: u.capacity,
            roomNumbers: u.roomNumbers || [],
            isAdditional: u.isAdditional,
            additionalNumber: u.additionalNumber,
            eventType: u.eventType || '', // イベント種別（減少時のみ「減少」）
            decreaseEventDate: u.decreaseEventDate || null, // 減少イベントの日付（減少済みの場合）
            hasFutureDecrease: u.hasFutureDecrease || false, // 将来の減少予定あり
            futureDecreaseDate: u.futureDecreaseDate || null, // 将来の減少発効日
            capacityBeforeDecrease: u.capacityBeforeDecrease || null, // 減少前の定員
            roomNumbersBeforeDecrease: u.roomNumbersBeforeDecrease || null // 減少前の部屋番号
          })) || []
        };
      })
    };

    return transformedData;
  }

  async fetchResidents(ghCode: string, year: number, month: number): Promise<{
    ghCode: string;
    targetMonth: string;
    prevMonthDays: number;
    residents: Array<{
      unitName: string;
      room: string;
      name: string;
      kubun: string;
      change: string;
      days: string;
    }>;
  }> {
    if (!this.baseUrl) {
      throw new Error(
        'API設定エラー: VITE_API_BASE_URL環境変数が設定されていません。\n' +
        'Vercelダッシュボードで環境変数を設定し、再デプロイしてください。'
      );
    }

    const url = `${this.baseUrl}?route=api/residents&ghCode=${ghCode}&year=${year}&month=${month}`;
    const response = await fetch(url);

    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }

    const data = await response.json();

    if (data.error) {
      throw new Error(data.message || data.error);
    }

    return data;
  }

  async fetchCalc(
    ghCode: string,
    year: number,
    month: number,
    inputRows?: Array<{
      unitName: string;
      room: string;
      residentName: string;
      kubun: string;
      days: number;
      changeDate: string;
    }>
  ): Promise<CalcResponse> {
    if (!this.baseUrl) {
      throw new Error(
        'API設定エラー: VITE_API_BASE_URL環境変数が設定されていません。\n' +
        'Vercelダッシュボードで環境変数を設定し、再デプロイしてください。'
      );
    }

    const url = `${this.baseUrl}?route=api/calc`;
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'text/plain;charset=utf-8',
      },
      body: JSON.stringify({
        ghCode,
        year,
        month,
        inputRows: inputRows || []
      })
    });

    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }

    const data = await response.json();

    if (data.error) {
      throw new Error(data.message || data.error);
    }

    return data;
  }

  async saveResults(params: {
    ghId: string;
    targetYear: number;
    targetMonth: number;
    results: {
      average: {
        byKubun: {
          '1以下': number;
          '2': number;
          '3': number;
          '4': number;
          '5': number;
          '6': number;
        };
        total: number;
      };
      staffHours: {
        sewanin: number;
        seikatsu: number;
        kasanTotal: number;
      };
      allocation?: {
        sewanin: number;
        seikatsu: number;
      };
    };
  }): Promise<{ success: boolean; spreadsheetId: string; sheetName: string; savedAt: string }> {
    if (!this.baseUrl) {
      throw new Error(
        'API設定エラー: VITE_API_BASE_URL環境変数が設定されていません。\n' +
        'Vercelダッシュボードで環境変数を設定し、再デプロイしてください。'
      );
    }

    const url = `${this.baseUrl}?route=api/saveResults&ghId=${params.ghId}&targetYear=${params.targetYear}&targetMonth=${params.targetMonth}&results=${encodeURIComponent(JSON.stringify(params.results))}`;
    const response = await fetch(url);

    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }

    const data = await response.json();

    if (data.error) {
      throw new Error(data.message || data.error);
    }

    return data;
  }

  async saveCalculationResults(params: {
    ghId: string;
    targetYear: number;
    targetMonth: number;
    results: {
      average: {
        byKubun: {
          '1以下': number;
          '2': number;
          '3': number;
          '4': number;
          '5': number;
          '6': number;
        };
        total: number;
      };
      staffHours: {
        sewanin: number;
        seikatsu: number;
        kasanTotal: number;
      };
      allocation: {
        sewanin: number;
        seikatsu: number;
      };
      monthlyStaffHours?: {
        weekdaysInMonth: number;
        totalMonthlyHours: number;
        sewanin: number;
        seikatsu: number;
        kasanTotal: number;
        sewaninKasan: number;
        seikatsuKasan: number;
      };
    };
  }): Promise<{ success: boolean; spreadsheetId: string; sheetName: string; savedAt: string }> {
    if (!this.baseUrl) {
      throw new Error(
        'API設定エラー: VITE_API_BASE_URL環境変数が設定されていません。\n' +
        'Vercelダッシュボードで環境変数を設定し、再デプロイしてください。'
      );
    }

    const url = `${this.baseUrl}?route=api/saveCalculationResults&ghId=${params.ghId}&targetYear=${params.targetYear}&targetMonth=${params.targetMonth}&results=${encodeURIComponent(JSON.stringify(params.results))}`;
    const response = await fetch(url);

    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }

    const data = await response.json();

    if (data.error) {
      throw new Error(data.message || data.error);
    }

    return data;
  }

  async fetchHistoricalResults(ghCode: string, year: number, month: number): Promise<HistoricalResult> {
    if (!this.baseUrl) {
      throw new Error(
        'API設定エラー: VITE_API_BASE_URL環境変数が設定されていません。\n' +
        'Vercelダッシュボードで環境変数を設定し、再デプロイしてください。'
      );
    }

    const url = `${this.baseUrl}?route=api/historicalResults&ghCode=${ghCode}&year=${year}&month=${month}`;
    const response = await fetch(url);

    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }

    const data = await response.json();

    if (data.error) {
      throw new Error(data.message || data.error);
    }

    return data;
  }
}

export const apiClient = new ApiClient();
