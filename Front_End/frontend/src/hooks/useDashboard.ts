import { useQuery } from '@tanstack/react-query'
import { dashboardService } from '@/services/dashboardService'
import { useWebSocketStatus } from '@/hooks/useRealtimeSync'

export const DASHBOARD_STATS_QUERY_KEY = ['dashboard-stats'] as const
export const AI_ANALYTICS_QUERY_KEY = ['ai-analytics'] as const

export function useDashboardStats() {
  const wsState = useWebSocketStatus()
  return useQuery({
    queryKey: DASHBOARD_STATS_QUERY_KEY,
    queryFn: () => dashboardService.getStats(),
    refetchInterval: wsState === 'CONNECTED' ? false : 15_000,
  })
}

export function useAIAnalytics() {
  const wsState = useWebSocketStatus()
  return useQuery({
    queryKey: AI_ANALYTICS_QUERY_KEY,
    queryFn: () => dashboardService.getAnalytics(),
    refetchInterval: wsState === 'CONNECTED' ? false : 15_000,
  })
}
