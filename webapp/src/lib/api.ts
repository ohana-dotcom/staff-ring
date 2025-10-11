import type { GhMetaResponse, CalcResponse } from '../types/api';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || '';

export class ApiClient {
  private baseUrl: string;

  constructor(baseUrl: string = API_BASE_URL) {
    this.baseUrl = baseUrl;
  }

  async fetchGhMeta(): Promise<GhMetaResponse> {
    const url = `${this.baseUrl}?route=api/ghMeta`;
    const response = await fetch(url);

    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }

    return response.json();
  }

  async fetchCalc(ghId: string, year: number, month: number): Promise<CalcResponse> {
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
