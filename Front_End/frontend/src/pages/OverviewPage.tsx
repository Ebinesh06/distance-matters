import { useNavigate } from 'react-router-dom'
import { AlertTriangle, ArrowUpRight, RefreshCw } from 'lucide-react'
import { useShipments } from '@/hooks/useShipments'
import { useSuppliers } from '@/hooks/useSuppliers'
import { useAIAnalytics, useDashboardStats } from '@/hooks/useDashboard'
import { useHealth } from '@/hooks/useHealth'
import { MagneticButton } from '@/components/ui/MagneticButton'
import { ActivityTicker } from '@/components/ui/ActivityTicker'
import { StatusBadge } from '@/components/ui/StatusBadge'
import { Skeleton } from '@/components/ui/Skeleton'
import { IsometricWarehouseHero } from '@/components/dashboard/IsometricWarehouseHero'
import { LogisticsShowcase } from '@/components/dashboard/LogisticsShowcase'
import { ActivityChart } from '@/components/dashboard/ActivityChart'
import { StatusDistributionChart } from '@/components/dashboard/StatusDistributionChart'
import { formatDateTime } from '@/lib/utils'

export function OverviewPage() {
  const navigate = useNavigate()
  const healthQuery = useHealth()
  const {
    data: shipments = [],
    isLoading,
    isError: shipmentsError,
    error: shipmentsErrObj,
    refetch: refetchShipments,
  } = useShipments()
  const { data: suppliers = [] } = useSuppliers()
  const { data: dashboardStats } = useDashboardStats()
  const analyticsQuery = useAIAnalytics()

  if (isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-[100svh] w-full" />
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-3 gap-6">
          <Skeleton className="h-72 lg:col-span-2" />
          <Skeleton className="h-72" />
        </div>
      </div>
    )
  }

  return (
    <div className="w-full">
      <IsometricWarehouseHero
        shipments={shipments}
        suppliers={suppliers}
        dashboardStats={dashboardStats}
        backendConnected={healthQuery.isSuccess && healthQuery.data?.status === 'ok'}
      />

      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-6">
        <ActivityTicker />
      </div>

      <LogisticsShowcase />

      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
        {shipmentsError && (
          <div className="rounded-xl p-4 bg-[#F47732]/10 border border-[#F47732]/30 flex items-center justify-between gap-4">
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="w-4 h-4 text-[#F47732] mt-0.5 shrink-0" />
              <div>
                <p className="text-xs font-semibold text-[#202630]">
                  Failed to load shipments from backend
                </p>
                <p className="text-xs text-[#66717E] mt-0.5">
                  {shipmentsErrObj instanceof Error
                    ? shipmentsErrObj.message
                    : 'Backend request failed.'}
                </p>
              </div>
            </div>
            <MagneticButton
              variant="secondary"
              size="xs"
              onClick={() => refetchShipments()}
            >
              <RefreshCw className="w-3 h-3" />
              Retry
            </MagneticButton>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-8">
            <ActivityChart
              dailyTrends={analyticsQuery.data?.daily_trends}
              isLoading={analyticsQuery.isLoading}
              errorMessage={
                analyticsQuery.isError && analyticsQuery.error instanceof Error
                  ? analyticsQuery.error.message
                  : null
              }
            />
          </div>
          <div className="lg:col-span-4">
            <StatusDistributionChart
              shipments={shipments}
              statusDistribution={analyticsQuery.data?.status_distribution}
            />
          </div>
        </div>

        <div className="surface-card rounded-2xl p-5 overflow-hidden">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-sm font-semibold text-[#202630]">
                Recent Shipment Records
              </h3>
              <p className="text-xs text-[#66717E]">
                Live shipment records from SQLite ({dashboardStats?.total_shipments ?? shipments.length} total)
              </p>
            </div>
            <MagneticButton
              variant="ghost"
              size="xs"
              onClick={() => navigate('/shipments')}
            >
              View all <ArrowUpRight className="w-3.5 h-3.5" />
            </MagneticButton>
          </div>

          {shipments.length === 0 ? (
            <div className="py-10 text-center text-xs text-[#66717E]">
              No shipments found in the database.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#E4E8EC] text-[11px] font-mono uppercase text-[#66717E]">
                    <th className="py-2.5 pr-4">ID</th>
                    <th className="py-2.5 pr-4">Product</th>
                    <th className="py-2.5 pr-4 hidden sm:table-cell">Supplier</th>
                    <th className="py-2.5 pr-4 hidden md:table-cell">Destination</th>
                    <th className="py-2.5 pr-4">Status</th>
                    <th className="py-2.5 text-right">Expected Delivery</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E4E8EC] text-xs">
                  {shipments.slice(0, 6).map((s) => (
                    <tr
                      key={s.id}
                      onClick={() => navigate(`/shipments/${s.id}`)}
                      data-cursor-label="VIEW"
                      className="hover:bg-[#F3F5F7] transition-colors cursor-pointer"
                    >
                      <td className="py-3 pr-4 font-mono font-semibold text-[#F47732] whitespace-nowrap">
                        {s.id}
                      </td>
                      <td className="py-3 pr-4 text-[#202630] font-medium max-w-[200px] truncate">
                        {s.product}
                      </td>
                      <td className="py-3 pr-4 text-[#66717E] hidden sm:table-cell truncate max-w-[160px]">
                        {s.supplierName}
                      </td>
                      <td className="py-3 pr-4 text-[#66717E] hidden md:table-cell truncate max-w-[180px]">
                        {s.destination}
                      </td>
                      <td className="py-3 pr-4">
                        <StatusBadge status={s.status} />
                      </td>
                      <td className="py-3 text-right font-mono text-[#66717E] whitespace-nowrap">
                        {formatDateTime(s.expectedDelivery)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
