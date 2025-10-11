import { useQuery } from '@tanstack/react-query';
import { apiClient } from '../lib/api';
import { mockGhMeta } from '../mocks/mockData';

const USE_MOCK = import.meta.env.VITE_USE_MOCK === 'true';

export function useGhMeta() {
  return useQuery({
    queryKey: ['ghMeta'],
    queryFn: async () => {
      if (USE_MOCK) {
        // モックデータを使用
        await new Promise(resolve => setTimeout(resolve, 300)); // ローディング状態を確認できるように遅延
        return mockGhMeta;
      }
      return apiClient.fetchGhMeta();
    },
    staleTime: 5 * 60 * 1000, // 5分間キャッシュ
  });
}
