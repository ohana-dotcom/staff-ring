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
}

export const apiClient = new ApiClient();
