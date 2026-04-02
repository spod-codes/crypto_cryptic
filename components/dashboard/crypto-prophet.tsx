'use client'

import React, { useState, useRef, useEffect, useMemo } from 'react'
import { Send, Bot, User, Loader2, Database, AlertCircle, Sparkles, Zap, BookOpen, Wifi, WifiOff, TrendingUp, ShieldAlert } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { AssetInfo } from '@/lib/types'

interface ChatMessage {
  id: string
  role: 'user' | 'assistant'
  content: string
  timestamp: Date
  mode?: 'grounded' | 'extended' | 'prediction' | null
  dataContext?: {
    narrativeCount:   number
    clusterCount:     number
    conflictCount:    number
    sourcesAvailable: number
    ollamaUsed?:      boolean
  } | null
  forecast?: { day: string; open: number; high: number; low: number; close: number }[] | null
}

interface CryptoProphetProps {
  selectedAsset?: AssetInfo
  onForecastGenerated?: (forecast: any[] | null) => void
}

const SUGGESTED_QUESTIONS = [
  { label: 'State your prophecy for BTC',          icon: '🔮' },
  { label: 'What do the whales know?',             icon: '🐋' },
  { label: 'Identify conflicting narratives',      icon: '⚡' },
  { label: 'Show me the next 15 days',              icon: '📈' },
]

const MODE_BADGE: Record<string, { label: string; icon: React.ReactNode; cls: string }> = {
  grounded: {
    label: 'GROUNDED',
    icon:  <Zap       className="h-2.5 w-2.5" />,
    cls:   'text-primary bg-primary/10 border-primary/20'
  },
  extended: {
    label: 'EXTENDED',
    icon:  <BookOpen  className="h-2.5 w-2.5" />,
    cls:   'text-yellow-400 bg-yellow-400/10 border-yellow-400/20'
  },
  prediction: {
    label: 'PROPHECY',
    icon:  <TrendingUp className="h-2.5 w-2.5" />,
    cls:   'text-cyan-400 bg-cyan-400/10 border-cyan-400/20'
  }
}

// Render markdown-style bold and line breaks
function renderContent(text: string) {
  return text.split('\n').map((line, i) => {
    const parts = line.split(/\*\*(.*?)\*\*/g)
    return (
      <p key={i} className={i > 0 ? 'mt-1' : ''}>
        {parts.map((part, j) =>
          j % 2 === 1 ? <strong key={j} className="font-semibold">{part}</strong> : part
        )}
      </p>
    )
  })
}

// Inline prediction chart component — Professional Candlestick version
function ForecastChart({ data }: { data: { day: string; open: number; high: number; low: number; close: number }[] }) {
  const W = 340, H = 160, PAD = 30
  
  const allValues = data.flatMap(d => [d.open, d.high, d.low, d.close])
  const minVal = Math.min(...allValues)
  const maxVal = Math.max(...allValues)
  const range  = maxVal - minVal || 1

  const toX = (i: number) => PAD + (i / (data.length - 1)) * (W - PAD * 2)
  const toY = (v: number) => PAD + (1 - (v - minVal) / range) * (H - PAD * 2)

  const startPrice = data[0].open
  const endPrice = data[data.length - 1].close
  const isUp = endPrice >= startPrice
  const pctChange = ((endPrice - startPrice) / startPrice * 100).toFixed(1)
  const duration = data.length - 1

  const candleWidth = Math.min(10, (W - PAD * 2) / data.length * 0.7)

  return (
    <div className="mt-4 rounded-xl border border-primary/20 bg-black/40 p-4 shadow-2xl backdrop-blur-md">
      <div className="flex items-center justify-between mb-3 border-b border-white/10 pb-2">
        <span className="text-[10px] font-mono font-bold text-primary flex items-center gap-2">
          <TrendingUp className="h-3.5 w-3.5" /> THE 15-DAY VISION
        </span>
        <div className="flex items-center gap-2">
          <span className={`text-[11px] font-mono font-bold px-2 py-0.5 rounded ${isUp ? 'text-green-400 bg-green-400/10' : 'text-red-400 bg-red-400/10'}`}>
            {isUp ? '▲' : '▼'} {pctChange}%
          </span>
        </div>
      </div>

      <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto overflow-visible" preserveAspectRatio="xMidYMid meet">
        {/* Grid lines */}
        <line x1={PAD} y1={toY(maxVal)} x2={W - PAD} y2={toY(maxVal)} stroke="rgba(255,255,255,0.05)" strokeDasharray="2,2" />
        <line x1={PAD} y1={toY(minVal)} x2={W - PAD} y2={toY(minVal)} stroke="rgba(255,255,255,0.05)" strokeDasharray="2,2" />

        {/* Candles */}
        {data.map((d, i) => {
          const x = toX(i)
          const yOpen = toY(d.open)
          const yClose = toY(d.close)
          const yHigh = toY(d.high)
          const yLow = toY(d.low)
          const isBull = d.close >= d.open
          const color = isBull ? '#22c55e' : '#ef4444'

          return (
            <g key={i} className="transition-all duration-300">
              {/* Wick */}
              <line x1={x} y1={yHigh} x2={x} y2={yLow} stroke={color} strokeWidth="1" />
              {/* Body */}
              <rect
                x={x - candleWidth / 2}
                y={Math.min(yOpen, yClose)}
                width={candleWidth}
                height={Math.max(1, Math.abs(yOpen - yClose))}
                fill={color}
                opacity="0.8"
              />
            </g>
          )
        })}

        {/* Today vertical marker */}
        <line x1={toX(0)} y1={PAD - 10} x2={toX(0)} y2={H - PAD + 10} stroke="rgba(255,255,255,0.2)" strokeDasharray="4,4" />
        <text x={toX(0)} y={H - 5} textAnchor="middle" fill="#555" fontSize="8" fontFamily="monospace">Present</text>
        
        {/* Prophet's Target */}
        <text x={toX(data.length - 1)} y={toY(endPrice) - 10} textAnchor="middle" fill={isUp ? '#22c55e' : '#ef4444'}
          fontSize="10" fontFamily="monospace" fontWeight="bold" className="drop-shadow-sm">
          ${endPrice.toLocaleString()}
        </text>
        <text x={toX(data.length - 1)} y={H - 5} textAnchor="middle" fill="#555" fontSize="8" fontFamily="monospace">
          +{duration}d
        </text>
      </svg>

      <div className="flex items-center justify-between mt-3 px-1">
        <div className="flex flex-col">
          <span className="text-[9px] font-mono text-muted-foreground uppercase tracking-widest">Oracle Bias</span>
          <span className={`text-[10px] font-mono font-bold ${isUp ? 'text-green-400' : 'text-red-400'}`}>
            {isUp ? 'EXPONENTIAL UPSIDE' : 'STRUCTURAL DECAY'}
          </span>
        </div>
        <div className="text-[9px] font-mono text-muted-foreground/60 text-right italic">
          Grounded trade-candle projection • NFA
        </div>
      </div>
    </div>
  )
}

export function CryptoProphet({ selectedAsset, onForecastGenerated }: CryptoProphetProps) {
  const [messages, setMessages]   = useState<ChatMessage[]>([])
  const [input,    setInput]      = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const [ollamaStatus, setOllamaStatus] = useState<'unknown' | 'online' | 'offline' | 'oom'>('unknown')
  const messagesEndRef = useRef<HTMLDivElement>(null)

  const scrollToBottom = () =>
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })

  useEffect(() => { scrollToBottom() }, [messages])

  // Ollama health heartbeat
  useEffect(() => {
    const checkHealth = () => {
      fetch('/api/copilot/health')
        .then(r => r.json())
        .then(d => {
          if (d.ollama)      setOllamaStatus('online')
          else if (d.oom)    setOllamaStatus('oom')
          else               setOllamaStatus('offline')
        })
        .catch(() => setOllamaStatus('offline'))
    }

    checkHealth() // initial check
    const id = setInterval(checkHealth, 30000) // check every 30s
    return () => clearInterval(id)
  }, [])

  const sendMessage = async (text: string) => {
    if (!text.trim() || isLoading) return

    const userMsg: ChatMessage = {
      id:        `user-${Date.now()}`,
      role:      'user',
      content:   text,
      timestamp: new Date()
    }

    setMessages(prev => [...prev, userMsg])
    setInput('')
    setIsLoading(true)

    try {
      const res = await fetch('/api/copilot', {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify({
          message: text,
          symbol:  selectedAsset?.symbol ?? 'BTCUSDT'
        })
      })

      const data = await res.json()

      // Update ollama status from response
      if (data.dataContext?.ollamaUsed !== undefined) {
        setOllamaStatus(data.dataContext.ollamaUsed ? 'online' : 'offline')
      } else if (data.response?.includes('Out of Memory')) {
        setOllamaStatus('oom')
      }

      // Trigger forecast callback for the dashboard
      if (data.hourlyForecast && onForecastGenerated) {
        onForecastGenerated(data.hourlyForecast)
      }

      setMessages(prev => [...prev, {
        id:          `ai-${Date.now()}`,
        role:        'assistant',
        content:     data.response ?? 'The oracle is silent.',
        timestamp:   new Date(),
        mode:        data.mode,
        dataContext: data.dataContext,
        forecast:    data.forecast ?? null
      }])

    } catch {
      setMessages(prev => [...prev, {
        id:        `err-${Date.now()}`,
        role:      'assistant',
        content:   '⚠️ The connection to the oracle was severed. Ensure Ollama is active.',
        timestamp: new Date()
      }])
    } finally {
      setIsLoading(false)
    }
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    sendMessage(input)
  }

  return (
    <div className="rounded-lg border border-border bg-card flex flex-col h-[540px]">

      {/* ── Header ── */}
      <div className="border-b border-border px-4 py-3 flex items-center justify-between flex-shrink-0">
        <div className="flex items-center gap-2">
          <div className="h-7 w-7 rounded-md bg-primary/10 flex items-center justify-center">
            <Sparkles className="h-4 w-4 text-primary animate-pulse" />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-foreground">Crypto Prophet</h3>
            <p className="text-[10px] font-mono text-muted-foreground">
              QWEN · OMEGA INTELLIGENCE · {selectedAsset?.base ?? 'BTC'}
            </p>
          </div>
        </div>

        {/* Ollama status */}
        <div className={`flex items-center gap-1 text-[10px] font-mono px-2 py-1 rounded-md border ${
          ollamaStatus === 'online'
            ? 'text-bullish bg-bullish/10 border-bullish/20'
            : ollamaStatus === 'oom'
              ? 'text-yellow-400 bg-yellow-400/10 border-yellow-400/20'
              : ollamaStatus === 'offline'
                ? 'text-bearish bg-bearish/10 border-bearish/20'
                : 'text-muted-foreground bg-muted border-border'
        }`}>
          {ollamaStatus === 'online'
            ? <><Wifi    className="h-2.5 w-2.5" /> PROPHET ONLINE</>
            : ollamaStatus === 'oom'
              ? <><Database className="h-2.5 w-2.5" /> PROPHET OOM</>
              : ollamaStatus === 'offline'
                ? <><WifiOff className="h-2.5 w-2.5" /> PROPHET OFFLINE</>
                : <><Database className="h-2.5 w-2.5" /> CALIBRATING...</>
          }
        </div>
      </div>

      {/* ── Messages ── */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4 scrollbar-thin">
        {messages.length === 0 ? (
          /* Empty state */
          <div className="h-full flex flex-col items-center justify-center text-center">
            <ShieldAlert className="h-10 w-10 text-muted-foreground mb-3 opacity-50" />
            <p className="text-sm text-foreground font-medium mb-1 uppercase tracking-widest">
              CRYPTO PROPHET
            </p>
            <p className="text-xs text-muted-foreground max-w-[260px] mb-5">
              Grounded in multi-source intelligence. Predicting market fate.
            </p>
            <div className="flex flex-col gap-2 w-full max-w-[280px]">
              {SUGGESTED_QUESTIONS.map(q => (
                <button
                  key={q.label}
                  onClick={() => sendMessage(q.label)}
                  className="flex items-center gap-2 text-left text-[11px] font-mono px-3 py-2 rounded-md
                    bg-secondary hover:bg-accent border border-border hover:border-primary/30
                    text-foreground transition-all duration-150"
                >
                  <span>{q.icon}</span>
                  {q.label}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <>
            {messages.map(message => (
              <div
                key={message.id}
                className={`flex gap-2.5 ${message.role === 'user' ? 'justify-end' : ''}`}
              >
                {/* Bot avatar */}
                {message.role === 'assistant' && (
                  <div className="h-6 w-6 rounded-md bg-primary/10 flex items-center justify-center flex-shrink-0 mt-0.5">
                    <Sparkles className="h-3.5 w-3.5 text-primary" />
                  </div>
                )}

                <div className={`max-w-[87%] flex flex-col gap-1 ${message.role === 'user' ? 'items-end' : 'items-start'}`}>
                  {/* Mode badge on assistant messages */}
                  {message.role === 'assistant' && message.mode && (
                    <div className={`inline-flex items-center gap-1 text-[9px] font-mono px-1.5 py-0.5 rounded border ${MODE_BADGE[message.mode].cls}`}>
                      {MODE_BADGE[message.mode].icon}
                      {MODE_BADGE[message.mode].label}
                    </div>
                  )}

                  {/* Bubble */}
                  <div className={`rounded-lg p-3 text-sm leading-relaxed ${
                    message.role === 'user'
                      ? 'bg-primary text-primary-foreground'
                      : 'bg-secondary text-foreground border border-border/30'
                  }`}>
                    <div className="whitespace-pre-wrap">
                      {renderContent(message.content)}
                    </div>

                    {/* Inline forecast chart */}
                    {message.forecast && message.forecast.length > 0 && (
                      <ForecastChart data={message.forecast} />
                    )}

                    {/* Data context footer */}
                    {message.dataContext && (
                      <div className="mt-2 pt-2 border-t border-border/40 flex flex-wrap items-center gap-x-3 gap-y-1 text-[9px] font-mono text-muted-foreground">
                        {message.dataContext.narrativeCount > 0 && (
                          <span>{message.dataContext.narrativeCount} signals</span>
                        )}
                        {message.dataContext.clusterCount > 0 && (
                          <span>{message.dataContext.clusterCount} visions</span>
                        )}
                        {message.dataContext.conflictCount > 0 && (
                          <span>{message.dataContext.conflictCount} conflicts</span>
                        )}
                        {message.dataContext.ollamaUsed && (
                          <span className="text-primary font-bold">⚡ PROPHETIC ENGINE</span>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Timestamp */}
                  <span className="text-[9px] font-mono text-muted-foreground/50 px-1">
                    {message.timestamp.toLocaleTimeString()}
                  </span>
                </div>

                {/* User avatar */}
                {message.role === 'user' && (
                  <div className="h-6 w-6 rounded-md bg-secondary flex items-center justify-center flex-shrink-0 mt-0.5">
                    <User className="h-3.5 w-3.5 text-foreground" />
                  </div>
                )}
              </div>
            ))}

            {/* Loading indicator */}
            {isLoading && (
              <div className="flex gap-2.5">
                <div className="h-6 w-6 rounded-md bg-primary/10 flex items-center justify-center flex-shrink-0">
                  <Sparkles className="h-3.5 w-3.5 text-primary animate-spin" />
                </div>
                <div className="bg-secondary rounded-lg p-3 flex items-center gap-2">
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-primary" />
                  <span className="text-xs font-mono text-muted-foreground tracking-tighter">
                    OBSERVING THE WEAVE...
                  </span>
                </div>
              </div>
            )}
            <div ref={messagesEndRef} />
          </>
        )}
      </div>

      {/* ── Disclaimer ── */}
      <div className="px-4 py-1.5 border-t border-border bg-muted/20 flex-shrink-0">
        <div className="flex items-center gap-1.5 text-[9px] font-mono text-muted-foreground">
          <AlertCircle className="h-2.5 w-2.5" />
          <span>Oracle output based on current on-chain and narrative flow. NFA.</span>
        </div>
      </div>

      {/* ── Input ── */}
      <form onSubmit={handleSubmit} className="p-3 border-t border-border flex-shrink-0">
        <div className="flex gap-2">
          <Input
            value={input}
            onChange={e => setInput(e.target.value)}
            placeholder={`Seek a prophecy for ${selectedAsset?.base ?? 'BTC'}...`}
            disabled={isLoading}
            className="flex-1 font-mono text-sm h-9 border-border/50 focus:border-primary/50"
          />
          <Button
            type="submit"
            size="sm"
            disabled={isLoading || !input.trim()}
            className="h-9 px-3"
          >
            <Send className="h-3.5 w-3.5" />
          </Button>
        </div>
      </form>
    </div>
  )
}
