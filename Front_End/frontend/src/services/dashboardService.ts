import { apiRequest } from '@/services/apiClient'
import type { BackendAIAnalytics, BackendDashboardStats } from '@/types'

export const dashboardService = {
  getStats(): Promise<BackendDashboardStats> {
    return apiRequest<BackendDashboardStats>('/api/dashboard/stats')
  },

  getAnalytics(): Promise<BackendAIAnalytics> {
    return apiRequest<BackendAIAnalytics>('/ai/analytics')
  },
}
