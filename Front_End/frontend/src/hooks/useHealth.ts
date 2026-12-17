import { useQuery } from '@tanstack/react-query'
import { healthService } from '@/services/apiClient'

export const HEALTH_QUERY_KEY = ['backend-health'] as const

export function useHealth() {
  return useQuery({
    queryKey: HEALTH_QUERY_KEY,
    queryFn: () => healthService.check(),
    retry: 1,
    refetchInterval: 30_000,
  })
}
