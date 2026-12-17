import type {
  AIInsight,
  AppNotification,
  AppSettings,
  BlockchainTransaction,
} from '@/types'

export const INITIAL_BLOCKCHAIN_TXS: BlockchainTransaction[] = [
  {
    id: 'TX-901',
    shipmentId: 'KM-1025',
    eventType: 'OUT_FOR_DELIVERY',
    txHash: '0x3a4b5c6d7e8f9001a2b3c4d5e6f7a8b9c0d1e2f3a4b5c6d7e8f9a0b1c2d3e4f5',
    blockNumber: 18492014,
    network: 'Polygon Amoy Testnet',
    timestamp: '2026-12-17T05:10:12Z',
    verificationStatus: 'VERIFIED_DEMO',
    gasUsed: '0.00042 POL',
    isSimulated: true,
  },
  {
    id: 'TX-902',
    shipmentId: 'KM-1030',
    eventType: 'DELIVERED_POD',
    txHash: '0xc2d3e4f5a6b7c8d9e0f1a2b3c4d5e6f7a8b9c0d1e2f3a4b5c6d7e8f9a0b1c2d3',
    blockNumber: 18492108,
    network: 'Polygon Amoy Testnet',
    timestamp: '2026-12-17T06:50:28Z',
    verificationStatus: 'VERIFIED_DEMO',
    gasUsed: '0.00051 POL',
    isSimulated: true,
  },
  {
    id: 'TX-903',
    shipmentId: 'KM-1024',
    eventType: 'DELAY_TELEMETRY_LOG',
    txHash: '0xf1a2b3c4d5e6f7a8b9c0d1e2f3a4b5c6d7e8f9a0b1c2d3e4f5a6b7c8d9e0f1a2',
    blockNumber: 18492199,
    network: 'Polygon Amoy Testnet',
    timestamp: '2026-12-17T06:46:05Z',
    verificationStatus: 'PENDING_DEMO',
    gasUsed: '0.00038 POL',
    isSimulated: true,
  },
]

export const INITIAL_AI_INSIGHTS: AIInsight[] = [
  {
    id: 'AI-01',
    title: 'Simulated Advisory Placeholder',
    summary: 'Live AI predictions will appear once the ML service is connected.',
    severity: 'INFO',
    category: 'DELAY_RISK',
    recommendation: 'Monitor delayed shipments in Operations & Shipments.',
    confidence: 0.5,
    generatedAt: '2026-12-17T06:55:00Z',
    isSimulated: true,
  },
]

export const INITIAL_NOTIFICATIONS: AppNotification[] = []

export const DEFAULT_SETTINGS: AppSettings = {
  userName: 'Aarav Mehta',
  userRole: 'Retail Operations Lead',
  storeName: 'KiranaMate Central Hub — Bengaluru',
  email: 'aarav.mehta@kiranamate.demo',
  compactMode: false,
  reducedMotion: false,
  showSimulatedBadges: true,
  notifyDelays: true,
  notifyDeliveries: true,
  notifyBlockchain: false,
  apiEndpoint: 'http://localhost:8000',
  wsEndpoint: 'ws://localhost:8000/ws/shipments',
}
