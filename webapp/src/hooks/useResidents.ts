import { useQuery } from '@tanstack/react-query';

const API_BASE = import.meta.env.VITE_API_BASE_URL;

interface ResidentRow {
  room: string;
  name: string;
  kubun: string;
  change: string;
  days: string;
}

interface ResidentsResponse {
  ghId: string;
  targetMonth: string;
  prevMonthDays: number;
  residents: ResidentRow[];
}

export function useResidents(ghId: string, year: number, month: number) {
  return useQuery({
    queryKey: ['residents', ghId, year, month],
    queryFn: async (): Promise<ResidentsResponse> => {
      const url = `${API_BASE}?route=api/residents&ghId=${ghId}&year=${year}&month=${month}`;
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
