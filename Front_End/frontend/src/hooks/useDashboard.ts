import { useQuery } from '@tanstack/react-query'
import { dashboardService } from '@/services/dashboardService'

export const DASHBOARD_STATS_QUERY_KEY = ['dashboard-stats'] as const
export const AI_ANALYTICS_QUERY_KEY = ['ai-analytics'] as const

export function useDashboardStats() {
  return useQuery({
    queryKey: DASHBOARD_STATS_QUERY_KEY,
    queryFn: () => dashboardService.getStats(),
  })
}

export function useAIAnalytics() {
  return useQuery({
    queryKey: AI_ANALYTICS_QUERY_KEY,
    queryFn: () => dashboardService.getAnalytics(),
  })
}
