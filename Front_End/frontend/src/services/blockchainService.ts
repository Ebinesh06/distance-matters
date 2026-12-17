import { INITIAL_BLOCKCHAIN_TXS } from '@/data/mockData'
import type { BlockchainTransaction } from '@/types'

const STORAGE_KEY = 'kiranamate_blockchain_txs_v1'

function readTxs(): BlockchainTransaction[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(INITIAL_BLOCKCHAIN_TXS))
      return INITIAL_BLOCKCHAIN_TXS
    }
    const parsed = JSON.parse(raw) as BlockchainTransaction[]
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : INITIAL_BLOCKCHAIN_TXS
  } catch {
    return INITIAL_BLOCKCHAIN_TXS
  }
}

function writeTxs(txs: BlockchainTransaction[]): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(txs))
  } catch {
    // Ignore storage quota errors
  }
}

function randomHex(length: number): string {
  const chars = '0123456789abcdef'
  let out = ''
  for (let i = 0; i < length; i++) {
    out += chars[Math.floor(Math.random() * chars.length)]
  }
  return out
}

export const blockchainService = {
  async list(): Promise<BlockchainTransaction[]> {
    // Future Polygon Amoy + FastAPI integration
    return readTxs()
  },

  async recordSimulatedEvent(
    shipmentId: string,
    eventType: string
  ): Promise<BlockchainTransaction> {
    const current = readTxs()
    const newTx: BlockchainTransaction = {
      id: `TX-${900 + current.length + 1}`,
      shipmentId,
      eventType,
      txHash: `0x${randomHex(64)}`,
      blockNumber: 18492200 + current.length * 7,
      network: 'Polygon Amoy Testnet',
      timestamp: new Date().toISOString(),
      verificationStatus: 'VERIFIED_DEMO',
      gasUsed: '0.00041 POL',
      isSimulated: true,
    }
    const updated = [newTx, ...current]
    writeTxs(updated)
    return newTx
  },

  async verifyPendingDemo(txId: string): Promise<BlockchainTransaction[]> {
    const current = readTxs()
    const updated = current.map((tx) =>
      tx.id === txId
        ? { ...tx, verificationStatus: 'VERIFIED_DEMO' as const }
        : tx
    )
    writeTxs(updated)
    return updated
  },
}
