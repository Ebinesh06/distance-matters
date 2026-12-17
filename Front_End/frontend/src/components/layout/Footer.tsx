import { Link } from 'react-router-dom'
import { ArrowUp } from 'lucide-react'
import { BrandLogo } from '@/components/ui/BrandLogo'
import { MagneticButton } from '@/components/ui/MagneticButton'

export function Footer() {
  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  return (
    <footer className="mt-12 border-t border-[#E4E8EC] bg-white/70">
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-10">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-8">
          <div className="md:col-span-5 space-y-3">
            <BrandLogo />
            <p className="text-xs text-[#202630] font-medium">
              Every shipment has a journey. Every kilometre matters.
            </p>
            <p className="text-xs text-[#66717E] max-w-sm leading-relaxed">
              Supply-chain visibility and intelligence for every shipment. Built on KiranaMate to unify warehouse operations, live corridor tracking, and exception resolution.
            </p>
          </div>

          <div className="md:col-span-7 grid grid-cols-2 sm:grid-cols-3 gap-6 text-xs">
            <div className="space-y-2.5">
              <p className="font-mono text-[10px] uppercase tracking-wider text-[#66717E]">
                Platform
              </p>
              <ul className="space-y-2 text-[#202630]">
                <li>
                  <Link to="/" className="hover:text-[#F47732] transition-colors">
                    Command Centre
                  </Link>
                </li>
                <li>
                  <Link to="/operations" className="hover:text-[#F47732] transition-colors">
                    Operations
                  </Link>
                </li>
                <li>
                  <Link to="/tracking" className="hover:text-[#F47732] transition-colors">
                    Shipment Tracking
                  </Link>
                </li>
              </ul>
            </div>

            <div className="space-y-2.5">
              <p className="font-mono text-[10px] uppercase tracking-wider text-[#66717E]">
                Intelligence
              </p>
              <ul className="space-y-2 text-[#202630]">
                <li>
                  <Link to="/ai" className="hover:text-[#F47732] transition-colors">
                    AI Intelligence
                  </Link>
                </li>
                <li>
                  <Link to="/blockchain" className="hover:text-[#F47732] transition-colors">
                    Blockchain Verification
                  </Link>
                </li>
                <li>
                  <Link to="/suppliers" className="hover:text-[#F47732] transition-colors">
                    Supplier Network
                  </Link>
                </li>
              </ul>
            </div>

            <div className="space-y-2.5 col-span-2 sm:col-span-1">
              <p className="font-mono text-[10px] uppercase tracking-wider text-[#66717E]">
                About the Project
              </p>
              <p className="text-[#66717E] leading-relaxed">
                React, TypeScript, Motion, GSAP, Lenis &amp; React Leaflet.
              </p>
              <MagneticButton
                variant="secondary"
                size="xs"
                onClick={scrollToTop}
              >
                <ArrowUp className="w-3 h-3" />
                Back to top
              </MagneticButton>
            </div>
          </div>
        </div>

        <div className="mt-8 pt-6 border-t border-[#E4E8EC] flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-[11px] font-mono text-[#66717E]">
          <span>&copy; 2026 DISTANCE MATTERS — KiranaMate Platform</span>
          <span>Demo telemetry &amp; simulated ledger mode</span>
        </div>
      </div>
    </footer>
  )
}
