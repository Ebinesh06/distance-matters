import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { motion } from 'motion/react'
import { ArrowUpRight, Bot, Send, User } from 'lucide-react'
import { useShipments } from '@/hooks/useShipments'
import { useSuppliers } from '@/hooks/useSuppliers'
import { useHealth } from '@/hooks/useHealth'
import { aiService } from '@/services/aiService'
import { MagneticButton } from '@/components/ui/MagneticButton'
import { KineticHeading } from '@/components/ui/KineticHeading'
import type { ChatMessage } from '@/types'

const SUGGESTED_PROMPTS = [
  'Which shipments are at risk?',
  'Why is shipment KM-1024 delayed?',
  'Which supplier has the best reliability?',
  'Which shipments need immediate attention?',
]

export function AIIntelligencePage() {
  const navigate = useNavigate()
  const { data: shipments = [] } = useShipments()
  const { data: suppliers = [] } = useSuppliers()
  const healthQuery = useHealth()

  const [messages, setMessages] = useState<ChatMessage[]>(() => [
    {
      id: 'MSG-INIT',
      role: 'assistant',
      timestamp: new Date().toISOString(),
      content:
        'Welcome to **Distance Matters Backend Analytics**. Query persisted shipment statuses, supplier performance, and active risk fields.',
      recommendations: [
        {
          title: 'Inspect Delayed Cold-Chain Shipment',
          detail: 'KM-1024 is flagged at Hosur checkpost (+3.5h delay).',
          actionLabel: 'View KM-1024',
          targetPath: '/shipments/KM-1024',
        },
      ],
    },
  ])
  const [input, setInput] = useState('')
  const [isThinking, setIsThinking] = useState(false)
  const scrollRef = useRef<HTMLDivElement>(null)
  const mlStatus = healthQuery.data?.adapters.ml?.status

  useEffect(() => {
    scrollRef.current?.scrollTo({
      top: scrollRef.current.scrollHeight,
      behavior: 'smooth',
    })
  }, [messages, isThinking])

  const sendPrompt = async (promptText: string) => {
    const trimmed = promptText.trim()
    if (!trimmed || isThinking) return

    const userMsg: ChatMessage = {
      id: `USR-${Date.now()}`,
      role: 'user',
      content: trimmed,
      timestamp: new Date().toISOString(),
    }

    setMessages((prev) => [...prev, userMsg])
    setInput('')
    setIsThinking(true)

    await new Promise((r) => setTimeout(r, 550))
    const reply = await aiService.askAssistant(trimmed, shipments, suppliers)
    setIsThinking(false)
    setMessages((prev) => [...prev, reply])
  }

  return (
    <div className="space-y-5 max-w-5xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2.5">
            <KineticHeading
              text="Supply-Chain Copilot"
              className="text-xl sm:text-2xl font-semibold tracking-tight text-[#202630]"
            />
            <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-[#202630] text-white">
              BACKEND ANALYTICS
            </span>
          </div>
          <p className="text-xs sm:text-sm text-[#66717E] mt-0.5">
            Responses use persisted backend shipment and supplier data. No trained
            shipment-delay model is claimed.
          </p>
        </div>

        <div className="rounded-xl p-3.5 bg-white border border-[#E4E8EC] text-xs text-[#66717E]">
          <strong className="text-[#202630]">Shipment-delay prediction:</strong>{' '}
          {healthQuery.isLoading
            ? 'Checking adapter status...'
            : mlStatus === 'ready'
              ? 'ML adapter is ready, but a trained DataCo delay model has not been confirmed.'
              : 'Unavailable because no trained delay-prediction model endpoint is connected.'}
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        {SUGGESTED_PROMPTS.map((q) => (
          <MagneticButton
            key={q}
            variant="secondary"
            size="xs"
            strength={0.16}
            onClick={() => sendPrompt(q)}
            disabled={isThinking}
          >
            {q}
          </MagneticButton>
        ))}
      </div>

      <div className="surface-card rounded-2xl border border-[#E4E8EC] flex flex-col h-[540px] overflow-hidden">
        <div
          ref={scrollRef}
          className="flex-1 overflow-y-auto p-5 space-y-5 bg-[#F3F5F7]/65"
        >
          {messages.map((msg) => (
            <motion.div
              key={msg.id}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.25 }}
              className={`flex items-start gap-3 ${
                msg.role === 'user' ? 'flex-row-reverse' : ''
              }`}
            >
              <div
                className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                  msg.role === 'assistant'
                    ? 'bg-[#202630] text-white'
                    : 'bg-[#F47732] text-white'
                }`}
              >
                {msg.role === 'assistant' ? (
                  <Bot className="w-4 h-4" />
                ) : (
                  <User className="w-4 h-4" />
                )}
              </div>

              <div
                className={`max-w-[82%] space-y-2.5 ${
                  msg.role === 'user' ? 'items-end text-right' : ''
                }`}
              >
                <div
                  className={`rounded-xl px-4 py-3 text-xs sm:text-sm leading-relaxed whitespace-pre-line ${
                    msg.role === 'user'
                      ? 'bg-[#202630] text-white'
                      : 'bg-white border border-[#E4E8EC] text-[#202630]'
                  }`}
                >
                  {msg.role === 'assistant' && (
                    <span className="block text-[10px] font-mono uppercase tracking-wider text-[#F47732] mb-1">
                      Backend Analytics
                    </span>
                  )}
                  {msg.content}
                </div>

                {msg.recommendations && msg.recommendations.length > 0 && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {msg.recommendations.map((rec, i) => (
                      <div
                        key={i}
                        className="rounded-xl p-3 bg-white border border-[#E4E8EC] text-left flex flex-col justify-between gap-2"
                      >
                        <div>
                          <p className="text-xs font-semibold text-[#202630]">
                            {rec.title}
                          </p>
                          <p className="text-[11px] text-[#66717E] mt-0.5">
                            {rec.detail}
                          </p>
                        </div>
                        {rec.targetPath && (
                          <MagneticButton
                            variant="ghost"
                            size="xs"
                            onClick={() => navigate(rec.targetPath!)}
                            className="self-start text-[#F47732] px-0 hover:bg-transparent hover:underline"
                          >
                            {rec.actionLabel || 'Open'}{' '}
                            <ArrowUpRight className="w-3 h-3" />
                          </MagneticButton>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </motion.div>
          ))}

          {isThinking && (
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-lg bg-[#202630] flex items-center justify-center text-white">
                <Bot className="w-4 h-4 animate-pulse" />
              </div>
              <div className="px-4 py-2.5 rounded-xl bg-white border border-[#E4E8EC] flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-[#F47732] animate-bounce" />
                <span className="w-1.5 h-1.5 rounded-full bg-[#202630] animate-bounce [animation-delay:0.15s]" />
                <span className="w-1.5 h-1.5 rounded-full bg-[#F47732] animate-bounce [animation-delay:0.3s]" />
                <span className="text-xs font-mono text-[#66717E] ml-2">
                  Querying persisted backend analytics...
                </span>
              </div>
            </div>
          )}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault()
            sendPrompt(input)
          }}
          className="p-3.5 border-t border-[#E4E8EC] bg-white flex items-center gap-2.5"
        >
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask about shipment delays, KM-1024, or supplier reliability..."
            className="flex-1 h-10 px-4 rounded-xl bg-[#F3F5F7] border border-[#E4E8EC] text-sm text-[#202630] placeholder:text-[#66717E] focus:outline-none focus:border-[#F47732]"
          />
          <MagneticButton
            type="submit"
            variant="primary"
            size="md"
            disabled={!input.trim() || isThinking}
          >
            <Send className="w-4 h-4" />
            <span className="hidden sm:inline">Send</span>
          </MagneticButton>
        </form>
      </div>
    </div>
  )
}
