import { useMemo, useState } from 'react'
import { motion } from 'motion/react'
import {
  AlertOctagon,
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  Check,
  Copy,
  History,
  Link2,
  Mail,
  Package,
  Plus,
  RefreshCw,
  Search,
  Sparkles,
  X,
} from 'lucide-react'
import {
  useCreateInventoryItem,
  useInventoryAnalytics,
  useInventoryHistory,
  useInventoryItems,
  useInventoryShortages,
  useMapShipmentToInventory,
  usePredictShortage,
  useRestockRecommendations,
  useUpdateInventoryStock,
} from '@/hooks/useInventory'
import { useShipments } from '@/hooks/useShipments'
import { useSuppliers } from '@/hooks/useSuppliers'
import { useAppState } from '@/hooks/useAppState'
import { supplierService } from '@/services/supplierService'
import { AnimatedNumber } from '@/components/ui/AnimatedNumber'
import { KineticHeading } from '@/components/ui/KineticHeading'
import { MagneticButton } from '@/components/ui/MagneticButton'
import { Skeleton } from '@/components/ui/Skeleton'
import { SpotlightCard } from '@/components/ui/SpotlightCard'
import { TiltCard } from '@/components/ui/TiltCard'
import { cn, formatDateTime } from '@/lib/utils'
import type {
  BackendInventoryItem,
  BackendRestockRecommendationItem,
  BackendShortagePredictionResult,
} from '@/types'

type StockFilter = 'ALL' | 'HEALTHY' | 'LOW_STOCK' | 'STOCK_OUT'

const EMPTY_INVENTORY_ITEMS: BackendInventoryItem[] = []

function getStockState(item: BackendInventoryItem): Exclude<StockFilter, 'ALL'> {
  if (item.current_stock <= 0) return 'STOCK_OUT'
  if (item.current_stock <= item.minimum_stock_level) return 'LOW_STOCK'
  return 'HEALTHY'
}

interface EmailDraftContext {
  productId: string
  productName: string
  sku?: string
  supplierId?: string | null
  currentStock: number
  incomingStock?: number
  minimumStock?: number
  unit?: string
  recommendedQty?: number
  alertType: 'LOW_STOCK' | 'STOCKOUT' | 'RESTOCK_RECOMMENDATION'
}

export function InventoryPage() {
  const { pushToast } = useAppState()
  const itemsQuery = useInventoryItems()
  const analyticsQuery = useInventoryAnalytics()
  const shortagesQuery = useInventoryShortages()
  const recsQuery = useRestockRecommendations()
  const { data: shipments = [] } = useShipments()
  const { data: suppliers = [] } = useSuppliers()

  const createItem = useCreateInventoryItem()
  const updateStock = useUpdateInventoryStock()
  const mapShipment = useMapShipmentToInventory()
  const predictShortage = usePredictShortage()

  const items = itemsQuery.data ?? EMPTY_INVENTORY_ITEMS
  const shortageItems =
    shortagesQuery.data?.items ?? EMPTY_INVENTORY_ITEMS
  const recommendations = recsQuery.data?.items ?? []

  const stockOutAlerts = useMemo(
    () => shortageItems.filter((i) => i.current_stock <= 0),
    [shortageItems]
  )
  const lowStockAlerts = useMemo(
    () =>
      shortageItems.filter(
        (i) => i.current_stock > 0 && i.current_stock <= i.minimum_stock_level
      ),
    [shortageItems]
  )

  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState<StockFilter>('ALL')
  const [selectedItemId, setSelectedItemId] = useState<number | null>(null)
  const historyQuery = useInventoryHistory(selectedItemId)

  // Stock adjustment modal state
  const [stockModal, setStockModal] = useState<{
    item: BackendInventoryItem
    type: 'INCOMING' | 'CONSUMPTION'
  } | null>(null)
  const [stockQty, setStockQty] = useState('10')
  const [stockReason, setStockReason] = useState('')

  // Add item modal state
  const [addOpen, setAddOpen] = useState(false)
  const [newProdId, setNewProdId] = useState('')
  const [newProdName, setNewProdName] = useState('')
  const [newSku, setNewSku] = useState('')
  const [newStock, setNewStock] = useState('100')
  const [newUnit, setNewUnit] = useState('reams')
  const [newWarehouse, setNewWarehouse] = useState('Bengaluru Central Hub')
  const [newMinLevel, setNewMinLevel] = useState('40')
  const [newSafety, setNewSafety] = useState('20')
  const [newSupplierId, setNewSupplierId] = useState('SUP001')
  const [newLeadTime, setNewLeadTime] = useState('3')
  const [newIncoming, setNewIncoming] = useState('0')

  // Shipment mapping modal state
  const [mapModalItem, setMapModalItem] = useState<BackendInventoryItem | null>(
    null
  )
  const [mapShipmentId, setMapShipmentId] = useState('')
  const [mapQty, setMapQty] = useState('50')

  // Statistical prediction state
  const [predictProductId, setPredictProductId] = useState('')
  const [horizonDays, setHorizonDays] = useState('30')
  const [customHistoryText, setCustomHistoryText] = useState('')
  const [latestPrediction, setLatestPrediction] =
    useState<BackendShortagePredictionResult | null>(null)
  const [predictError, setPredictError] = useState<string | null>(null)

  // Editable Supplier Email Draft modal state
  const [emailDraft, setEmailDraft] = useState<{
    toEmail: string
    subject: string
    body: string
    supplierName: string
    supplierId?: string | null
    context: EmailDraftContext
  } | null>(null)
  const [copiedEmail, setCopiedEmail] = useState(false)
  const [isGeneratingDraft, setIsGeneratingDraft] = useState(false)

  const selectedItem = useMemo(
    () => items.find((i) => i.id === selectedItemId) ?? null,
    [items, selectedItemId]
  )

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase()
    return items.filter((item) => {
      const state = getStockState(item)
      const matchesFilter = filter === 'ALL' || state === filter
      const matchesQuery =
        !q ||
        item.product_id.toLowerCase().includes(q) ||
        item.product_name.toLowerCase().includes(q) ||
        item.sku.toLowerCase().includes(q) ||
        item.warehouse.toLowerCase().includes(q)
      return matchesFilter && matchesQuery
    })
  }, [items, search, filter])

  const openEmailDraft = (ctx: EmailDraftContext) => {
    const matchedSupplier = ctx.supplierId
      ? suppliers.find((s) => s.id === ctx.supplierId)
      : undefined
    const supplierName =
      matchedSupplier?.name || ctx.supplierId || 'Supplier Partner'
    const qtySuggested =
      ctx.recommendedQty && ctx.recommendedQty > 0
        ? ctx.recommendedQty
        : Math.max((ctx.minimumStock ?? 50) * 2 - ctx.currentStock, 50)

    const subject = `Restock Request: ${ctx.productName} (${ctx.productId})`
    const body = [
      `Hello ${supplierName} Team,`,
      '',
      `We are preparing a replenishment order for the following SKU at KiranaMate / Distance Matters:`,
      `- Product: ${ctx.productName}`,
      `- Product ID / SKU: ${ctx.productId}${ctx.sku ? ` / ${ctx.sku}` : ''}`,
      `- Current On-Hand Stock: ${ctx.currentStock} ${ctx.unit || 'units'}`,
      `- Incoming Stock Already Scheduled: ${ctx.incomingStock ?? 0} ${ctx.unit || 'units'}`,
      ...(ctx.minimumStock !== undefined
        ? [`- Minimum Stock Threshold: ${ctx.minimumStock} ${ctx.unit || 'units'}`]
        : []),
      `- Requested / Recommended Reorder Quantity: ${qtySuggested} ${ctx.unit || 'units'}`,
      '',
      `Please confirm availability, unit pricing, and earliest dispatch window.`,
      '',
      `Regards,`,
      `KiranaMate Supply Operations`,
    ].join('\n')

    setCopiedEmail(false)
    setEmailDraft({
      toEmail: '',
      subject,
      body,
      supplierName,
      supplierId: ctx.supplierId,
      context: ctx,
    })
  }

  const handleGenerateBackendDraft = async () => {
    if (!emailDraft) return
    const toEmail = emailDraft.toEmail.trim()
    if (!toEmail) {
      pushToast({
        title: 'Supplier email required',
        description: 'Enter a verified supplier email address before generating.',
        variant: 'error',
      })
      return
    }

    const ctx = emailDraft.context
    const recommendedQty =
      ctx.recommendedQty && ctx.recommendedQty > 0
        ? ctx.recommendedQty
        : Math.max((ctx.minimumStock ?? 50) * 2 - ctx.currentStock, 50)

    setIsGeneratingDraft(true)
    try {
      const draft = await supplierService.draftEmail({
        supplier_id: ctx.supplierId || undefined,
        supplier_name: emailDraft.supplierName,
        to_email: toEmail,
        product_id: ctx.productId,
        product_name: ctx.productName,
        alert_type: ctx.alertType,
        current_stock: ctx.currentStock,
        incoming_stock: ctx.incomingStock ?? 0,
        minimum_stock_level: ctx.minimumStock ?? 0,
        unit: ctx.unit ?? 'units',
        recommended_reorder_quantity: recommendedQty,
      })
      setEmailDraft({
        ...emailDraft,
        toEmail: draft.to,
        subject: draft.subject,
        body: draft.body,
      })
      setCopiedEmail(false)
      pushToast({
        title: 'Backend email draft generated',
        description: 'Review and edit the draft before opening your mail app.',
        variant: 'success',
      })
    } catch (err) {
      pushToast({
        title: 'Email draft unavailable',
        description: err instanceof Error ? err.message : 'Unexpected error',
        variant: 'error',
      })
    } finally {
      setIsGeneratingDraft(false)
    }
  }

  const handleStockSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!stockModal) return
    const qty = Number(stockQty)
    if (Number.isNaN(qty) || qty <= 0) {
      pushToast({
        title: 'Invalid quantity',
        description: 'Quantity must be greater than 0.',
        variant: 'error',
      })
      return
    }
    await updateStock.mutateAsync({
      itemId: stockModal.item.id,
      payload: {
        movement_type: stockModal.type,
        quantity: qty,
        reason:
          stockReason.trim() ||
          (stockModal.type === 'INCOMING'
            ? 'Manual stock-in replenishment'
            : 'Manual consumption stock-out'),
      },
    })
    setStockModal(null)
    setStockQty('10')
    setStockReason('')
  }

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!newProdId.trim() || !newProdName.trim() || !newSku.trim()) {
      pushToast({
        title: 'Missing fields',
        description: 'Product ID, Name, and SKU are required.',
        variant: 'error',
      })
      return
    }
    await createItem.mutateAsync({
      product_id: newProdId.trim().toUpperCase(),
      product_name: newProdName.trim(),
      sku: newSku.trim().toUpperCase(),
      current_stock: Math.max(0, Number(newStock) || 0),
      unit: newUnit.trim() || 'units',
      warehouse: newWarehouse.trim() || 'Main Warehouse',
      minimum_stock_level: Math.max(0, Number(newMinLevel) || 0),
      safety_stock: Math.max(0, Number(newSafety) || 0),
      supplier_id: newSupplierId.trim() || undefined,
      supplier_lead_time: Math.max(0, Number(newLeadTime) || 0),
      incoming_stock: Math.max(0, Number(newIncoming) || 0),
    })
    setAddOpen(false)
    setNewProdId('')
    setNewProdName('')
    setNewSku('')
  }

  const handleMapSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!mapModalItem || !mapShipmentId) return
    const qty = Number(mapQty)
    if (Number.isNaN(qty) || qty <= 0) return
    await mapShipment.mutateAsync({
      itemId: mapModalItem.id,
      shipmentId: mapShipmentId,
      quantity: qty,
    })
    setMapModalItem(null)
  }

  const runForecast = async (productId: string) => {
    setPredictError(null)
    const parsedCustom = customHistoryText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
      .map(Number)
      .filter((n) => !Number.isNaN(n) && n >= 0)

    const horizon = Math.max(1, Math.min(365, Number(horizonDays) || 30))
    try {
      const res = await predictShortage.mutateAsync({
        productId,
        historicalConsumption: parsedCustom,
        predictionHorizonDays: horizon,
      })
      setLatestPrediction(res)
      setPredictProductId(productId)
    } catch (err) {
      setLatestPrediction(null)
      setPredictError(
        err instanceof Error ? err.message : 'Shortage prediction unavailable.'
      )
    }
  }

  const activePredictTarget =
    predictProductId || items[0]?.product_id || ''

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <KineticHeading
            text="Inventory & Shortage Predictor"
            className="text-xl sm:text-2xl font-semibold tracking-tight text-[#202630]"
          />
          <p className="text-xs sm:text-sm text-[#66717E] mt-0.5">
            Real-time stock ledger, database threshold alerts, and statistical demand &amp; reorder forecasting.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <MagneticButton
            variant="secondary"
            size="sm"
            onClick={() => {
              itemsQuery.refetch()
              analyticsQuery.refetch()
              shortagesQuery.refetch()
              recsQuery.refetch()
            }}
            disabled={itemsQuery.isFetching}
          >
            <RefreshCw
              className={cn('w-3.5 h-3.5', itemsQuery.isFetching && 'animate-spin')}
            />
            Refresh
          </MagneticButton>
          <MagneticButton
            variant="primary"
            size="sm"
            onClick={() => setAddOpen(true)}
          >
            <Plus className="w-3.5 h-3.5" />
            Add Inventory SKU
          </MagneticButton>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3.5">
        <TiltCard maxTilt={3.5}>
          <SpotlightCard className="rounded-2xl p-4 h-full">
            <p className="text-[11px] font-medium text-[#66717E]">Total SKUs</p>
            <p className="text-2xl font-semibold mt-1.5 font-mono text-[#202630]">
              <AnimatedNumber value={analyticsQuery.data?.item_count ?? items.length} />
            </p>
          </SpotlightCard>
        </TiltCard>
        <TiltCard maxTilt={3.5}>
          <SpotlightCard className="rounded-2xl p-4 h-full">
            <p className="text-[11px] font-medium text-[#66717E]">On-Hand Stock</p>
            <p className="text-2xl font-semibold mt-1.5 font-mono text-[#202630]">
              <AnimatedNumber
                value={Math.round(analyticsQuery.data?.total_current_stock ?? 0)}
              />
            </p>
          </SpotlightCard>
        </TiltCard>
        <TiltCard maxTilt={3.5}>
          <SpotlightCard className="rounded-2xl p-4 h-full">
            <p className="text-[11px] font-medium text-[#66717E]">Incoming Stock</p>
            <p className="text-2xl font-semibold mt-1.5 font-mono text-[#202630]">
              <AnimatedNumber
                value={Math.round(analyticsQuery.data?.total_incoming_stock ?? 0)}
              />
            </p>
          </SpotlightCard>
        </TiltCard>
        <TiltCard maxTilt={3.5}>
          <SpotlightCard className="rounded-2xl p-4 h-full">
            <p className="text-[11px] font-medium text-[#66717E]">Low-Stock Alerts</p>
            <p className="text-2xl font-semibold mt-1.5 font-mono text-[#F47732]">
              <AnimatedNumber value={lowStockAlerts.length} />
            </p>
          </SpotlightCard>
        </TiltCard>
        <TiltCard maxTilt={3.5}>
          <SpotlightCard className="rounded-2xl p-4 h-full border-l-4 border-l-red-600">
            <p className="text-[11px] font-medium text-[#66717E]">Stock-Out Alerts</p>
            <p className="text-2xl font-semibold mt-1.5 font-mono text-red-600">
              <AnimatedNumber value={stockOutAlerts.length} />
            </p>
          </SpotlightCard>
        </TiltCard>
      </div>

      {/* Distinct Database Threshold Alerts (Stock-Out vs Low-Stock) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="surface-card rounded-2xl p-5 border-l-4 border-l-red-600 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <AlertOctagon className="w-4 h-4 text-red-600" />
              <h3 className="text-sm font-semibold text-[#202630]">
                Stock-Out Alerts (0 Units On Hand)
              </h3>
            </div>
            <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-red-600/10 text-red-700 border border-red-600/25">
              DB THRESHOLD • {stockOutAlerts.length}
            </span>
          </div>

          {stockOutAlerts.length === 0 ? (
            <p className="text-xs text-[#66717E] py-4 text-center">
              No out-of-stock SKUs right now.
            </p>
          ) : (
            <div className="space-y-2.5">
              {stockOutAlerts.map((item) => (
                <div
                  key={item.product_id}
                  className="rounded-xl p-3 bg-red-50/70 border border-red-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-semibold text-red-700">
                        {item.product_id}
                      </span>
                      <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-red-600 text-white">
                        STOCK-OUT
                      </span>
                    </div>
                    <p className="text-xs font-medium text-[#202630] mt-0.5 truncate">
                      {item.product_name}
                    </p>
                    <p className="text-[11px] text-[#66717E]">
                      Incoming: {item.incoming_stock} {item.unit} • Lead time:{' '}
                      {item.supplier_lead_time}d • Min: {item.minimum_stock_level}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <MagneticButton
                      variant="secondary"
                      size="xs"
                      onClick={() => runForecast(item.product_id)}
                      disabled={predictShortage.isPending}
                    >
                      <Sparkles className="w-3 h-3 text-[#F47732]" />
                      Forecast
                    </MagneticButton>
                    <MagneticButton
                      variant="danger"
                      size="xs"
                      onClick={() =>
                        openEmailDraft({
                          productId: item.product_id,
                          productName: item.product_name,
                          sku: item.sku,
                          supplierId: item.supplier_id,
                          currentStock: item.current_stock,
                          incomingStock: item.incoming_stock,
                          minimumStock: item.minimum_stock_level,
                          unit: item.unit,
                          alertType: 'STOCKOUT',
                        })
                      }
                    >
                      <Mail className="w-3 h-3" />
                      Draft Email
                    </MagneticButton>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="surface-card rounded-2xl p-5 border-l-4 border-l-[#F47732] space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-[#F47732]" />
              <h3 className="text-sm font-semibold text-[#202630]">
                Low-Stock Alerts (At or Below Minimum)
              </h3>
            </div>
            <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-[#F47732]/10 text-[#B44A12] border border-[#F47732]/25">
              DB THRESHOLD • {lowStockAlerts.length}
            </span>
          </div>

          {lowStockAlerts.length === 0 ? (
            <p className="text-xs text-[#66717E] py-4 text-center">
              No low-stock threshold alerts right now.
            </p>
          ) : (
            <div className="space-y-2.5">
              {lowStockAlerts.map((item) => (
                <div
                  key={item.product_id}
                  className="rounded-xl p-3 bg-[#F47732]/[0.06] border border-[#F47732]/25 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-semibold text-[#F47732]">
                        {item.product_id}
                      </span>
                      <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-[#F47732] text-white">
                        LOW STOCK
                      </span>
                    </div>
                    <p className="text-xs font-medium text-[#202630] mt-0.5 truncate">
                      {item.product_name}
                    </p>
                    <p className="text-[11px] text-[#66717E]">
                      On-hand: {item.current_stock} / Min {item.minimum_stock_level}{' '}
                      {item.unit} • Incoming: {item.incoming_stock}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <MagneticButton
                      variant="secondary"
                      size="xs"
                      onClick={() => runForecast(item.product_id)}
                      disabled={predictShortage.isPending}
                    >
                      <Sparkles className="w-3 h-3 text-[#F47732]" />
                      Forecast
                    </MagneticButton>
                    <MagneticButton
                      variant="primary"
                      size="xs"
                      onClick={() =>
                        openEmailDraft({
                          productId: item.product_id,
                          productName: item.product_name,
                          sku: item.sku,
                          supplierId: item.supplier_id,
                          currentStock: item.current_stock,
                          incomingStock: item.incoming_stock,
                          minimumStock: item.minimum_stock_level,
                          unit: item.unit,
                          alertType: 'LOW_STOCK',
                        })
                      }
                    >
                      <Mail className="w-3 h-3" />
                      Draft Email
                    </MagneticButton>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Inventory Table + Movement History */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <div className="xl:col-span-8 space-y-4">
          <div className="surface-card rounded-2xl p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="relative flex-1 max-w-sm">
              <Search className="w-4 h-4 text-[#66717E] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search SKU, product ID, warehouse..."
                className="w-full h-9 pl-9 pr-3 rounded-lg bg-[#F3F5F7] border border-[#E4E8EC] text-xs text-[#202630] placeholder:text-[#66717E] focus:outline-none focus:border-[#F47732]"
              />
            </div>

            <div className="flex flex-wrap gap-1.5">
              {(['ALL', 'HEALTHY', 'LOW_STOCK', 'STOCK_OUT'] as const).map((f) => (
                <MagneticButton
                  key={f}
                  variant={filter === f ? 'danger' : 'ghost'}
                  size="xs"
                  strength={0.14}
                  onClick={() => setFilter(f)}
                  className="font-mono text-[10px]"
                >
                  {f.replaceAll('_', ' ')}
                </MagneticButton>
              ))}
            </div>
          </div>

          {itemsQuery.isLoading ? (
            <div className="space-y-3">
              {[1, 2, 3].map((i) => (
                <Skeleton key={i} className="h-16" />
              ))}
            </div>
          ) : itemsQuery.isError ? (
            <div className="surface-card rounded-2xl p-8 text-center space-y-2 border border-[#F47732]/30">
              <AlertTriangle className="w-7 h-7 text-[#F47732] mx-auto" />
              <p className="text-xs font-semibold text-[#202630]">
                Failed to load inventory
              </p>
              <p className="text-xs text-[#66717E]">
                {itemsQuery.error instanceof Error
                  ? itemsQuery.error.message
                  : 'Unable to fetch inventory items.'}
              </p>
            </div>
          ) : filteredItems.length === 0 ? (
            <div className="surface-card rounded-2xl p-10 text-center">
              <Package className="w-8 h-8 text-[#66717E] mx-auto mb-2" />
              <p className="text-xs font-medium text-[#202630]">
                No inventory items match this filter
              </p>
            </div>
          ) : (
            <div className="surface-card rounded-2xl overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-[#E4E8EC] text-[11px] font-mono uppercase text-[#66717E] bg-[#F3F5F7]">
                      <th className="py-3 px-4">Product</th>
                      <th className="py-3 px-4">Stock / Min</th>
                      <th className="py-3 px-4">Incoming</th>
                      <th className="py-3 px-4">Lead / Safety</th>
                      <th className="py-3 px-4 text-right">Stock Ops</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E4E8EC] text-xs">
                    {filteredItems.map((item) => {
                      const state = getStockState(item)
                      const isSel = selectedItemId === item.id
                      return (
                        <tr
                          key={item.id}
                          className={cn(
                            'transition-colors',
                            isSel ? 'bg-[#F47732]/[0.05]' : 'hover:bg-[#F3F5F7]/70'
                          )}
                        >
                          <td className="py-3 px-4">
                            <div className="flex items-center gap-2">
                              <span className="font-mono font-semibold text-[#F47732]">
                                {item.product_id}
                              </span>
                              <span
                                className={cn(
                                  'text-[10px] font-mono px-1.5 py-0.5 rounded',
                                  state === 'STOCK_OUT'
                                    ? 'bg-red-600 text-white'
                                    : state === 'LOW_STOCK'
                                      ? 'bg-[#F47732]/15 text-[#B44A12]'
                                      : 'bg-[#202630]/10 text-[#202630]'
                                )}
                              >
                                {state.replaceAll('_', ' ')}
                              </span>
                            </div>
                            <p className="font-medium text-[#202630] mt-0.5">
                              {item.product_name}
                            </p>
                            <p className="text-[11px] text-[#66717E]">
                              {item.sku} • {item.warehouse}
                            </p>
                          </td>
                          <td className="py-3 px-4 font-mono">
                            <span className="font-semibold text-[#202630]">
                              {item.current_stock}
                            </span>{' '}
                            <span className="text-[#66717E]">
                              / {item.minimum_stock_level} {item.unit}
                            </span>
                          </td>
                          <td className="py-3 px-4 font-mono text-[#202630]">
                            {item.incoming_stock} {item.unit}
                          </td>
                          <td className="py-3 px-4 font-mono text-[11px] text-[#66717E]">
                            {item.supplier_lead_time}d • Safety {item.safety_stock}
                          </td>
                          <td className="py-3 px-4">
                            <div className="flex items-center justify-end gap-1.5 flex-wrap">
                              <MagneticButton
                                variant="secondary"
                                size="xs"
                                onClick={() => {
                                  setStockQty('20')
                                  setStockReason('')
                                  setStockModal({ item, type: 'INCOMING' })
                                }}
                                title="Record Stock-In"
                              >
                                <ArrowDownRight className="w-3 h-3 text-[#202630]" />
                                In
                              </MagneticButton>
                              <MagneticButton
                                variant="danger"
                                size="xs"
                                onClick={() => {
                                  setStockQty('10')
                                  setStockReason('')
                                  setStockModal({ item, type: 'CONSUMPTION' })
                                }}
                                title="Record Stock-Out / Consumption"
                              >
                                <ArrowUpRight className="w-3 h-3" />
                                Out
                              </MagneticButton>
                              <MagneticButton
                                variant="ghost"
                                size="xs"
                                onClick={() => setSelectedItemId(item.id)}
                                title="View Stock Movement History"
                              >
                                <History className="w-3.5 h-3.5" />
                              </MagneticButton>
                              <MagneticButton
                                variant="ghost"
                                size="xs"
                                onClick={() => {
                                  setMapModalItem(item)
                                  setMapShipmentId(shipments[0]?.id || '')
                                }}
                                title="Link Shipment to Inventory"
                              >
                                <Link2 className="w-3.5 h-3.5" />
                              </MagneticButton>
                            </div>
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>

        {/* Stock Movement History Side Panel */}
        <div className="xl:col-span-4 surface-card rounded-2xl p-5 flex flex-col gap-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-semibold text-[#202630]">
                Stock Movement History
              </h3>
              <p className="text-xs text-[#66717E]">
                {selectedItem
                  ? `${selectedItem.product_id} — ${selectedItem.product_name}`
                  : 'Select a product history icon to inspect movements'}
              </p>
            </div>
          </div>

          {!selectedItem ? (
            <div className="py-12 text-center text-xs text-[#66717E]">
              Click the <History className="w-3.5 h-3.5 inline mx-0.5" /> icon on
              any SKU to view persisted stock-in and consumption logs.
            </div>
          ) : historyQuery.isLoading ? (
            <Skeleton className="h-48" />
          ) : (historyQuery.data ?? []).length === 0 ? (
            <p className="text-xs text-[#66717E] py-8 text-center">
              No stock movements recorded for {selectedItem.product_id}.
            </p>
          ) : (
            <div className="space-y-3 max-h-[420px] overflow-y-auto pr-1">
              {(historyQuery.data ?? []).map((mov) => (
                <div
                  key={mov.id}
                  className="rounded-xl p-3 bg-[#F3F5F7] border border-[#E4E8EC] space-y-1"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={cn(
                        'text-[10px] font-mono px-2 py-0.5 rounded font-semibold',
                        mov.movement_type === 'INCOMING'
                          ? 'bg-[#202630] text-white'
                          : 'bg-[#F47732]/15 text-[#B44A12]'
                      )}
                    >
                      {mov.movement_type}
                    </span>
                    <span className="font-mono text-xs font-semibold text-[#202630]">
                      {mov.movement_type === 'INCOMING' ? '+' : '-'}
                      {mov.quantity} {selectedItem.unit}
                    </span>
                  </div>
                  <p className="text-xs text-[#202630]">
                    {mov.reason || 'Stock movement recorded'}
                  </p>
                  <div className="flex items-center justify-between text-[10px] font-mono text-[#66717E]">
                    <span>
                      {mov.source_shipment_id
                        ? `Shipment ${mov.source_shipment_id}`
                        : 'Direct adjustment'}
                    </span>
                    <span>{formatDateTime(mov.timestamp)}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Statistical Inventory Shortage Predictor & Restock Recommendations */}
      <div className="surface-card rounded-2xl p-5 space-y-5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-[#E4E8EC] pb-4">
          <div>
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[#F47732]" />
              <h3 className="text-sm font-semibold text-[#202630]">
                Statistical Inventory Shortage Predictor &amp; Reorder Recommendations
              </h3>
            </div>
            <p className="text-xs text-[#66717E] mt-1">
              Uses{' '}
              <strong className="text-[#202630]">
                Statistical EWMA + Normal Lead-Time Safety-Stock Forecasting
              </strong>{' '}
              over persisted consumption history, current stock, incoming stock,
              supplier lead time, and safety stock (not trained on an external ML
              dataset).
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-end">
          <div className="lg:col-span-4">
            <label className="block text-[11px] font-mono uppercase text-[#66717E] mb-1">
              Target Product
            </label>
            <select
              value={activePredictTarget}
              onChange={(e) => setPredictProductId(e.target.value)}
              className="w-full h-9 px-3 rounded-lg bg-[#F3F5F7] border border-[#E4E8EC] text-xs text-[#202630]"
            >
              {items.map((item) => (
                <option key={item.product_id} value={item.product_id}>
                  {item.product_id} — {item.product_name}
                </option>
              ))}
            </select>
          </div>

          <div className="lg:col-span-2">
            <label className="block text-[11px] font-mono uppercase text-[#66717E] mb-1">
              Horizon (Days)
            </label>
            <input
              type="number"
              min="1"
              max="365"
              value={horizonDays}
              onChange={(e) => setHorizonDays(e.target.value)}
              className="w-full h-9 px-3 rounded-lg bg-[#F3F5F7] border border-[#E4E8EC] text-xs text-[#202630]"
            />
          </div>

          <div className="lg:col-span-4">
            <label className="block text-[11px] font-mono uppercase text-[#66717E] mb-1">
              Consumption Override (comma-sep, blank = use DB history)
            </label>
            <input
              type="text"
              value={customHistoryText}
              onChange={(e) => setCustomHistoryText(e.target.value)}
              placeholder="Leave blank to use SQLite consumption logs"
              className="w-full h-9 px-3 rounded-lg bg-[#F3F5F7] border border-[#E4E8EC] text-xs text-[#202630] placeholder:text-[#66717E]"
            />
          </div>

          <div className="lg:col-span-2">
            <MagneticButton
              variant="primary"
              size="sm"
              className="w-full"
              disabled={!activePredictTarget || predictShortage.isPending}
              onClick={() => runForecast(activePredictTarget)}
            >
              {predictShortage.isPending ? 'Forecasting...' : 'Run Forecast'}
            </MagneticButton>
          </div>
        </div>

        {predictError && (
          <div className="rounded-xl p-3.5 bg-[#F47732]/10 border border-[#F47732]/30 text-xs text-[#B44A12]">
            <strong>Forecast Unavailable:</strong> {predictError}
          </div>
        )}

        {latestPrediction && (
          <div className="rounded-xl p-4 bg-[#F3F5F7] border border-[#E4E8EC] grid grid-cols-2 sm:grid-cols-5 gap-3 text-xs">
            <div>
              <span className="text-[10px] font-mono uppercase text-[#66717E]">
                Daily Demand
              </span>
              <p className="text-sm font-mono font-semibold text-[#202630] mt-0.5">
                {latestPrediction.predicted_daily_demand} / day
              </p>
            </div>
            <div>
              <span className="text-[10px] font-mono uppercase text-[#66717E]">
                Days to Stockout
              </span>
              <p className="text-sm font-mono font-semibold text-[#202630] mt-0.5">
                {latestPrediction.days_until_stockout ?? 'N/A'}d
              </p>
            </div>
            <div>
              <span className="text-[10px] font-mono uppercase text-[#66717E]">
                Shortage Prob.
              </span>
              <p className="text-sm font-mono font-semibold text-[#F47732] mt-0.5">
                {Math.round(latestPrediction.shortage_probability * 100)}%
              </p>
            </div>
            <div>
              <span className="text-[10px] font-mono uppercase text-[#66717E]">
                Risk Level
              </span>
              <p className="text-sm font-mono font-semibold text-[#202630] mt-0.5">
                {latestPrediction.risk_level}
              </p>
            </div>
            <div>
              <span className="text-[10px] font-mono uppercase text-[#66717E]">
                Recommended Reorder
              </span>
              <p className="text-sm font-mono font-semibold text-[#F47732] mt-0.5">
                {latestPrediction.recommended_reorder_quantity} units
              </p>
            </div>
          </div>
        )}

        <div>
          <h4 className="text-xs font-mono uppercase tracking-wider text-[#66717E] mb-3">
            Saved Restock Recommendations ({recommendations.length})
          </h4>
          {recsQuery.isLoading ? (
            <Skeleton className="h-28" />
          ) : recommendations.length === 0 ? (
            <p className="text-xs text-[#66717E] py-6 text-center bg-[#F3F5F7] rounded-xl">
              No restock recommendations generated yet. Click &ldquo;Run Forecast&rdquo;
              above to compute and save a forecast.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#E4E8EC] text-[11px] font-mono uppercase text-[#66717E] bg-[#F3F5F7]">
                    <th className="py-2.5 px-3">Product</th>
                    <th className="py-2.5 px-3">Current</th>
                    <th className="py-2.5 px-3">Est. Demand</th>
                    <th className="py-2.5 px-3">Shortage Prob</th>
                    <th className="py-2.5 px-3">Reorder Qty</th>
                    <th className="py-2.5 px-3">Risk</th>
                    <th className="py-2.5 px-3">Generated</th>
                    <th className="py-2.5 px-3 text-right">Supplier Draft</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E4E8EC] text-xs">
                  {recommendations.slice(0, 12).map((rec: BackendRestockRecommendationItem, i) => (
                    <tr key={`${rec.product_id}-${rec.timestamp}-${i}`}>
                      <td className="py-2.5 px-3">
                        <span className="font-mono font-semibold text-[#F47732]">
                          {rec.product_id}
                        </span>
                        <p className="text-[#202630] font-medium">
                          {rec.product_name}
                        </p>
                        <p className="text-[10px] text-[#66717E]">{rec.reason}</p>
                      </td>
                      <td className="py-2.5 px-3 font-mono">
                        {rec.current_stock} {rec.unit || ''}
                      </td>
                      <td className="py-2.5 px-3 font-mono">
                        {rec.predicted_daily_demand !== undefined
                          ? `${rec.predicted_daily_demand}/d`
                          : '—'}
                      </td>
                      <td className="py-2.5 px-3 font-mono">
                        {rec.shortage_probability !== undefined
                          ? `${Math.round(rec.shortage_probability * 100)}%`
                          : '—'}
                      </td>
                      <td className="py-2.5 px-3 font-mono font-semibold text-[#202630]">
                        {rec.recommended_reorder_quantity} {rec.unit || 'units'}
                      </td>
                      <td className="py-2.5 px-3">
                        <span
                          className={cn(
                            'text-[10px] font-mono px-2 py-0.5 rounded font-semibold',
                            rec.risk_level === 'CRITICAL'
                              ? 'bg-red-600 text-white'
                              : rec.risk_level === 'HIGH'
                                ? 'bg-[#F47732] text-white'
                                : 'bg-[#F3F5F7] text-[#202630] border border-[#E4E8EC]'
                          )}
                        >
                          {rec.risk_level}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 font-mono text-[11px] text-[#66717E]">
                        {formatDateTime(rec.timestamp)}
                      </td>
                      <td className="py-2.5 px-3 text-right">
                        <MagneticButton
                          variant="secondary"
                          size="xs"
                          onClick={() =>
                            openEmailDraft({
                              productId: rec.product_id,
                              productName: rec.product_name,
                              supplierId: rec.supplier_id,
                              currentStock: rec.current_stock,
                              incomingStock: rec.incoming_stock,
                              minimumStock: rec.minimum_stock_level,
                              unit: rec.unit,
                              recommendedQty: rec.recommended_reorder_quantity,
                              alertType: 'RESTOCK_RECOMMENDATION',
                            })
                          }
                        >
                          <Mail className="w-3 h-3" />
                          Draft
                        </MagneticButton>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* Stock-In / Stock-Out Modal */}
      {stockModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#202630]/40 backdrop-blur-xs">
          <form
            onSubmit={handleStockSubmit}
            className="w-full max-w-md surface-card rounded-2xl p-6 space-y-4 bg-white border border-[#E4E8EC] shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-[#202630]">
                {stockModal.type === 'INCOMING'
                  ? `Record Stock-In: ${stockModal.item.product_id}`
                  : `Record Consumption: ${stockModal.item.product_id}`}
              </h3>
              <button
                type="button"
                onClick={() => setStockModal(null)}
                className="p-1 text-[#66717E] hover:text-[#202630] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-[#66717E]">
              {stockModal.item.product_name} • Current stock:{' '}
              <strong className="text-[#202630]">
                {stockModal.item.current_stock} {stockModal.item.unit}
              </strong>
            </p>
            <div>
              <label className="block text-xs text-[#66717E] mb-1">
                Quantity ({stockModal.item.unit}) *
              </label>
              <input
                type="number"
                step="0.01"
                min="0.01"
                value={stockQty}
                onChange={(e) => setStockQty(e.target.value)}
                className="w-full h-9 px-3 rounded-lg bg-[#F3F5F7] border border-[#E4E8EC] text-sm text-[#202630]"
              />
            </div>
            <div>
              <label className="block text-xs text-[#66717E] mb-1">
                Reason / Reference
              </label>
              <input
                type="text"
                value={stockReason}
                onChange={(e) => setStockReason(e.target.value)}
                placeholder={
                  stockModal.type === 'INCOMING'
                    ? 'e.g. Supplier delivery received'
                    : 'e.g. Daily retail dispatch consumption'
                }
                className="w-full h-9 px-3 rounded-lg bg-[#F3F5F7] border border-[#E4E8EC] text-sm text-[#202630]"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <MagneticButton
                variant="ghost"
                size="sm"
                onClick={() => setStockModal(null)}
              >
                Cancel
              </MagneticButton>
              <MagneticButton
                type="submit"
                variant={stockModal.type === 'INCOMING' ? 'primary' : 'danger'}
                size="sm"
                disabled={updateStock.isPending}
              >
                {updateStock.isPending ? 'Saving...' : 'Confirm Movement'}
              </MagneticButton>
            </div>
          </form>
        </div>
      )}

      {/* Add Inventory SKU Modal */}
      {addOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#202630]/40 backdrop-blur-xs">
          <form
            onSubmit={handleCreateSubmit}
            className="w-full max-w-lg surface-card rounded-2xl p-6 space-y-4 bg-white border border-[#E4E8EC] shadow-2xl max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-[#202630]">
                Create Inventory SKU
              </h3>
              <button
                type="button"
                onClick={() => setAddOpen(false)}
                className="p-1 text-[#66717E] hover:text-[#202630] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block text-[#66717E] mb-1">Product ID *</label>
                <input
                  value={newProdId}
                  onChange={(e) => setNewProdId(e.target.value)}
                  placeholder="e.g. DM-ENV-10"
                  className="w-full h-9 px-3 rounded-lg bg-[#F3F5F7] border border-[#E4E8EC]"
                />
              </div>
              <div>
                <label className="block text-[#66717E] mb-1">SKU *</label>
                <input
                  value={newSku}
                  onChange={(e) => setNewSku(e.target.value)}
                  placeholder="e.g. DM-ENV-100PK"
                  className="w-full h-9 px-3 rounded-lg bg-[#F3F5F7] border border-[#E4E8EC]"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-[#66717E] mb-1">Product Name *</label>
                <input
                  value={newProdName}
                  onChange={(e) => setNewProdName(e.target.value)}
                  placeholder="e.g. Kraft Document Envelopes (100 Pack)"
                  className="w-full h-9 px-3 rounded-lg bg-[#F3F5F7] border border-[#E4E8EC]"
                />
              </div>
              <div>
                <label className="block text-[#66717E] mb-1">Current Stock</label>
                <input
                  type="number"
                  min="0"
                  value={newStock}
                  onChange={(e) => setNewStock(e.target.value)}
                  className="w-full h-9 px-3 rounded-lg bg-[#F3F5F7] border border-[#E4E8EC]"
                />
              </div>
              <div>
                <label className="block text-[#66717E] mb-1">Unit</label>
                <input
                  value={newUnit}
                  onChange={(e) => setNewUnit(e.target.value)}
                  className="w-full h-9 px-3 rounded-lg bg-[#F3F5F7] border border-[#E4E8EC]"
                />
              </div>
              <div>
                <label className="block text-[#66717E] mb-1">Warehouse</label>
                <input
                  value={newWarehouse}
                  onChange={(e) => setNewWarehouse(e.target.value)}
                  className="w-full h-9 px-3 rounded-lg bg-[#F3F5F7] border border-[#E4E8EC]"
                />
              </div>
              <div>
                <label className="block text-[#66717E] mb-1">Supplier ID</label>
                <input
                  value={newSupplierId}
                  onChange={(e) => setNewSupplierId(e.target.value)}
                  className="w-full h-9 px-3 rounded-lg bg-[#F3F5F7] border border-[#E4E8EC]"
                />
              </div>
              <div>
                <label className="block text-[#66717E] mb-1">Min Stock Level</label>
                <input
                  type="number"
                  min="0"
                  value={newMinLevel}
                  onChange={(e) => setNewMinLevel(e.target.value)}
                  className="w-full h-9 px-3 rounded-lg bg-[#F3F5F7] border border-[#E4E8EC]"
                />
              </div>
              <div>
                <label className="block text-[#66717E] mb-1">Safety Stock</label>
                <input
                  type="number"
                  min="0"
                  value={newSafety}
                  onChange={(e) => setNewSafety(e.target.value)}
                  className="w-full h-9 px-3 rounded-lg bg-[#F3F5F7] border border-[#E4E8EC]"
                />
              </div>
              <div>
                <label className="block text-[#66717E] mb-1">Lead Time (Days)</label>
                <input
                  type="number"
                  min="0"
                  value={newLeadTime}
                  onChange={(e) => setNewLeadTime(e.target.value)}
                  className="w-full h-9 px-3 rounded-lg bg-[#F3F5F7] border border-[#E4E8EC]"
                />
              </div>
              <div>
                <label className="block text-[#66717E] mb-1">Incoming Stock</label>
                <input
                  type="number"
                  min="0"
                  value={newIncoming}
                  onChange={(e) => setNewIncoming(e.target.value)}
                  className="w-full h-9 px-3 rounded-lg bg-[#F3F5F7] border border-[#E4E8EC]"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <MagneticButton
                variant="ghost"
                size="sm"
                onClick={() => setAddOpen(false)}
              >
                Cancel
              </MagneticButton>
              <MagneticButton
                type="submit"
                variant="primary"
                size="sm"
                disabled={createItem.isPending}
              >
                {createItem.isPending ? 'Creating...' : 'Create SKU'}
              </MagneticButton>
            </div>
          </form>
        </div>
      )}

      {/* Map Shipment to Inventory Modal */}
      {mapModalItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#202630]/40 backdrop-blur-xs">
          <form
            onSubmit={handleMapSubmit}
            className="w-full max-w-md surface-card rounded-2xl p-6 space-y-4 bg-white border border-[#E4E8EC] shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-[#202630]">
                Link Shipment to {mapModalItem.product_id}
              </h3>
              <button
                type="button"
                onClick={() => setMapModalItem(null)}
                className="p-1 text-[#66717E] hover:text-[#202630] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-[#66717E]">
              When the mapped shipment transitions to <strong>DELIVERED</strong>,
              inventory stock increments automatically once.
            </p>
            <div>
              <label className="block text-xs text-[#66717E] mb-1">
                Shipment
              </label>
              <select
                value={mapShipmentId}
                onChange={(e) => setMapShipmentId(e.target.value)}
                className="w-full h-9 px-3 rounded-lg bg-[#F3F5F7] border border-[#E4E8EC] text-xs text-[#202630]"
              >
                {shipments.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.id} — {s.product} ({s.status})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs text-[#66717E] mb-1">
                Quantity Expected ({mapModalItem.unit})
              </label>
              <input
                type="number"
                min="1"
                value={mapQty}
                onChange={(e) => setMapQty(e.target.value)}
                className="w-full h-9 px-3 rounded-lg bg-[#F3F5F7] border border-[#E4E8EC] text-sm text-[#202630]"
              />
            </div>
            <div className="flex justify-end gap-2">
              <MagneticButton
                variant="ghost"
                size="sm"
                onClick={() => setMapModalItem(null)}
              >
                Cancel
              </MagneticButton>
              <MagneticButton
                type="submit"
                variant="primary"
                size="sm"
                disabled={mapShipment.isPending || !mapShipmentId}
              >
                {mapShipment.isPending ? 'Mapping...' : 'Link Shipment'}
              </MagneticButton>
            </div>
          </form>
        </div>
      )}

      {/* Editable Supplier Restock Email Draft Modal */}
      {emailDraft && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#202630]/40 backdrop-blur-xs"
        >
          <div className="w-full max-w-xl surface-card rounded-2xl p-6 space-y-4 bg-white border border-[#E4E8EC] shadow-2xl">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-semibold text-[#202630]">
                  Draft Supplier Restock Email
                </h3>
                <p className="text-[11px] text-[#66717E]">
                  Supplier: {emailDraft.supplierName}
                  {emailDraft.supplierId ? ` (${emailDraft.supplierId})` : ''} •
                  Editable draft only (never auto-sent)
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEmailDraft(null)}
                className="p-1 text-[#66717E] hover:text-[#202630] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="block text-[#66717E] mb-1">
                  Supplier Recipient Email (not stored in DB — enter manually)
                </label>
                <input
                  type="email"
                  value={emailDraft.toEmail}
                  onChange={(e) =>
                    setEmailDraft({ ...emailDraft, toEmail: e.target.value })
                  }
                  placeholder="Enter verified supplier email address..."
                  className="w-full h-9 px-3 rounded-lg bg-[#F3F5F7] border border-[#E4E8EC] text-[#202630]"
                />
              </div>
              <div>
                <label className="block text-[#66717E] mb-1">Subject</label>
                <input
                  type="text"
                  value={emailDraft.subject}
                  onChange={(e) =>
                    setEmailDraft({ ...emailDraft, subject: e.target.value })
                  }
                  className="w-full h-9 px-3 rounded-lg bg-[#F3F5F7] border border-[#E4E8EC] text-[#202630]"
                />
              </div>
              <div>
                <label className="block text-[#66717E] mb-1">Message Body</label>
                <textarea
                  rows={10}
                  value={emailDraft.body}
                  onChange={(e) =>
                    setEmailDraft({ ...emailDraft, body: e.target.value })
                  }
                  className="w-full p-3 rounded-lg bg-[#F3F5F7] border border-[#E4E8EC] text-xs font-mono text-[#202630]"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2 pt-2">
              <MagneticButton
                variant="secondary"
                size="sm"
                onClick={handleGenerateBackendDraft}
                disabled={isGeneratingDraft || !emailDraft.toEmail.trim()}
              >
                <Sparkles className="w-3.5 h-3.5 text-[#F47732]" />
                {isGeneratingDraft ? 'Generating...' : 'Generate Backend Draft'}
              </MagneticButton>
              <MagneticButton
                variant="secondary"
                size="sm"
                onClick={async () => {
                  const full = `To: ${emailDraft.toEmail || '(recipient pending)'}\nSubject: ${emailDraft.subject}\n\n${emailDraft.body}`
                  await navigator.clipboard.writeText(full)
                  setCopiedEmail(true)
                  pushToast({
                    title: 'Email draft copied',
                    description: 'Copied editable draft to clipboard.',
                    variant: 'success',
                  })
                }}
              >
                {copiedEmail ? (
                  <Check className="w-3.5 h-3.5" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
                {copiedEmail ? 'Copied' : 'Copy Draft'}
              </MagneticButton>
              {emailDraft.toEmail.trim() ? (
                <a
                  href={`mailto:${encodeURIComponent(emailDraft.toEmail.trim())}?subject=${encodeURIComponent(emailDraft.subject)}&body=${encodeURIComponent(emailDraft.body)}`}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#F47732] text-white text-xs font-semibold hover:bg-[#DF6420] transition-colors"
                >
                  <Mail className="w-3.5 h-3.5" />
                  Open in Mail App
                </a>
              ) : (
                <button
                  type="button"
                  disabled
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#AAB7C5] text-white text-xs font-semibold cursor-not-allowed"
                >
                  <Mail className="w-3.5 h-3.5" />
                  Enter Recipient First
                </button>
              )}
            </div>
          </div>
        </motion.div>
      )}
    </div>
  )
}
