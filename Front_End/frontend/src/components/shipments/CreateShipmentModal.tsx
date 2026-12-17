import { useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { X } from 'lucide-react'
import { useSuppliers } from '@/hooks/useSuppliers'
import { useCreateShipment } from '@/hooks/useShipments'
import { MagneticButton } from '@/components/ui/MagneticButton'
import type { ShipmentStatus } from '@/types'

interface CreateShipmentModalProps {
  open: boolean
  onClose: () => void
}

function toLocalDateTimeInput(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`
}

export function CreateShipmentModal({ open, onClose }: CreateShipmentModalProps) {
  const { data: suppliers = [] } = useSuppliers()
  const createShipment = useCreateShipment()

  const [shipmentId, setShipmentId] = useState('')
  const [productName, setProductName] = useState('')
  const [supplierName, setSupplierName] = useState('Bilt Graphic Paper Products')
  const [supplierId, setSupplierId] = useState('SUP001')
  const [origin, setOrigin] = useState('Ballarpur, Maharashtra')
  const [destination, setDestination] = useState('')
  const [quantity, setQuantity] = useState('250')
  const [dispatchDate, setDispatchDate] = useState(() =>
    toLocalDateTimeInput(new Date())
  )
  const [expectedDelivery, setExpectedDelivery] = useState(() =>
    toLocalDateTimeInput(new Date(Date.now() + 48 * 3600 * 1000))
  )
  const [status, setStatus] = useState<ShipmentStatus>('CREATED')
  const [location, setLocation] = useState('')
  const [remarks, setRemarks] = useState('')
  const [transportMode, setTransportMode] = useState('Truck')
  const [distanceKm, setDistanceKm] = useState('')
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (suppliers.length > 0 && !suppliers.some((s) => s.name === supplierName)) {
      const first = suppliers[0]
      setSupplierName(first.name)
      setSupplierId(first.id)
      if (first.origins[0]) {
        setOrigin(first.origins[0])
      }
    }
  }, [suppliers, supplierName])

  const handleSupplierChange = (selectedName: string) => {
    setSupplierName(selectedName)
    const sup = suppliers.find((s) => s.name === selectedName)
    if (sup) {
      setSupplierId(sup.id)
      if (sup.origins[0]) {
        setOrigin(sup.origins[0])
      }
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)

    const qtyNum = Number(quantity)
    const distNum = distanceKm.trim() ? Number(distanceKm) : undefined

    if (
      productName.trim().length < 2 ||
      supplierName.trim().length < 2 ||
      origin.trim().length < 2 ||
      destination.trim().length < 2
    ) {
      setError(
        'Product name, supplier, origin, and destination must each be at least 2 characters.'
      )
      return
    }
    if (Number.isNaN(qtyNum) || !Number.isInteger(qtyNum) || qtyNum <= 0) {
      setError('Quantity must be a positive whole number.')
      return
    }
    if (distNum !== undefined && (Number.isNaN(distNum) || distNum <= 0)) {
      setError('Distance (km) must be greater than 0.')
      return
    }

    const dispatchDt = new Date(dispatchDate)
    const expectedDt = new Date(expectedDelivery)
    if (Number.isNaN(dispatchDt.getTime()) || Number.isNaN(expectedDt.getTime())) {
      setError('Please provide valid dispatch and expected delivery dates.')
      return
    }
    if (expectedDt < dispatchDt) {
      setError('Expected delivery must be on or after the dispatch date.')
      return
    }

    try {
      await createShipment.mutateAsync({
        ...(shipmentId.trim() ? { shipment_id: shipmentId.trim().toUpperCase() } : {}),
        product_name: productName.trim(),
        supplier: supplierName.trim(),
        supplier_id: supplierId.trim() || undefined,
        origin: origin.trim(),
        destination: destination.trim(),
        quantity: qtyNum,
        dispatch_date: dispatchDt.toISOString(),
        expected_delivery: expectedDt.toISOString(),
        status,
        location: location.trim() || undefined,
        remarks: remarks.trim() || undefined,
        transport_mode: transportMode.trim() || undefined,
        distance_km: distNum,
      })

      setShipmentId('')
      setProductName('')
      setDestination('')
      setLocation('')
      setRemarks('')
      setDistanceKm('')
      onClose()
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Failed to create shipment in backend.'
      )
    }
  }

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-[#202630]/40 backdrop-blur-xs"
          />

          <motion.div
            role="dialog"
            aria-modal="true"
            aria-labelledby="create-shipment-title"
            initial={{ opacity: 0, scale: 0.95, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 8 }}
            transition={{ type: 'spring', stiffness: 360, damping: 28 }}
            className="relative z-10 w-full max-w-xl surface-card border border-[#E4E8EC] rounded-2xl shadow-2xl overflow-hidden max-h-[90vh] flex flex-col"
          >
            <div className="px-6 py-4 border-b border-[#E4E8EC] bg-[#F3F5F7] flex items-center justify-between">
              <div>
                <h2
                  id="create-shipment-title"
                  className="text-base font-semibold text-[#202630]"
                >
                  Dispatch New Shipment
                </h2>
                <p className="text-xs text-[#66717E] mt-0.5">
                  Persisted directly to the FastAPI SQLite database.
                </p>
              </div>
              <MagneticButton
                variant="ghost"
                size="xs"
                onClick={onClose}
                aria-label="Close modal"
                className="p-1.5"
              >
                <X className="w-4 h-4" />
              </MagneticButton>
            </div>

            <form
              onSubmit={handleSubmit}
              className="p-6 overflow-y-auto space-y-4 bg-white"
            >
              {error && (
                <div className="rounded-lg bg-[#F47732]/10 border border-[#F47732]/30 px-3.5 py-2.5 text-xs text-[#B44A12]">
                  {error}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-[#66717E] mb-1.5">
                    Product Name *
                  </label>
                  <input
                    type="text"
                    value={productName}
                    onChange={(e) => setProductName(e.target.value)}
                    placeholder="e.g. A4 Copier Paper 75 GSM (500 Sheets/Ream)"
                    className="w-full h-9 px-3 rounded-lg bg-[#F3F5F7] border border-[#E4E8EC] text-sm text-[#202630] placeholder:text-[#66717E] focus:outline-none focus:border-[#F47732]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#66717E] mb-1.5">
                    Shipment ID (optional)
                  </label>
                  <input
                    type="text"
                    value={shipmentId}
                    onChange={(e) => setShipmentId(e.target.value)}
                    placeholder="Auto-generated (e.g. KM-1041)"
                    className="w-full h-9 px-3 rounded-lg bg-[#F3F5F7] border border-[#E4E8EC] text-sm font-mono text-[#202630] placeholder:text-[#66717E] focus:outline-none focus:border-[#F47732]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#66717E] mb-1.5">
                    Supplier *
                  </label>
                  {suppliers.length > 0 ? (
                    <select
                      value={supplierName}
                      onChange={(e) => handleSupplierChange(e.target.value)}
                      className="w-full h-9 px-3 rounded-lg bg-[#F3F5F7] border border-[#E4E8EC] text-sm text-[#202630] focus:outline-none focus:border-[#F47732]"
                    >
                      {suppliers.map((s) => (
                        <option key={s.id} value={s.name}>
                          {s.name} ({s.id})
                        </option>
                      ))}
                    </select>
                  ) : (
                    <input
                      type="text"
                      value={supplierName}
                      onChange={(e) => setSupplierName(e.target.value)}
                      className="w-full h-9 px-3 rounded-lg bg-[#F3F5F7] border border-[#E4E8EC] text-sm text-[#202630] focus:outline-none focus:border-[#F47732]"
                    />
                  )}
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#66717E] mb-1.5">
                    Origin *
                  </label>
                  <input
                    type="text"
                    value={origin}
                    onChange={(e) => setOrigin(e.target.value)}
                    placeholder="e.g. Ballarpur, Maharashtra"
                    className="w-full h-9 px-3 rounded-lg bg-[#F3F5F7] border border-[#E4E8EC] text-sm text-[#202630] focus:outline-none focus:border-[#F47732]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#66717E] mb-1.5">
                    Destination *
                  </label>
                  <input
                    type="text"
                    value={destination}
                    onChange={(e) => setDestination(e.target.value)}
                    placeholder="e.g. Pune Kirana Hub, Maharashtra"
                    className="w-full h-9 px-3 rounded-lg bg-[#F3F5F7] border border-[#E4E8EC] text-sm text-[#202630] placeholder:text-[#66717E] focus:outline-none focus:border-[#F47732]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#66717E] mb-1.5">
                    Quantity *
                  </label>
                  <input
                    type="number"
                    min="1"
                    step="1"
                    value={quantity}
                    onChange={(e) => setQuantity(e.target.value)}
                    className="w-full h-9 px-3 rounded-lg bg-[#F3F5F7] border border-[#E4E8EC] text-sm text-[#202630] focus:outline-none focus:border-[#F47732]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#66717E] mb-1.5">
                    Initial Status
                  </label>
                  <select
                    value={status}
                    onChange={(e) => setStatus(e.target.value as ShipmentStatus)}
                    className="w-full h-9 px-3 rounded-lg bg-[#F3F5F7] border border-[#E4E8EC] text-sm text-[#202630] focus:outline-none focus:border-[#F47732]"
                  >
                    <option value="CREATED">CREATED</option>
                    <option value="DISPATCHED">DISPATCHED</option>
                    <option value="IN_TRANSIT">IN TRANSIT</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#66717E] mb-1.5">
                    Dispatch Date *
                  </label>
                  <input
                    type="datetime-local"
                    value={dispatchDate}
                    onChange={(e) => setDispatchDate(e.target.value)}
                    className="w-full h-9 px-3 rounded-lg bg-[#F3F5F7] border border-[#E4E8EC] text-sm text-[#202630] focus:outline-none focus:border-[#F47732]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#66717E] mb-1.5">
                    Expected Delivery *
                  </label>
                  <input
                    type="datetime-local"
                    value={expectedDelivery}
                    onChange={(e) => setExpectedDelivery(e.target.value)}
                    className="w-full h-9 px-3 rounded-lg bg-[#F3F5F7] border border-[#E4E8EC] text-sm text-[#202630] focus:outline-none focus:border-[#F47732]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#66717E] mb-1.5">
                    Transport Mode
                  </label>
                  <select
                    value={transportMode}
                    onChange={(e) => setTransportMode(e.target.value)}
                    className="w-full h-9 px-3 rounded-lg bg-[#F3F5F7] border border-[#E4E8EC] text-sm text-[#202630] focus:outline-none focus:border-[#F47732]"
                  >
                    <option value="Truck">Truck</option>
                    <option value="Rail">Rail</option>
                    <option value="Van">Van</option>
                    <option value="Express">Express</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#66717E] mb-1.5">
                    Distance (km, optional)
                  </label>
                  <input
                    type="number"
                    min="1"
                    step="0.1"
                    value={distanceKm}
                    onChange={(e) => setDistanceKm(e.target.value)}
                    placeholder="e.g. 450"
                    className="w-full h-9 px-3 rounded-lg bg-[#F3F5F7] border border-[#E4E8EC] text-sm text-[#202630] placeholder:text-[#66717E] focus:outline-none focus:border-[#F47732]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#66717E] mb-1.5">
                    Initial Checkpoint (optional)
                  </label>
                  <input
                    type="text"
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    placeholder="Defaults to Origin"
                    className="w-full h-9 px-3 rounded-lg bg-[#F3F5F7] border border-[#E4E8EC] text-sm text-[#202630] placeholder:text-[#66717E] focus:outline-none focus:border-[#F47732]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#66717E] mb-1.5">
                    Remarks (optional)
                  </label>
                  <input
                    type="text"
                    value={remarks}
                    onChange={(e) => setRemarks(e.target.value)}
                    placeholder="e.g. Palletized and barcoded"
                    className="w-full h-9 px-3 rounded-lg bg-[#F3F5F7] border border-[#E4E8EC] text-sm text-[#202630] placeholder:text-[#66717E] focus:outline-none focus:border-[#F47732]"
                  />
                </div>
              </div>

              <div className="pt-4 border-t border-[#E4E8EC] flex items-center justify-end gap-2.5">
                <MagneticButton variant="ghost" size="md" onClick={onClose}>
                  Cancel
                </MagneticButton>
                <MagneticButton
                  type="submit"
                  variant="primary"
                  size="md"
                  disabled={createShipment.isPending}
                >
                  {createShipment.isPending ? 'Creating...' : 'Create Shipment'}
                </MagneticButton>
              </div>
            </form>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  )
}
