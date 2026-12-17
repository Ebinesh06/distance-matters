import { useState } from 'react'
import { Save } from 'lucide-react'
import { useAppState } from '@/hooks/useAppState'
import { MagneticButton } from '@/components/ui/MagneticButton'
import { KineticHeading } from '@/components/ui/KineticHeading'

export function SettingsPage() {
  const { settings, updateSettings, pushToast } = useAppState()

  const [userName, setUserName] = useState(settings.userName)
  const [userRole, setUserRole] = useState(settings.userRole)
  const [storeName, setStoreName] = useState(settings.storeName)
  const [email, setEmail] = useState(settings.email)
  const [apiEndpoint, setApiEndpoint] = useState(settings.apiEndpoint)
  const [wsEndpoint, setWsEndpoint] = useState(settings.wsEndpoint)

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault()
    if (!userName.trim() || !email.trim()) {
      pushToast({
        title: 'Validation Error',
        description: 'Name and email are required.',
        variant: 'error',
      })
      return
    }
    updateSettings({
      userName: userName.trim(),
      userRole: userRole.trim(),
      storeName: storeName.trim(),
      email: email.trim(),
      apiEndpoint: apiEndpoint.trim(),
      wsEndpoint: wsEndpoint.trim(),
    })
    pushToast({
      title: 'Settings Saved',
      description: 'Workspace preferences updated in local storage.',
      variant: 'success',
    })
  }

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <KineticHeading
          text="Workspace Settings"
          className="text-xl sm:text-2xl font-semibold tracking-tight text-[#202630]"
        />
        <p className="text-xs sm:text-sm text-[#66717E] mt-0.5">
          Manage your profile, notification preferences, and backend API endpoints.
        </p>
      </div>

      <form
        onSubmit={handleSaveProfile}
        className="surface-card rounded-2xl p-6 space-y-5"
      >
        <h3 className="text-sm font-semibold text-[#202630] border-b border-[#E4E8EC] pb-3">
          User Profile &amp; Hub
        </h3>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs text-[#66717E] mb-1.5">
              Full Name
            </label>
            <input
              type="text"
              value={userName}
              onChange={(e) => setUserName(e.target.value)}
              className="w-full h-9 px-3 rounded-lg bg-[#F3F5F7] border border-[#E4E8EC] text-sm text-[#202630] focus:outline-none focus:border-[#F47732]"
            />
          </div>

          <div>
            <label className="block text-xs text-[#66717E] mb-1.5">
              Role
            </label>
            <input
              type="text"
              value={userRole}
              onChange={(e) => setUserRole(e.target.value)}
              className="w-full h-9 px-3 rounded-lg bg-[#F3F5F7] border border-[#E4E8EC] text-sm text-[#202630] focus:outline-none focus:border-[#F47732]"
            />
          </div>

          <div>
            <label className="block text-xs text-[#66717E] mb-1.5">
              Retail Hub / Store Name
            </label>
            <input
              type="text"
              value={storeName}
              onChange={(e) => setStoreName(e.target.value)}
              className="w-full h-9 px-3 rounded-lg bg-[#F3F5F7] border border-[#E4E8EC] text-sm text-[#202630] focus:outline-none focus:border-[#F47732]"
            />
          </div>

          <div>
            <label className="block text-xs text-[#66717E] mb-1.5">
              Email Address
            </label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full h-9 px-3 rounded-lg bg-[#F3F5F7] border border-[#E4E8EC] text-sm text-[#202630] focus:outline-none focus:border-[#F47732]"
            />
          </div>
        </div>

        <div className="pt-2 flex justify-end">
          <MagneticButton type="submit" variant="primary" size="sm">
            <Save className="w-3.5 h-3.5" />
            Save Profile &amp; Endpoints
          </MagneticButton>
        </div>
      </form>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="surface-card rounded-2xl p-6 space-y-4">
          <h3 className="text-sm font-semibold text-[#202630] border-b border-[#E4E8EC] pb-3">
            Interface Preferences
          </h3>

          <label className="flex items-center justify-between gap-3 cursor-pointer">
            <div>
              <p className="text-xs font-medium text-[#202630]">Compact Density</p>
              <p className="text-[11px] text-[#66717E]">
                Tighter spacing for dense operational tables.
              </p>
            </div>
            <input
              type="checkbox"
              checked={settings.compactMode}
              onChange={(e) =>
                updateSettings({ compactMode: e.target.checked })
              }
              className="w-4 h-4 accent-[#F47732]"
            />
          </label>

          <label className="flex items-center justify-between gap-3 cursor-pointer">
            <div>
              <p className="text-xs font-medium text-[#202630]">
                Show Simulated Badges
              </p>
              <p className="text-[11px] text-[#66717E]">
                Clearly label mock AI, tracking, and demo ledger feeds.
              </p>
            </div>
            <input
              type="checkbox"
              checked={settings.showSimulatedBadges}
              onChange={(e) =>
                updateSettings({ showSimulatedBadges: e.target.checked })
              }
              className="w-4 h-4 accent-[#F47732]"
            />
          </label>
        </div>

        <div className="surface-card rounded-2xl p-6 space-y-4">
          <h3 className="text-sm font-semibold text-[#202630] border-b border-[#E4E8EC] pb-3">
            Notification Settings
          </h3>

          <label className="flex items-center justify-between gap-3 cursor-pointer">
            <div>
              <p className="text-xs font-medium text-[#202630]">
                Delay &amp; SLA Alerts
              </p>
              <p className="text-[11px] text-[#66717E]">
                Notify when shipments are flagged as delayed.
              </p>
            </div>
            <input
              type="checkbox"
              checked={settings.notifyDelays}
              onChange={(e) =>
                updateSettings({ notifyDelays: e.target.checked })
              }
              className="w-4 h-4 accent-[#F47732]"
            />
          </label>

          <label className="flex items-center justify-between gap-3 cursor-pointer">
            <div>
              <p className="text-xs font-medium text-[#202630]">
                Delivery Confirmations
              </p>
              <p className="text-[11px] text-[#66717E]">
                Notify on POD completion at retailer stores.
              </p>
            </div>
            <input
              type="checkbox"
              checked={settings.notifyDeliveries}
              onChange={(e) =>
                updateSettings({ notifyDeliveries: e.target.checked })
              }
              className="w-4 h-4 accent-[#F47732]"
            />
          </label>
        </div>
      </div>

      <div className="surface-card rounded-2xl p-6 space-y-4">
        <h3 className="text-sm font-semibold text-[#202630] border-b border-[#E4E8EC] pb-3">
          Backend Integration Endpoints
        </h3>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
          <div>
            <label className="block text-[#66717E] mb-1">
              FastAPI Base URL (Future)
            </label>
            <input
              type="text"
              value={apiEndpoint}
              onChange={(e) => setApiEndpoint(e.target.value)}
              className="w-full h-9 px-3 rounded-lg bg-[#F3F5F7] border border-[#E4E8EC] font-mono text-xs text-[#202630]"
            />
          </div>
          <div>
            <label className="block text-[#66717E] mb-1">
              WebSocket Telemetry URL (Future)
            </label>
            <input
              type="text"
              value={wsEndpoint}
              onChange={(e) => setWsEndpoint(e.target.value)}
              className="w-full h-9 px-3 rounded-lg bg-[#F3F5F7] border border-[#E4E8EC] font-mono text-xs text-[#202630]"
            />
          </div>
        </div>
      </div>
    </div>
  )
}
