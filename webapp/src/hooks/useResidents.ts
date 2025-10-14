import { useQuery } from '@tanstack/react-query';
import { mockResidents } from '../mocks/mockData';

const API_BASE = import.meta.env.VITE_API_BASE_URL;
const USE_MOCK = import.meta.env.VITE_USE_MOCK === 'true';

interface ResidentRow {
  unitName: string;
  room: string;
  name: string;
  kubun: string;
  change: string;
  days: string;
}

interface ResidentsResponse {
  ghCode: string;
  targetMonth: string;
  prevMonthDays: number;
  residents: ResidentRow[];
}

export function useResidents(ghId: string, year: number, month: number) {
  return useQuery({
    queryKey: ['residents', ghId, year, month],
    queryFn: async (): Promise<ResidentsResponse> => {
      if (USE_MOCK) {
        // モックデータを使用
        await new Promise(resolve => setTimeout(resolve, 500));
        return mockResidents;
      }

      if (!API_BASE) {
        throw new Error(
          'API設定エラー: VITE_API_BASE_URL環境変数が設定されていません。\n' +
          'Vercelダッシュボードで環境変数を設定し、再デプロイしてください。'
        );
      }

      const url = `${API_BASE}?route=api/residents&ghCode=${ghId}&year=${year}&month=${month}`;
      const response = await fetch(url);

      if (!response.ok) {
        throw new Error('利用者データの取得に失敗しました');
      }

      const data = await response.json();

      if (data.error) {
        throw new Error(data.message || data.error);
      }

      return data;
    },
    enabled: !!ghId && !!year && !!month,
    staleTime: 5 * 60 * 1000, // 5分間キャッシュ
  });
}
