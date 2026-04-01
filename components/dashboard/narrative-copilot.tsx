'use client'

import React, { useState, useRef, useEffect } from 'react'
import { Send, Bot, User, Loader2, Database, AlertCircle, Sparkles, Zap, BookOpen, Wifi, WifiOff } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { AssetInfo } from '@/lib/types'

interface ChatMessage {
  id: string
  role: 'user' | 'assistant'
  content: string
  timestamp: Date
  mode?: 'grounded' | 'extended' | null
  dataContext?: {
    narrativeCount:   number
    clusterCount:     number
    conflictCount:    number
    sourcesAvailable: number
    ollamaUsed?:      boolean
  } | null
}

interface NarrativeCopilotProps {
  selectedAsset?: AssetInfo
}

const SUGGESTED_QUESTIONS = [
  { label: 'What is the current BTC signal?',     icon: '📡' },
  { label: 'Top narrative clusters right now?',   icon: '🧠' },
  { label: 'Any conflicting narratives?',         icon: '⚡' },
  { label: 'Explain whale accumulation',          icon: '📚' },
]

const MODE_BADGE = {
  grounded: {
    label: 'GROUNDED',
    icon:  <Zap       className="h-2.5 w-2.5" />,
    cls:   'text-primary bg-primary/10 border-primary/20'
  },
  extended: {
    label: 'EXTENDED',
    icon:  <BookOpen  className="h-2.5 w-2.5" />,
    cls:   'text-yellow-400 bg-yellow-400/10 border-yellow-400/20'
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

export function NarrativeCopilot({ selectedAsset }: NarrativeCopilotProps) {
  const [messages, setMessages]   = useState<ChatMessage[]>([])
  const [input,    setInput]      = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const [ollamaStatus, setOllamaStatus] = useState<'unknown' | 'online' | 'offline'>('unknown')
  const messagesEndRef = useRef<HTMLDivElement>(null)

  const scrollToBottom = () =>
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })

  useEffect(() => { scrollToBottom() }, [messages])

  // Quick Ollama health check on mount
  useEffect(() => {
    fetch('/api/copilot/health')
      .then(r => r.json())
      .then(d => setOllamaStatus(d.ollama ? 'online' : 'offline'))
      .catch(() => setOllamaStatus('offline'))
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
      }

      setMessages(prev => [...prev, {
        id:          `ai-${Date.now()}`,
        role:        'assistant',
        content:     data.response ?? 'No response received.',
        timestamp:   new Date(),
        mode:        data.mode,
        dataContext: data.dataContext
      }])

    } catch {
      setMessages(prev => [...prev, {
        id:        `err-${Date.now()}`,
        role:      'assistant',
        content:   '⚠️ Unable to reach the copilot. Check that the server is running.',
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
            <Sparkles className="h-4 w-4 text-primary" />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-foreground">Narrative Copilot</h3>
            <p className="text-[10px] font-mono text-muted-foreground">
              QWEN · LOCAL LLM · {selectedAsset?.base ?? 'BTC'}
            </p>
          </div>
        </div>

        {/* Ollama status */}
        <div className={`flex items-center gap-1 text-[10px] font-mono px-2 py-1 rounded-md border ${
          ollamaStatus === 'online'
            ? 'text-bullish bg-bullish/10 border-bullish/20'
            : ollamaStatus === 'offline'
              ? 'text-bearish bg-bearish/10 border-bearish/20'
              : 'text-muted-foreground bg-muted border-border'
        }`}>
          {ollamaStatus === 'online'
            ? <><Wifi    className="h-2.5 w-2.5" /> OLLAMA ONLINE</>
            : ollamaStatus === 'offline'
              ? <><WifiOff className="h-2.5 w-2.5" /> OLLAMA OFFLINE</>
              : <><Database className="h-2.5 w-2.5" /> CHECKING...</>
          }
        </div>
      </div>

      {/* ── Messages ── */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4 scrollbar-thin">
        {messages.length === 0 ? (
          /* Empty state */
          <div className="h-full flex flex-col items-center justify-center text-center">
            <Bot className="h-10 w-10 text-muted-foreground mb-3" />
            <p className="text-sm text-foreground font-medium mb-1">
              Narrative Intelligence Assistant
            </p>
            <p className="text-xs text-muted-foreground max-w-[260px] mb-5">
              Powered by Qwen (local). Grounds answers in live narrative data.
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
                    <Bot className="h-3.5 w-3.5 text-primary" />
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
                      : 'bg-secondary text-foreground'
                  }`}>
                    <div className="whitespace-pre-wrap">
                      {renderContent(message.content)}
                    </div>

                    {/* Data context footer */}
                    {message.dataContext && (
                      <div className="mt-2 pt-2 border-t border-border/40 flex flex-wrap items-center gap-x-3 gap-y-1 text-[9px] font-mono text-muted-foreground">
                        {message.dataContext.narrativeCount > 0 && (
                          <span>{message.dataContext.narrativeCount} narratives</span>
                        )}
                        {message.dataContext.clusterCount > 0 && (
                          <span>{message.dataContext.clusterCount} clusters</span>
                        )}
                        {message.dataContext.conflictCount > 0 && (
                          <span>{message.dataContext.conflictCount} conflicts</span>
                        )}
                        {message.dataContext.ollamaUsed && (
                          <span className="text-primary">⚡ qwen</span>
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
                  <Bot className="h-3.5 w-3.5 text-primary" />
                </div>
                <div className="bg-secondary rounded-lg p-3 flex items-center gap-2">
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-primary" />
                  <span className="text-xs font-mono text-muted-foreground">
                    Qwen is thinking...
                  </span>
                  <span className="flex gap-0.5">
                    {[0,1,2].map(i => (
                      <span
                        key={i}
                        className="h-1 w-1 rounded-full bg-primary/50 animate-bounce"
                        style={{ animationDelay: `${i * 0.15}s` }}
                      />
                    ))}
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
          <span>Grounded in live system data. Not financial advice. Ollama runs locally.</span>
        </div>
      </div>

      {/* ── Input ── */}
      <form onSubmit={handleSubmit} className="p-3 border-t border-border flex-shrink-0">
        <div className="flex gap-2">
          <Input
            value={input}
            onChange={e => setInput(e.target.value)}
            placeholder={`Ask about ${selectedAsset?.base ?? 'BTC'} narratives, signals, conflicts...`}
            disabled={isLoading}
            className="flex-1 font-mono text-sm h-9"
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
