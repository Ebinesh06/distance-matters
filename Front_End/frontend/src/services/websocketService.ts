export type WsConnectionState = 'SIMULATED_LIVE' | 'CONNECTING' | 'DISCONNECTED'

type StatusListener = (state: WsConnectionState) => void

class WebSocketService {
  private state: WsConnectionState = 'SIMULATED_LIVE'
  private listeners = new Set<StatusListener>()

  getState(): WsConnectionState {
    return this.state
  }

  subscribe(listener: StatusListener): () => void {
    this.listeners.add(listener)
    listener(this.state)
    return () => {
      this.listeners.delete(listener)
    }
  }

  setState(next: WsConnectionState): void {
    this.state = next
    for (const listener of this.listeners) {
      listener(this.state)
    }
  }
}

export const websocketService = new WebSocketService()
