export type ShipmentStatus =
  | 'CREATED'
  | 'DISPATCHED'
  | 'IN_TRANSIT'
  | 'OUT_FOR_DELIVERY'
  | 'DELIVERED'
  | 'DELAYED'
  | 'CANCELLED'

// --- Raw Backend API Response Schemas ---

export interface BackendHealthResponse {
  status: string
  service: string
  database: string
  websocket_connections: number
  adapters: {
    blockchain?: {
      adapter: string
      enabled: boolean
      configured: boolean
      status: string
      network?: string | null
    }
    ml?: {
      adapter: string
      enabled: boolean
      configured: boolean
      status: string
      service_url?: string | null
    }
  }
  timestamp: string
}

export interface BackendShipment {
  id: number
  shipment_id: string
  product_name: string
  supplier: string
  origin: string
  destination: string
  quantity: number
  dispatch_date: string
  expected_delivery: string
  status: ShipmentStatus
  status_code: number
  supplier_id?: string | null
  distance_km?: number | null
  weather?: string | null
  traffic?: string | null
  transport_mode?: string | null
  actual_delivery?: string | null
  delay_probability?: number | null
  risk_level?: string | null
  predicted_delay_days?: number | null
  prediction_timestamp?: string | null
  created_at: string
  updated_at: string
}

export interface BackendShipmentListResponse {
  total: number
  items: BackendShipment[]
}

export interface BackendShipmentHistory {
  id: number
  shipment_id: string
  status: ShipmentStatus
  status_code: number
  location?: string | null
  remarks?: string | null
  updated_by?: string | null
  timestamp: string
}

export interface BackendCreateShipmentPayload {
  shipment_id?: string
  product_name: string
  supplier: string
  origin: string
  destination: string
  quantity: number
  dispatch_date: string
  expected_delivery: string
  status?: ShipmentStatus
  location?: string
  remarks?: string
  supplier_id?: string
  distance_km?: number
  weather?: string
  traffic?: string
  transport_mode?: string
}

export interface BackendStatusUpdatePayload {
  status: ShipmentStatus
  location?: string
  remarks?: string
  updated_by?: string
  actual_delivery?: string | null
}

export interface BackendDashboardStats {
  total_shipments: number
  active_shipments: number
  delivered_count: number
  delayed_count: number
  cancelled_count: number
  in_transit_count: number
  total_quantity: number
  on_time_rate: number
  status_breakdown: Record<string, number>
  status_enum_mapping: Record<string, number>
  recent_updates: BackendShipmentHistory[]
}

export interface BackendStatusDistributionItem {
  status: string
  status_code: number
  count: number
}

export interface BackendDailyTrendItem {
  date: string
  total: number
  delivered: number
  delayed: number
  in_transit: number
}

export interface BackendSupplierDistributionItem {
  supplier_id?: string | null
  supplier_name: string
  total_shipments: number
  delivered_shipments: number
  delayed_shipments: number
}

export interface BackendAIAnalytics {
  total_shipments: number
  delivered_shipments: number
  in_transit_shipments: number
  delayed_shipments: number
  pending_shipments: number
  cancelled_shipments: number
  on_time_delivery_rate: number | null
  average_actual_delay_days: number | null
  high_risk_shipments: number
  status_distribution: BackendStatusDistributionItem[]
  daily_trends: BackendDailyTrendItem[]
  supplier_distribution: BackendSupplierDistributionItem[]
}

export interface BackendSupplierPerformanceItem {
  supplier_id?: string | null
  supplier_name: string
  total_shipments: number
  delivered_shipments: number
  delayed_shipments: number
  on_time_rate: number | null
  average_delay_days: number | null
  reliability_score: number | null
}

export interface BackendSupplierPerformanceResponse {
  total_suppliers: number
  reliability_methodology: string
  suppliers: BackendSupplierPerformanceItem[]
}

export interface BackendHighRiskShipmentItem {
  shipment_id: string
  product_name: string
  supplier: string
  status: ShipmentStatus
  delay_probability: number
  risk_level: string
  predicted_delay_days?: number | null
}

export interface BackendHighRiskShipmentsResponse {
  threshold_low_max: number
  threshold_medium_max: number
  threshold_high_min: number
  count: number
  items: BackendHighRiskShipmentItem[]
}

export interface BackendBlockchainVerificationResponse {
  shipment_id: string
  available: boolean
  status: string
  message: string
  adapter: string
  expected_status: string
  expected_status_code: number
  blockchain_status?: string | null
  blockchain_status_code?: number | null
  tx_hash?: string | null
  contract_address?: string | null
  network?: string | null
  verified_at?: string | null
  details?: Record<string, unknown> | null
}

export interface BackendBlockchainBlock {
  index: number
  timestamp: string
  previous_hash: string
  data: Record<string, unknown>
  hash: string
}

export interface BackendBlockchainBlocksResponse {
  block_count: number
  blocks: BackendBlockchainBlock[]
}

export interface BackendBlockchainVerifyResponse {
  valid: boolean
  block_count: number
  errors: string[]
}

export interface BackendBlockchainSyncEvent {
  id: number
  operation: string
  entity_type: string
  entity_id: string
  payload: Record<string, unknown>
  status: 'PENDING' | 'SENT' | 'FAILED'
  attempts: number
  last_error?: string | null
  response?: Record<string, unknown> | null
  created_at: string
  updated_at: string
}

export interface BackendBlockchainStatus {
  configured: boolean
  enabled: boolean
  status: 'available' | 'unavailable' | 'disabled' | 'unknown'
  service_url?: string | null
  error?: string
  sync_counts: {
    PENDING: number
    SENT: number
    FAILED: number
  }
  recent_events: BackendBlockchainSyncEvent[]
}

export interface BackendMLPredictionResponse {
  shipment_id: string
  available: boolean
  status: string
  message: string
  adapter: string
  delay_risk?: string | null
  delay_probability?: number | null
  predicted_delivery?: string | null
  confidence?: number | null
  model_version?: string | null
  factors?: string[] | null
  details?: Record<string, unknown> | null
}

// --- Inventory & Shortage Prediction Schemas ---

export interface BackendInventoryItem {
  id: number
  product_id: string
  product_name: string
  sku: string
  current_stock: number
  unit: string
  warehouse: string
  minimum_stock_level: number
  safety_stock: number
  supplier_id?: string | null
  supplier_lead_time: number
  incoming_stock: number
  updated_at: string
}

export interface BackendInventoryCreatePayload {
  product_id: string
  product_name: string
  sku: string
  current_stock: number
  unit: string
  warehouse: string
  minimum_stock_level: number
  safety_stock: number
  supplier_id?: string
  supplier_lead_time: number
  incoming_stock: number
}

export interface BackendStockUpdatePayload {
  movement_type: 'CONSUMPTION' | 'INCOMING'
  quantity: number
  reason?: string
}

export interface BackendStockMovement {
  id: number
  inventory_item_id: number
  movement_type: 'CONSUMPTION' | 'INCOMING'
  quantity: number
  reason?: string | null
  source_shipment_id?: string | null
  timestamp: string
}

export interface BackendInventoryAnalytics {
  item_count: number
  total_current_stock: number
  total_incoming_stock: number
  low_stock_count: number
}

export interface BackendInventoryShortagesResponse {
  type: string
  count: number
  items: BackendInventoryItem[]
}

export interface BackendShortagePredictionResult {
  product_id: string
  predicted_daily_demand: number
  predicted_stockout_date?: string | null
  days_until_stockout?: number | null
  shortage_probability: number
  risk_level: string
  recommended_reorder_quantity: number
  forecast_method?: string
  sample_size?: number
  demand_std_dev?: number
  timestamp?: string
  historical_consumption_used?: number[]
}

export interface BackendRestockRecommendationItem {
  id?: number
  product_name: string
  product_id: string
  unit?: string
  supplier_id?: string | null
  current_stock: number
  incoming_stock?: number
  minimum_stock_level?: number
  safety_stock?: number
  predicted_daily_demand?: number
  predicted_stockout_date?: string | null
  days_until_stockout?: number | null
  shortage_probability?: number
  recommended_reorder_quantity: number
  risk_level: string
  reason: string
  timestamp: string
}

export interface BackendRestockRecommendationsResponse {
  count: number
  items: BackendRestockRecommendationItem[]
}

export interface BackendSupplierEmailDraftRequest {
  supplier_id?: string
  supplier_name: string
  to_email: string
  product_id: string
  product_name: string
  alert_type: 'LOW_STOCK' | 'STOCKOUT' | 'RESTOCK_RECOMMENDATION'
  current_stock: number
  incoming_stock: number
  minimum_stock_level: number
  unit: string
  recommended_reorder_quantity: number
}

export interface BackendSupplierEmailDraftResponse {
  to: string
  subject: string
  body: string
  mailto_url: string
}

// --- Frontend Domain Types Adapted to Backend ---

export interface ShipmentEvent {
  id: string
  shipmentId: string
  status: ShipmentStatus
  statusCode: number
  location: string
  timestamp: string
  description: string
  updatedBy?: string
  verifiedOnChain: boolean
  txHash?: string
}

export interface Shipment {
  id: string
  numericId: number
  product: string
  quantity: number
  supplierId: string
  supplierName: string
  origin: string
  destination: string
  dispatchDate: string
  expectedDelivery: string
  actualDelivery?: string | null
  createdAt: string
  updatedAt: string
  status: ShipmentStatus
  statusCode: number
  progress: number
  distanceKm?: number | null
  weather?: string | null
  traffic?: string | null
  transportMode?: string | null
  delayProbability?: number | null
  riskLevel?: string | null
  predictedDelayDays?: number | null
  delayReason?: string
  events: ShipmentEvent[]
}

export interface Supplier {
  id: string
  name: string
  totalShipments: number
  deliveredShipments: number
  delayedShipments: number
  activeShipments: number
  onTimeDeliveryRate: number | null
  averageDelayDays: number | null
  reliabilityScore: number | null
  productsSupplied: string[]
  origins: string[]
}

export interface BlockchainTransaction {
  id: string
  shipmentId: string
  eventType: string
  blockHash: string
  blockNumber: number
  timestamp: string
  verificationStatus: 'VERIFIED' | 'FAILED'
  details?: Record<string, unknown>
}

export interface BlockchainSyncEvent {
  id: number
  operation: string
  entityType: string
  entityId: string
  status: 'PENDING' | 'SENT' | 'FAILED'
  attempts: number
  lastError?: string | null
  response?: Record<string, unknown> | null
  createdAt: string
  updatedAt: string
}

export interface AIInsight {
  id: string
  title: string
  summary: string
  severity: 'INFO' | 'WARNING' | 'CRITICAL'
  category: 'DELAY_RISK' | 'SUPPLIER_PERFORMANCE' | 'ROUTE_OPTIMIZATION' | 'INVENTORY_ALERT'
  relatedShipmentIds?: string[]
  relatedSupplierId?: string
  recommendation: string
  confidence: number
  generatedAt: string
}

export interface ChatMessage {
  id: string
  role: 'user' | 'assistant'
  content: string
  timestamp: string
  isSimulated?: boolean
  recommendations?: {
    title: string
    detail: string
    actionLabel?: string
    targetPath?: string
  }[]
}

export interface AppNotification {
  id: string
  title: string
  message: string
  type: 'info' | 'warning' | 'success' | 'error'
  timestamp: string
  read: boolean
  shipmentId?: string
}

export interface AppSettings {
  userName: string
  userRole: string
  storeName: string
  email: string
  compactMode: boolean
  reducedMotion: boolean
  showSimulatedBadges: boolean
  notifyDelays: boolean
  notifyDeliveries: boolean
  notifyBlockchain: boolean
  apiEndpoint: string
  wsEndpoint: string
}

export interface Coordinates {
  lat: number
  lng: number
}

export interface ShipmentTrackingData {
  shipmentId: string
  currentCoords: Coordinates
  originCoords: Coordinates
  destinationCoords: Coordinates
  routePath: Coordinates[]
  lastReportedLocation: string
  lastUpdated: string
  etaDeltaMinutes: number
  speedKmh: number
  isSimulated: true
}

export type TaskPriority = 'HIGH' | 'MEDIUM' | 'LOW'
export type TaskStatus = 'PENDING' | 'IN_PROGRESS' | 'COMPLETED' | 'OVERDUE'

export interface OperationTask {
  id: string
  title: string
  description: string
  priority: TaskPriority
  status: TaskStatus
  assignee: string
  dueAt: string
  relatedShipmentId?: string
}

export type ExceptionType =
  | 'DELAYED_TRANSIT'
  | 'FAILED_DELIVERY'
  | 'MISSING_UPDATE'
  | 'UNEXPECTED_STATUS'
  | 'SUPPLIER_ISSUE'

export interface ShipmentException {
  id: string
  shipmentId: string
  type: ExceptionType
  severity: 'HIGH' | 'MEDIUM' | 'LOW'
  summary: string
  status: 'OPEN' | 'IN_REVIEW' | 'RESOLVED'
  reportedAt: string
}
