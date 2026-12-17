import { useState } from 'react'
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { AnimatePresence, motion, MotionConfig } from 'motion/react'
import { AppStateProvider } from '@/hooks/useAppState'
import { useHealth } from '@/hooks/useHealth'
import { useRealtimeSync } from '@/hooks/useRealtimeSync'
import { useShipments } from '@/hooks/useShipments'
import { useSuppliers } from '@/hooks/useSuppliers'
import { CinematicLoader } from '@/components/layout/CinematicLoader'
import { AppShell } from '@/components/layout/AppShell'
import { OverviewPage } from '@/pages/OverviewPage'
import { OperationsPage } from '@/pages/OperationsPage'
import { LiveTrackingPage } from '@/pages/LiveTrackingPage'
import { ShipmentsPage } from '@/pages/ShipmentsPage'
import { ShipmentDetailsPage } from '@/pages/ShipmentDetailsPage'
import { SuppliersPage } from '@/pages/SuppliersPage'
import { InventoryPage } from '@/pages/InventoryPage'
import { AIIntelligencePage } from '@/pages/AIIntelligencePage'
import { BlockchainPage } from '@/pages/BlockchainPage'
import { SettingsPage } from '@/pages/SettingsPage'

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      refetchOnWindowFocus: false,
    },
  },
})

function AnimatedRoutes() {
  const location = useLocation()

  return (
    <AnimatePresence mode="wait">
      <motion.div
        key={location.pathname}
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -6 }}
        transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
      >
        <Routes location={location}>
          <Route path="/" element={<OverviewPage />} />
          <Route path="/operations" element={<OperationsPage />} />
          <Route path="/tracking" element={<LiveTrackingPage />} />
          <Route path="/shipments" element={<ShipmentsPage />} />
          <Route path="/shipments/:id" element={<ShipmentDetailsPage />} />
          <Route path="/suppliers" element={<SuppliersPage />} />
          <Route path="/inventory" element={<InventoryPage />} />
          <Route path="/ai" element={<AIIntelligencePage />} />
          <Route path="/blockchain" element={<BlockchainPage />} />
          <Route path="/settings" element={<SettingsPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </motion.div>
    </AnimatePresence>
  )
}

function AppContent() {
  const [enteredDashboard, setEnteredDashboard] = useState(false)
  useRealtimeSync()
  const healthQuery = useHealth()
  const shipmentsQuery = useShipments()
  const suppliersQuery = useSuppliers()

  const isAppReady =
    healthQuery.isSuccess &&
    !shipmentsQuery.isLoading &&
    !suppliersQuery.isLoading &&
    shipmentsQuery.isSuccess &&
    suppliersQuery.isSuccess

  const startupError =
    healthQuery.error?.message ||
    shipmentsQuery.error?.message ||
    suppliersQuery.error?.message ||
    null

  const handleRetry = () => {
    healthQuery.refetch()
    shipmentsQuery.refetch()
    suppliersQuery.refetch()
  }

  return (
    <>
      <AnimatePresence mode="wait">
        {!enteredDashboard && (
          <CinematicLoader
            isAppReady={isAppReady}
            errorMessage={startupError}
            onRetry={handleRetry}
            onEnter={() => setEnteredDashboard(true)}
          />
        )}
      </AnimatePresence>

      {enteredDashboard && (
        <AppShell>
          <AnimatedRoutes />
        </AppShell>
      )}
    </>
  )
}

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      <QueryClientProvider client={queryClient}>
        <AppStateProvider>
          <BrowserRouter>
            <AppContent />
          </BrowserRouter>
        </AppStateProvider>
      </QueryClientProvider>
    </MotionConfig>
  )
}
