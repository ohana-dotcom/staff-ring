import type { GhMetaResponse, CalcResponse } from '../types/api';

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

  async fetchGhMeta(): Promise<GhMetaResponse> {
    if (!this.baseUrl) {
      throw new Error(
        'API設定エラー: VITE_API_BASE_URL環境変数が設定されていません。\n' +
        'Vercelダッシュボードで環境変数を設定し、再デプロイしてください。'
      );
    }

    const url = `${this.baseUrl}?route=api/ghMeta`;
    const response = await fetch(url);

    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }

    const rawData = await response.json();

    // APIレスポンスをフロントエンドの型に変換
    const transformedData: GhMetaResponse = {
      spreadsheetUrl: rawData.spreadsheetUrl,
      spreadsheetName: rawData.spreadsheetName,
      facilities: rawData.facilities.map((facility: any) => ({
        id: facility.ghCode,
        name: facility.displayName,
        url: facility.url || '',
        openingDate: facility.units?.[0]?.openingDate || '',
        capacity: facility.units?.reduce((sum: number, unit: any) => sum + (unit.capacity || 0), 0) || 0,
        roomNumbers: facility.units?.flatMap((unit: any) => unit.roomNumbers || []) || [],
        units: facility.units?.map((unit: any) => ({
          name: unit.name,
          unitName: unit.name,
          openingDate: unit.openingDate,
          capacity: unit.capacity,
          roomNumbers: unit.roomNumbers || []
        })) || []
      }))
    };

    return transformedData;
  }

  async fetchCalc(ghId: string, year: number, month: number): Promise<CalcResponse> {
    if (!this.baseUrl) {
      throw new Error(
        'API設定エラー: VITE_API_BASE_URL環境変数が設定されていません。\n' +
        'Vercelダッシュボードで環境変数を設定し、再デプロイしてください。'
      );
    }

    const url = `${this.baseUrl}?route=api/calc&ghId=${ghId}&year=${year}&month=${month}`;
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
}

export const apiClient = new ApiClient();
