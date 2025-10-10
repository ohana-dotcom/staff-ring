import { useQuery } from '@tanstack/react-query';
import { apiClient } from '../lib/api';

export function useGhMeta() {
  return useQuery({
    queryKey: ['ghMeta'],
    queryFn: () => apiClient.fetchGhMeta(),
    staleTime: 5 * 60 * 1000, // 5分間キャッシュ
  });
}
