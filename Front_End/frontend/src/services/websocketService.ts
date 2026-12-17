import { WS_BASE_URL } from '@/services/apiClient'

export type WsConnectionState =
  | 'CONNECTED'
  | 'CONNECTING'
  | 'POLLING_FALLBACK'
  | 'DISCONNECTED'

export interface WsServerMessage {
  event: string
  timestamp: string
  data?: Record<string, unknown>
}

type StatusListener = (state: WsConnectionState) => void
type MessageListener = (message: WsServerMessage) => void

class WebSocketService {
  private ws: WebSocket | null = null
  private state: WsConnectionState = 'DISCONNECTED'
  private statusListeners = new Set<StatusListener>()
  private messageListeners = new Set<MessageListener>()
  private reconnectAttempts = 0
  private reconnectTimer: number | null = null
  private pingTimer: number | null = null
  private shouldReconnect = false

  getState(): WsConnectionState {
    return this.state
  }

  subscribe(listener: StatusListener): () => void {
    this.statusListeners.add(listener)
    listener(this.state)
    return () => {
      this.statusListeners.delete(listener)
    }
  }

  subscribeMessages(listener: MessageListener): () => void {
    this.messageListeners.add(listener)
    return () => {
      this.messageListeners.delete(listener)
    }
  }

  private setState(next: WsConnectionState): void {
    if (this.state === next) return
    this.state = next
    for (const listener of this.statusListeners) {
      listener(this.state)
    }
  }

  private clearTimers(): void {
    if (this.reconnectTimer !== null) {
      window.clearTimeout(this.reconnectTimer)
      this.reconnectTimer = null
    }
    if (this.pingTimer !== null) {
      window.clearInterval(this.pingTimer)
      this.pingTimer = null
    }
  }

  connect(): void {
    if (typeof window === 'undefined' || typeof WebSocket === 'undefined') {
      this.setState('POLLING_FALLBACK')
      return
    }
    if (
      this.ws &&
      (this.ws.readyState === WebSocket.OPEN ||
        this.ws.readyState === WebSocket.CONNECTING)
    ) {
      return
    }

    this.shouldReconnect = true
    this.clearTimers()
    this.setState(this.reconnectAttempts > 0 ? 'POLLING_FALLBACK' : 'CONNECTING')

    try {
      const socket = new WebSocket(WS_BASE_URL)
      this.ws = socket

      socket.onopen = () => {
        this.reconnectAttempts = 0
        this.setState('CONNECTED')
        this.pingTimer = window.setInterval(() => {
          if (socket.readyState === WebSocket.OPEN) {
            socket.send('ping')
          }
        }, 25_000)
      }

      socket.onmessage = (event) => {
        try {
          const parsed = JSON.parse(String(event.data)) as WsServerMessage
          if (parsed && typeof parsed.event === 'string') {
            for (const listener of this.messageListeners) {
              listener(parsed)
            }
          }
        } catch {
          // Ignore malformed non-JSON messages
        }
      }

      socket.onerror = () => {
        // Error will be followed by onclose; switch to polling fallback immediately
        this.setState('POLLING_FALLBACK')
      }

      socket.onclose = () => {
        this.ws = null
        this.clearTimers()
        if (!this.shouldReconnect) {
          this.setState('DISCONNECTED')
          return
        }
        this.setState('POLLING_FALLBACK')
        const delayMs = Math.min(20_000, 1500 * Math.pow(2, this.reconnectAttempts))
        this.reconnectAttempts += 1
        this.reconnectTimer = window.setTimeout(() => {
          this.connect()
        }, delayMs)
      }
    } catch {
      this.setState('POLLING_FALLBACK')
    }
  }

  disconnect(): void {
    this.shouldReconnect = false
    this.clearTimers()
    if (this.ws) {
      this.ws.close()
      this.ws = null
    }
    this.setState('DISCONNECTED')
  }
}

export const websocketService = new WebSocketService()
