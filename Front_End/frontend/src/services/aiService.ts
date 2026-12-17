import { INITIAL_AI_INSIGHTS } from '@/data/mockData'
import type { AIInsight, ChatMessage, Shipment, Supplier } from '@/types'

export const aiService = {
  async getInsights(): Promise<AIInsight[]> {
    return INITIAL_AI_INSIGHTS
  },

  async askAssistant(
    query: string,
    shipments: Shipment[],
    suppliers: Supplier[]
  ): Promise<ChatMessage> {
    // Simulated RAG + Agentic AI response using current client-side state.
    // Ready to swap with FastAPI /api/v1/ai/query endpoint.
    const q = query.toLowerCase()
    const delayed = shipments.filter((s) => s.status === 'DELAYED')
    const critical = shipments.filter((s) => s.status === 'DELAYED')
    const topSupplier = [...suppliers].sort(
      (a, b) => (b.onTimeDeliveryRate ?? -1) - (a.onTimeDeliveryRate ?? -1)
    )[0]

    // Check if user asked about a specific shipment ID like KM-1024
    const idMatch = query.match(/KM-\d+/i)
    if (idMatch) {
      const targetId = idMatch[0].toUpperCase()
      const found = shipments.find((s) => s.id === targetId)
      if (found) {
        const reason =
          found.delayReason ||
          (found.status === 'DELAYED'
            ? 'Route congestion and telemetry exception detected.'
            : `Shipment is currently ${found.status.replaceAll('_', ' ')} with ${found.progress}% progress.`)

        return {
          id: `MSG-${Date.now()}`,
          role: 'assistant',
          timestamp: new Date().toISOString(),
          isSimulated: true,
          content: `[SIMULATED RAG ANALYSIS] Shipment **${found.id}** (${found.product}) from **${found.supplierName}** is currently **${found.status.replaceAll('_', ' ')}**.\n\n**Root Cause / Telemetry:** ${reason}\n\n**Destination:** ${found.destination}.`,
          recommendations: [
            {
              title: `Inspect ${found.id} Timeline`,
              detail: `View full chain-of-custody events and update dispatch status.`,
              actionLabel: 'Open Shipment Details',
              targetPath: `/shipments/${found.id}`,
            },
          ],
        }
      }
    }

    if (q.includes('risk') || q.includes('delay') || q.includes('attention')) {
      const listText =
        delayed.length > 0
          ? delayed
              .map(
                (s) =>
                  `• **${s.id}** (${s.product}) — ${s.delayReason || 'Delayed in transit'}`
              )
              .join('\n')
          : 'No shipments are currently flagged as delayed.'

      return {
        id: `MSG-${Date.now()}`,
        role: 'assistant',
        timestamp: new Date().toISOString(),
        isSimulated: true,
        content: `[SIMULATED AI BRIEFING] I found **${delayed.length} delayed** and **${critical.length} high-priority/at-risk** shipments across your active network:\n\n${listText}`,
        recommendations: delayed.slice(0, 2).map((s) => ({
          title: `Action Required: ${s.id}`,
          detail: `${s.destination} is awaiting ${s.quantity} units. Notify store or update ETA.`,
          actionLabel: `Track ${s.id}`,
          targetPath: `/shipments/${s.id}`,
        })),
      }
    }

    if (q.includes('supplier') || q.includes('reliability') || q.includes('best')) {
      const sorted = [...suppliers].sort(
        (a, b) => (b.onTimeDeliveryRate ?? -1) - (a.onTimeDeliveryRate ?? -1)
      )
      const ranking = sorted
        .slice(0, 3)
        .map(
          (sup, i) =>
            `${i + 1}. **${sup.name}** — ${sup.onTimeDeliveryRate ?? 'N/A'}% on-time (${sup.reliabilityScore ?? 'N/A'}/100 reliability)`
        )
        .join('\n')

      return {
        id: `MSG-${Date.now()}`,
        role: 'assistant',
        timestamp: new Date().toISOString(),
        isSimulated: true,
        content: `[SIMULATED SUPPLIER BENCHMARK] **${topSupplier?.name ?? 'Top Supplier'}** currently leads your supplier network with a **${topSupplier?.onTimeDeliveryRate ?? 'N/A'}%** on-time delivery rate across ${topSupplier?.totalShipments ?? 0} shipments.\n\n**Top 3 Suppliers:**\n${ranking}`,
        recommendations: [
          {
            title: 'Compare All Suppliers',
            detail: 'Review lead times, product catalogs, and SLA tiers.',
            actionLabel: 'Open Suppliers',
            targetPath: '/suppliers',
          },
        ],
      }
    }

    return {
      id: `MSG-${Date.now()}`,
      role: 'assistant',
      timestamp: new Date().toISOString(),
      isSimulated: true,
      content: `[SIMULATED AI RESPONSE] Currently tracking **${shipments.length} shipments** across **${suppliers.length} suppliers**. ${delayed.length} shipment(s) require attention, while **${shipments.filter((s) => s.status === 'DELIVERED').length}** have been successfully delivered.\n\nAsk me about specific shipment IDs (e.g. \`KM-1024\`), delay risks, or supplier reliability.`,
      recommendations: [
        {
          title: 'View Active Shipments',
          detail: 'Filter by status, priority, or create a new dispatch.',
          actionLabel: 'Go to Shipments',
          targetPath: '/shipments',
        },
      ],
    }
  },
}
