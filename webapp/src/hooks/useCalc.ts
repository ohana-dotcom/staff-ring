import { useQuery } from '@tanstack/react-query';
import { apiClient } from '../lib/api';

export function useCalc(ghId: string | null, year: number, month: number) {
  return useQuery({
    queryKey: ['calc', ghId, year, month],
    queryFn: () => {
      if (!ghId) throw new Error('GH IDが選択されていません');
      return apiClient.fetchCalc(ghId, year, month);
    },
    enabled: !!ghId, // ghIdが選択されている場合のみクエリ実行
    staleTime: 1 * 60 * 1000, // 1分間キャッシュ
  });
}
