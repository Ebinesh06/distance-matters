import type { AppNotification, AppSettings } from '@/types'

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
