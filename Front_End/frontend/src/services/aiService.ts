import { apiRequest } from '@/services/apiClient'
import { dashboardService } from '@/services/dashboardService'
import type {
  AIInsight,
  BackendHighRiskShipmentsResponse,
  ChatMessage,
  Shipment,
  Supplier,
} from '@/types'

export const aiService = {
  async getInsights(): Promise<AIInsight[]> {
    const [analytics, highRisk] = await Promise.all([
      dashboardService.getAnalytics(),
      apiRequest<BackendHighRiskShipmentsResponse>(
        '/ai/high-risk-shipments'
      ),
    ])

    const generatedAt = new Date().toISOString()
    const insights: AIInsight[] = []

    if (highRisk.count > 0) {
      insights.push({
        id: `ANALYTICS-HIGH-RISK-${highRisk.count}`,
        title: `${highRisk.count} active high-risk shipment${highRisk.count === 1 ? '' : 's'}`,
        summary:
          'The backend flagged active shipments using persisted delay probability and risk fields.',
        severity: 'CRITICAL',
        category: 'DELAY_RISK',
        relatedShipmentIds: highRisk.items.map((item) => item.shipment_id),
        recommendation:
          'Review the flagged shipment timelines and update operational actions.',
        confidence: 1,
        generatedAt,
      })
    }

    if (analytics.delayed_shipments > 0) {
      insights.push({
        id: `ANALYTICS-DELAYED-${analytics.delayed_shipments}`,
        title: `${analytics.delayed_shipments} shipment${analytics.delayed_shipments === 1 ? '' : 's'} currently delayed`,
        summary:
          'Delay counts are calculated from persisted shipment statuses.',
        severity: 'WARNING',
        category: 'DELAY_RISK',
        recommendation:
          'Open the shipment list and review delayed records before dispatch decisions.',
        confidence: 1,
        generatedAt,
      })
    }

    if (analytics.on_time_delivery_rate !== null) {
      insights.push({
        id: 'ANALYTICS-ON-TIME',
        title: `On-time delivery rate: ${analytics.on_time_delivery_rate}%`,
        summary:
          'Calculated from completed shipments with actual and expected delivery timestamps.',
        severity: 'INFO',
        category: 'SUPPLIER_PERFORMANCE',
        recommendation:
          'Use supplier performance metrics to compare reliability.',
        confidence: 1,
        generatedAt,
      })
    }

    return insights
  },

  async askAssistant(
    query: string,
    shipments: Shipment[],
    suppliers: Supplier[]
  ): Promise<ChatMessage> {
    const q = query.toLowerCase()
    const idMatch = query.match(/KM-\d+/i)

    if (idMatch) {
      const targetId = idMatch[0].toUpperCase()
      const found = shipments.find((shipment) => shipment.id === targetId)
      if (found) {
        const probability =
          found.delayProbability !== null &&
          found.delayProbability !== undefined
            ? `${Math.round(found.delayProbability * 100)}%`
            : 'not available'
        return {
          id: `MSG-${Date.now()}`,
          role: 'assistant',
          timestamp: new Date().toISOString(),
          content:
            `Backend shipment data for **${found.id}**: ${found.status.replaceAll('_', ' ')}, ` +
            `${found.product}, from ${found.supplierName} to ${found.destination}. ` +
            `Persisted delay probability: ${probability}. ` +
            'Shipment-delay prediction is unavailable unless a trained model endpoint is connected.',
          recommendations: [
            {
              title: `Inspect ${found.id}`,
              detail: 'View the persisted shipment timeline.',
              actionLabel: 'Open Shipment Details',
              targetPath: `/shipments/${found.id}`,
            },
          ],
        }
      }
    }

    if (q.includes('supplier') || q.includes('reliability')) {
      const sorted = [...suppliers].sort(
        (a, b) =>
          (b.onTimeDeliveryRate ?? -1) - (a.onTimeDeliveryRate ?? -1)
      )
      const top = sorted[0]
      const ranking = sorted
        .slice(0, 3)
        .map(
          (supplier, index) =>
            `${index + 1}. **${supplier.name}** — ${supplier.onTimeDeliveryRate ?? 'N/A'}% on-time, ` +
            `${supplier.reliabilityScore ?? 'N/A'}/100 reliability`
        )
        .join('\n')

      return {
        id: `MSG-${Date.now()}`,
        role: 'assistant',
        timestamp: new Date().toISOString(),
        content:
          `Backend supplier performance: **${top?.name ?? 'No supplier'}** is the highest-ranked available supplier. ` +
          `\n\n${ranking}`,
        recommendations: [
          {
            title: 'Open Supplier Network',
            detail: 'Review persisted supplier performance metrics.',
            actionLabel: 'Open Suppliers',
            targetPath: '/suppliers',
          },
        ],
      }
    }

    const delayed = shipments.filter((shipment) => shipment.status === 'DELAYED')
    const highRisk = shipments.filter(
      (shipment) =>
        shipment.delayProbability !== null &&
        shipment.delayProbability !== undefined &&
        shipment.delayProbability >= 0.7
    )

    return {
      id: `MSG-${Date.now()}`,
      role: 'assistant',
      timestamp: new Date().toISOString(),
      content:
        `Backend status summary: **${shipments.length}** shipments tracked, ` +
        `**${delayed.length}** currently delayed, and **${highRisk.length}** with persisted high-risk probability. ` +
        'Shipment-delay prediction is unavailable until a trained model endpoint is connected.',
      recommendations: [
        {
          title: 'Open Shipments',
          detail: 'Review persisted shipment statuses and timelines.',
          actionLabel: 'Open Shipments',
          targetPath: '/shipments',
        },
      ],
    }
  },
}
