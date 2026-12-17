import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { motion } from 'motion/react'
import { useQuery } from '@tanstack/react-query'
import {
  ArrowUpRight,
  CheckCircle2,
  Plus,
} from 'lucide-react'
import { useShipments, useUpdateShipmentStatus } from '@/hooks/useShipments'
import { useDashboardStats } from '@/hooks/useDashboard'
import { useAppState } from '@/hooks/useAppState'
import { aiService } from '@/services/aiService'
import { operationsService } from '@/services/operationsService'
import { CreateShipmentModal } from '@/components/shipments/CreateShipmentModal'
import { AnimatedNumber } from '@/components/ui/AnimatedNumber'
import { MagneticButton } from '@/components/ui/MagneticButton'
import { SpotlightCard } from '@/components/ui/SpotlightCard'
import { TiltCard } from '@/components/ui/TiltCard'
import { KineticHeading } from '@/components/ui/KineticHeading'
import { DemoBadge, StatusBadge } from '@/components/ui/StatusBadge'
import { cn, formatDateTime } from '@/lib/utils'
import type { OperationTask, ShipmentStatus, TaskPriority, TaskStatus } from '@/types'

const ASSIGNEES = ['Aarav Mehta', 'Priya Sharma', 'Vikram Rao', 'Meera Nair']

export function OperationsPage() {
  const navigate = useNavigate()
  const { pushToast } = useAppState()
  const { data: shipments = [] } = useShipments()
  const { data: dashboardStats } = useDashboardStats()
  const updateShipmentStatus = useUpdateShipmentStatus()

  const { data: aiInsights = [] } = useQuery({
    queryKey: ['ai-insights'],
    queryFn: () => aiService.getInsights(),
  })

  const [tasks, setTasks] = useState<OperationTask[]>(() =>
    operationsService.getTasks()
  )
  const [exceptions, setExceptions] = useState(() =>
    operationsService.getExceptions(shipments)
  )
  const [taskFilter, setTaskFilter] = useState<'ALL' | TaskStatus>('ALL')
  const [createModalOpen, setCreateModalOpen] = useState(false)

  const [quickShipId, setQuickShipId] = useState('KM-1024')
  const [quickStatus, setQuickStatus] = useState<ShipmentStatus>('IN_TRANSIT')
  const [newTaskTitle, setNewTaskTitle] = useState('')
  const [newTaskPriority, setNewTaskPriority] = useState<TaskPriority>('HIGH')

  useEffect(() => {
    if (shipments.length > 0 && !shipments.some((s) => s.id === quickShipId)) {
      setQuickShipId(shipments[0].id)
    }
  }, [shipments, quickShipId])

  useEffect(() => {
    if (shipments.length > 0) {
      setExceptions(operationsService.getExceptions(shipments))
    }
  }, [shipments])

  const activeShipmentsCount =
    dashboardStats?.active_shipments ??
    shipments.filter((s) =>
      ['CREATED', 'DISPATCHED', 'IN_TRANSIT', 'OUT_FOR_DELIVERY', 'DELAYED'].includes(
        s.status
      )
    ).length
  const pendingDispatchesCount =
    dashboardStats?.status_breakdown?.CREATED ??
    shipments.filter((s) => s.status === 'CREATED').length
  const delayedCount =
    dashboardStats?.delayed_count ??
    shipments.filter((s) => s.status === 'DELAYED').length
  const openExceptions = exceptions.filter((e) => e.status !== 'RESOLVED')
  const deliveredCount =
    dashboardStats?.delivered_count ??
    shipments.filter((s) => s.status === 'DELIVERED').length

  const filteredTasks = useMemo(() => {
    if (taskFilter === 'ALL') return tasks
    return tasks.filter((t) => t.status === taskFilter)
  }, [tasks, taskFilter])

  const recentUpdates = dashboardStats?.recent_updates ?? []

  const handleTaskStatusChange = (taskId: string, status: TaskStatus) => {
    const next = operationsService.updateTaskStatus(taskId, status)
    setTasks(next)
    pushToast({
      title: `Task ${taskId} updated`,
      description: `Status set to ${status.replaceAll('_', ' ')}.`,
      variant: status === 'COMPLETED' ? 'success' : 'default',
    })
  }

  const handleTaskAssigneeChange = (taskId: string, assignee: string) => {
    const next = operationsService.updateTaskAssignee(taskId, assignee)
    setTasks(next)
    pushToast({
      title: `Task ${taskId} assigned`,
      description: `Assigned to ${assignee}.`,
    })
  }

  const handleCreateTask = (e: React.FormEvent) => {
    e.preventDefault()
    if (!newTaskTitle.trim()) return
    const next = operationsService.createTask({
      title: newTaskTitle.trim(),
      description: 'Created from Operations Command Centre.',
      priority: newTaskPriority,
      status: 'PENDING',
      assignee: 'Aarav Mehta',
      dueAt: new Date(Date.now() + 4 * 3600 * 1000).toISOString(),
    })
    setTasks(next)
    setNewTaskTitle('')
    pushToast({
      title: 'Operational Task Added',
      description: 'Task queued in active operations.',
      variant: 'success',
    })
  }

  const handleExceptionStatus = (
    id: string,
    status: 'OPEN' | 'IN_REVIEW' | 'RESOLVED'
  ) => {
    const next = operationsService.updateExceptionStatus(id, status, shipments)
    setExceptions(next)
    pushToast({
      title: `Exception ${id} marked ${status.replaceAll('_', ' ')}`,
      variant: status === 'RESOLVED' ? 'success' : 'default',
    })
  }

  const overviewCards = [
    { label: 'Active Shipments', value: activeShipmentsCount, highlight: false },
    { label: 'Pending Dispatches', value: pendingDispatchesCount, highlight: false },
    { label: 'Delayed Orders', value: delayedCount, highlight: true },
    { label: 'Open Exceptions', value: openExceptions.length, highlight: true },
    { label: 'Verified Deliveries', value: deliveredCount, highlight: false },
  ]

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <KineticHeading
            text="Operations Command Centre"
            className="text-xl sm:text-2xl font-semibold tracking-tight text-[#202630]"
          />
          <p className="text-xs sm:text-sm text-[#66717E] mt-0.5">
            Active shipment monitoring, quick status updates, and dispatch coordination.
          </p>
        </div>

        <MagneticButton
          variant="primary"
          size="md"
          onClick={() => setCreateModalOpen(true)}
        >
          <Plus className="w-4 h-4" />
          Dispatch Shipment
        </MagneticButton>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3.5">
        {overviewCards.map((card, i) => (
          <motion.div
            key={card.label}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.04 }}
          >
            <TiltCard maxTilt={3.5}>
              <SpotlightCard className="rounded-2xl p-4 h-full">
                <p className="text-[11px] font-medium text-[#66717E]">
                  {card.label}
                </p>
                <p
                  className={cn(
                    'text-2xl font-semibold mt-1.5 font-mono',
                    card.highlight ? 'text-[#F47732]' : 'text-[#202630]'
                  )}
                >
                  <AnimatedNumber value={card.value} />
                </p>
              </SpotlightCard>
            </TiltCard>
          </motion.div>
        ))}
      </div>

      <div className="surface-card rounded-2xl p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
        <span className="text-xs font-medium text-[#202630]">
          Quick Shipment Status Update
        </span>
        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Select shipment to update"
            value={quickShipId}
            onChange={(e) => setQuickShipId(e.target.value)}
            className="h-9 px-3 rounded-lg bg-[#F3F5F7] border border-[#E4E8EC] text-xs text-[#202630]"
          >
            {shipments.map((s) => (
              <option key={s.id} value={s.id}>
                {s.id} — {s.product}
              </option>
            ))}
          </select>
          <select
            aria-label="Select new shipment status"
            value={quickStatus}
            onChange={(e) => setQuickStatus(e.target.value as ShipmentStatus)}
            className="h-9 px-3 rounded-lg bg-[#F3F5F7] border border-[#E4E8EC] text-xs text-[#202630]"
          >
            <option value="CREATED">CREATED</option>
            <option value="DISPATCHED">DISPATCHED</option>
            <option value="IN_TRANSIT">IN TRANSIT</option>
            <option value="OUT_FOR_DELIVERY">OUT FOR DELIVERY</option>
            <option value="DELIVERED">DELIVERED</option>
            <option value="DELAYED">DELAYED</option>
            <option value="CANCELLED">CANCELLED</option>
          </select>
          <MagneticButton
            variant="secondary"
            size="sm"
            disabled={updateShipmentStatus.isPending || !quickShipId}
            onClick={() =>
              updateShipmentStatus.mutate({
                id: quickShipId,
                status: quickStatus,
              })
            }
          >
            Apply Update
          </MagneticButton>
          <MagneticButton
            variant="ghost"
            size="sm"
            onClick={() => navigate(`/shipments/${quickShipId}`)}
          >
            Inspect
          </MagneticButton>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        <SpotlightCard className="rounded-2xl p-5 flex flex-col gap-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-sm font-semibold text-[#202630]">
                  Priority Tasks
                </h3>
                <DemoBadge label="LOCAL WORKSPACE" />
              </div>
              <p className="text-xs text-[#66717E]">
                {tasks.filter((t) => t.status === 'PENDING').length} pending •{' '}
                {tasks.filter((t) => t.status === 'OVERDUE').length} overdue
              </p>
            </div>
            <div className="flex flex-wrap gap-1">
              {(['ALL', 'PENDING', 'IN_PROGRESS', 'OVERDUE', 'COMPLETED'] as const).map(
                (st) => (
                  <MagneticButton
                    key={st}
                    variant={taskFilter === st ? 'danger' : 'ghost'}
                    size="xs"
                    strength={0.14}
                    onClick={() => setTaskFilter(st)}
                    className="font-mono text-[10px]"
                  >
                    {st.replaceAll('_', ' ')}
                  </MagneticButton>
                )
              )}
            </div>
          </div>

          <form onSubmit={handleCreateTask} className="flex gap-2">
            <input
              type="text"
              value={newTaskTitle}
              onChange={(e) => setNewTaskTitle(e.target.value)}
              placeholder="Add operational task..."
              className="flex-1 h-9 px-3 rounded-lg bg-[#F3F5F7] border border-[#E4E8EC] text-xs text-[#202630] placeholder:text-[#66717E] focus:outline-none focus:border-[#F47732]"
            />
            <select
              value={newTaskPriority}
              onChange={(e) => setNewTaskPriority(e.target.value as TaskPriority)}
              className="h-9 px-2 rounded-lg bg-[#F3F5F7] border border-[#E4E8EC] text-xs text-[#202630]"
            >
              <option value="HIGH">High</option>
              <option value="MEDIUM">Med</option>
              <option value="LOW">Low</option>
            </select>
            <MagneticButton type="submit" variant="secondary" size="sm">
              Add
            </MagneticButton>
          </form>

          <div className="divide-y divide-[#E4E8EC] max-h-[360px] overflow-y-auto pr-1">
            {filteredTasks.map((task) => (
              <div key={task.id} className="py-3 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="font-mono text-[10px] text-[#66717E]">
                      {task.id}
                    </span>
                    <span
                      className={cn(
                        'text-[10px] font-mono font-semibold',
                        task.priority === 'HIGH'
                          ? 'text-[#F47732]'
                          : 'text-[#66717E]'
                      )}
                    >
                      {task.priority}
                    </span>
                    {task.relatedShipmentId && (
                      <Link
                        to={`/shipments/${task.relatedShipmentId}`}
                        className="text-[10px] font-mono text-[#F47732] hover:underline"
                      >
                        {task.relatedShipmentId}
                      </Link>
                    )}
                  </div>
                </div>
                <p
                  className={cn(
                    'text-xs font-medium text-[#202630]',
                    task.status === 'COMPLETED' && 'line-through opacity-55'
                  )}
                >
                  {task.title}
                </p>

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <select
                    aria-label={`Assign ${task.id}`}
                    value={task.assignee}
                    onChange={(e) =>
                      handleTaskAssigneeChange(task.id, e.target.value)
                    }
                    className="h-7 px-2 rounded bg-[#F3F5F7] border border-[#E4E8EC] text-[11px] text-[#66717E]"
                  >
                    {ASSIGNEES.map((a) => (
                      <option key={a} value={a}>
                        {a}
                      </option>
                    ))}
                  </select>

                  <select
                    aria-label={`Status for ${task.id}`}
                    value={task.status}
                    onChange={(e) =>
                      handleTaskStatusChange(task.id, e.target.value as TaskStatus)
                    }
                    className="h-7 px-2 rounded bg-[#F3F5F7] border border-[#E4E8EC] text-[11px] font-mono text-[#202630]"
                  >
                    <option value="PENDING">PENDING</option>
                    <option value="IN_PROGRESS">IN PROGRESS</option>
                    <option value="OVERDUE">OVERDUE</option>
                    <option value="COMPLETED">COMPLETED</option>
                  </select>
                </div>
              </div>
            ))}
          </div>
        </SpotlightCard>

        <SpotlightCard className="rounded-2xl p-5 flex flex-col gap-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-semibold text-[#202630]">
                Delivery Exceptions &amp; Delay Alerts
              </h3>
              <p className="text-xs text-[#66717E]">
                Derived from delayed shipments &amp; local review workflow
              </p>
            </div>
            <span className="text-xs font-mono text-[#F47732]">
              {openExceptions.length} Open
            </span>
          </div>

          <div className="divide-y divide-[#E4E8EC] max-h-[420px] overflow-y-auto pr-1">
            {exceptions.map((ex) => (
              <div key={ex.id} className="py-3.5 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs font-semibold text-[#202630]">
                      {ex.shipmentId}
                    </span>
                    <span className="text-[10px] font-mono text-[#66717E]">
                      {ex.type.replaceAll('_', ' ')}
                    </span>
                  </div>
                  <span
                    className={cn(
                      'text-[10px] font-mono px-2 py-0.5 rounded-full border',
                      ex.status === 'RESOLVED'
                        ? 'bg-[#202630] text-white border-[#202630]'
                        : 'bg-[#F47732]/10 text-[#B44A12] border-[#F47732]/30'
                    )}
                  >
                    {ex.status.replaceAll('_', ' ')}
                  </span>
                </div>

                <p className="text-xs text-[#66717E] leading-relaxed">
                  {ex.summary}
                </p>

                <div className="flex items-center justify-between gap-2">
                  <Link
                    to={`/shipments/${ex.shipmentId}`}
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-[#F47732] hover:underline"
                  >
                    Inspect Shipment <ArrowUpRight className="w-3 h-3" />
                  </Link>

                  <div className="flex items-center gap-1.5">
                    {ex.status !== 'IN_REVIEW' && ex.status !== 'RESOLVED' && (
                      <MagneticButton
                        variant="secondary"
                        size="xs"
                        onClick={() => handleExceptionStatus(ex.id, 'IN_REVIEW')}
                      >
                        Start Review
                      </MagneticButton>
                    )}
                    {ex.status !== 'RESOLVED' && (
                      <MagneticButton
                        variant="danger"
                        size="xs"
                        onClick={() => handleExceptionStatus(ex.id, 'RESOLVED')}
                      >
                        <CheckCircle2 className="w-3 h-3" />
                        Resolve
                      </MagneticButton>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </SpotlightCard>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <SpotlightCard className="rounded-2xl p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-sm font-semibold text-[#202630]">
                Operational Activity History
              </h3>
              <p className="text-xs text-[#66717E]">
                Live shipment history log from backend database
              </p>
            </div>
          </div>

          {recentUpdates.length === 0 ? (
            <p className="text-xs text-[#66717E] py-6 text-center">
              No recent activity entries recorded.
            </p>
          ) : (
            <div className="space-y-3.5">
              {recentUpdates.slice(0, 7).map((evt) => (
                <div
                  key={evt.id}
                  className="flex items-start gap-3 pb-3 border-b border-[#E4E8EC] last:border-0 last:pb-0"
                >
                  <div className="w-2 h-2 rounded-full bg-[#F47732] mt-1.5 shrink-0" />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <Link
                          to={`/shipments/${evt.shipment_id}`}
                          className="font-mono text-xs font-semibold text-[#F47732] hover:underline"
                        >
                          {evt.shipment_id}
                        </Link>
                        <StatusBadge status={evt.status} />
                      </div>
                      <span className="text-[10px] font-mono text-[#66717E]">
                        {formatDateTime(evt.timestamp)}
                      </span>
                    </div>
                    <p className="text-xs text-[#202630] mt-1">
                      {evt.remarks || `Status updated to ${evt.status}`}
                    </p>
                    <p className="text-[11px] text-[#66717E] mt-0.5">
                      {evt.location || 'Checkpoint'}
                      {evt.updated_by ? ` • ${evt.updated_by}` : ''}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </SpotlightCard>

        <SpotlightCard className="rounded-2xl p-5 border-l-4 border-l-[#F47732]">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-sm font-semibold text-[#202630]">
                Operational Risk Briefings
              </h3>
              <p className="text-[11px] text-[#66717E]">
                Database-derived risk briefings — not trained AI predictions
              </p>
            </div>
            <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-[#202630] text-white">
              BACKEND ANALYTICS
            </span>
          </div>

          <div className="divide-y divide-[#E4E8EC]">
            {aiInsights.map((ins) => (
              <div key={ins.id} className="py-3 first:pt-0 last:pb-0 space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-semibold text-[#202630]">
                    {ins.title}
                  </p>
                  <span className="text-[10px] font-mono text-[#66717E]">
                    {Math.round(ins.confidence * 100)}% conf.
                  </span>
                </div>
                <p className="text-xs text-[#66717E] leading-relaxed">
                  {ins.summary}
                </p>
                <p className="text-[11px] font-medium text-[#F47732]">
                  Recommended: {ins.recommendation}
                </p>
              </div>
            ))}
          </div>

          <div className="pt-4 flex justify-end">
            <MagneticButton
              variant="secondary"
              size="sm"
              onClick={() => navigate('/ai')}
            >
              Open Supply-Chain Copilot
            </MagneticButton>
          </div>
        </SpotlightCard>
      </div>

      <CreateShipmentModal
        open={createModalOpen}
        onClose={() => setCreateModalOpen(false)}
      />
    </div>
  )
}
