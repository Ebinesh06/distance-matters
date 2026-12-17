import type { OperationTask, Shipment, ShipmentException, TaskStatus } from '@/types'

const TASKS_STORAGE_KEY = 'kiranamate_ops_tasks_v1'
const EXCEPTIONS_STORAGE_KEY = 'kiranamate_ops_exceptions_v1'

const INITIAL_TASKS: OperationTask[] = [
  {
    id: 'TSK-101',
    title: 'Verify secondary reefer telemetry on KM-1024',
    description: 'Confirm compressor stability at Hosur checkpost and notify Indiranagar Kirana Mart.',
    priority: 'HIGH',
    status: 'IN_PROGRESS',
    assignee: 'Aarav Mehta',
    dueAt: '2026-12-17T11:30:00Z',
    relatedShipmentId: 'KM-1024',
  },
  {
    id: 'TSK-102',
    title: 'Assign evening dock slot for KM-1031',
    description: 'Coordinate Sanand FMCG carrier pickup window before 17:00.',
    priority: 'MEDIUM',
    status: 'PENDING',
    assignee: 'Priya Sharma',
    dueAt: '2026-12-17T16:00:00Z',
    relatedShipmentId: 'KM-1031',
  },
  {
    id: 'TSK-103',
    title: 'Reroute Salem-Chennai monsoon corridor',
    description: 'Contact Kaveri Grain fleet lead for Krishnagiri express bypass.',
    priority: 'HIGH',
    status: 'OVERDUE',
    assignee: 'Vikram Rao',
    dueAt: '2026-12-17T08:00:00Z',
    relatedShipmentId: 'KM-1028',
  },
  {
    id: 'TSK-104',
    title: 'Audit digital POD for KM-1030',
    description: 'Verify chilled temperature log at HSR Layout Kirana Plus.',
    priority: 'LOW',
    status: 'COMPLETED',
    assignee: 'Aarav Mehta',
    dueAt: '2026-12-17T09:00:00Z',
    relatedShipmentId: 'KM-1030',
  },
]

const INITIAL_EXCEPTIONS: ShipmentException[] = [
  {
    id: 'EXC-201',
    shipmentId: 'KM-1024',
    type: 'DELAYED_TRANSIT',
    severity: 'HIGH',
    summary: 'Reefer compressor calibration alert at Hosur checkpost (+3.5h ETA shift).',
    status: 'OPEN',
    reportedAt: '2026-12-17T06:45:00Z',
  },
  {
    id: 'EXC-202',
    shipmentId: 'KM-1028',
    type: 'SUPPLIER_ISSUE',
    severity: 'MEDIUM',
    summary: 'Monsoon weather hold along Salem-Vellore highway impacting Kaveri Grain dispatch.',
    status: 'IN_REVIEW',
    reportedAt: '2026-12-17T06:15:00Z',
  },
  {
    id: 'EXC-203',
    shipmentId: 'KM-1033',
    type: 'FAILED_DELIVERY',
    severity: 'LOW',
    summary: 'Pre-dispatch cancellation requested by Vashi Retail Co-op due to surplus stock.',
    status: 'RESOLVED',
    reportedAt: '2026-12-15T14:00:00Z',
  },
]

export const operationsService = {
  getTasks(): OperationTask[] {
    try {
      const raw = localStorage.getItem(TASKS_STORAGE_KEY)
      if (!raw) {
        localStorage.setItem(TASKS_STORAGE_KEY, JSON.stringify(INITIAL_TASKS))
        return INITIAL_TASKS
      }
      return JSON.parse(raw) as OperationTask[]
    } catch {
      return INITIAL_TASKS
    }
  },

  saveTasks(tasks: OperationTask[]): OperationTask[] {
    try {
      localStorage.setItem(TASKS_STORAGE_KEY, JSON.stringify(tasks))
    } catch {
      // Ignore storage errors
    }
    return tasks
  },

  updateTaskStatus(taskId: string, status: TaskStatus): OperationTask[] {
    const tasks = this.getTasks().map((t) =>
      t.id === taskId ? { ...t, status } : t
    )
    return this.saveTasks(tasks)
  },

  updateTaskAssignee(taskId: string, assignee: string): OperationTask[] {
    const tasks = this.getTasks().map((t) =>
      t.id === taskId ? { ...t, assignee } : t
    )
    return this.saveTasks(tasks)
  },

  createTask(task: Omit<OperationTask, 'id'>): OperationTask[] {
    const current = this.getTasks()
    const newTask: OperationTask = {
      ...task,
      id: `TSK-${101 + current.length}`,
    }
    return this.saveTasks([newTask, ...current])
  },

  getExceptions(shipments: Shipment[]): ShipmentException[] {
    try {
      const raw = localStorage.getItem(EXCEPTIONS_STORAGE_KEY)
      let base: ShipmentException[] = raw
        ? (JSON.parse(raw) as ShipmentException[])
        : INITIAL_EXCEPTIONS

      // Also surface any newly delayed shipments automatically
      for (const s of shipments) {
        if (
          s.status === 'DELAYED' &&
          !base.some((e) => e.shipmentId === s.id)
        ) {
          base = [
            {
              id: `EXC-${Date.now().toString().slice(-4)}`,
              shipmentId: s.id,
              type: 'DELAYED_TRANSIT',
              severity: 'HIGH',
              summary: s.delayReason || 'Shipment flagged as delayed in transit.',
              status: 'OPEN',
              reportedAt: s.updatedAt,
            },
            ...base,
          ]
        }
      }
      localStorage.setItem(EXCEPTIONS_STORAGE_KEY, JSON.stringify(base))
      return base
    } catch {
      return INITIAL_EXCEPTIONS
    }
  },

  updateExceptionStatus(
    exceptionId: string,
    status: 'OPEN' | 'IN_REVIEW' | 'RESOLVED',
    shipments: Shipment[]
  ): ShipmentException[] {
    const next = this.getExceptions(shipments).map((ex) =>
      ex.id === exceptionId ? { ...ex, status } : ex
    )
    try {
      localStorage.setItem(EXCEPTIONS_STORAGE_KEY, JSON.stringify(next))
    } catch {
      // Ignore
    }
    return next
  },
}
