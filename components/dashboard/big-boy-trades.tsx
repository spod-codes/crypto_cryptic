'use client'

import React from 'react'
import { WhaleTrade } from '@/lib/types'
import { ExternalLink, TrendingUp, ShieldAlert, DollarSign } from 'lucide-react'
import { Card } from '@/components/ui/card'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Badge } from '@/components/ui/badge'

interface BigBoyTradesProps {
  trades: WhaleTrade[] | null | undefined
}

export function BigBoyTrades({ trades }: BigBoyTradesProps) {
  if (!trades || trades.length === 0) {
    return (
      <Card className="border-border bg-card/50 p-6">
        <div className="flex flex-col items-center justify-center gap-2 opacity-40">
          <ShieldAlert className="h-8 w-8 text-muted-foreground" />
          <p className="text-xs font-mono tracking-tighter uppercase text-center">
            NO WHALE ACTIVITY DETECTED IN LAST 24H
          </p>
        </div>
      </Card>
    )
  }

  return (
    <Card className="flex flex-col h-full border-border bg-card/50">
      <div className="p-4 border-b border-border flex items-center justify-between">
        <div className="flex items-center gap-2">
          <TrendingUp className="h-4 w-4 text-bullish animate-pulse" />
          <h2 className="text-xs font-mono font-bold tracking-widest text-foreground uppercase">
            BIG BOY TRADES {'>'} $1M
          </h2>
        </div>
        <Badge variant="outline" className="text-[10px] font-mono border-bullish/30 text-bullish">
          LIVE FEED
        </Badge>
      </div>

      <ScrollArea className="flex-1 px-4 py-2">
        <div className="space-y-4 py-2">
          {trades.map((trade) => (
            <div 
              key={trade.id} 
              className="group relative border-l-2 border-bullish/20 pl-4 py-2 hover:border-bullish transition-all"
            >
              <div className="flex items-center justify-between mb-1">
                <div className="flex items-center gap-2">
                  <span className="text-[10px] font-mono text-muted-foreground">
                    {new Date(trade.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </span>
                  <span className="text-[10px] font-mono font-black text-bullish uppercase">
                    WHALE INFLOW
                  </span>
                </div>
                <a
                  href={`https://solscan.io/tx/${trade.txHash}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-muted-foreground hover:text-foreground transition-colors"
                >
                  <ExternalLink className="h-3 w-3" />
                </a>
              </div>

              <div className="flex items-end justify-between">
                <div>
                  <div className="flex items-center gap-1">
                    <DollarSign className="h-3 w-3 text-bullish" />
                    <span className="text-lg font-mono font-bold text-foreground">
                      {trade.amountUsd >= 1000000 
                        ? `${(trade.amountUsd / 1000000).toFixed(2)}M`
                        : trade.amountUsd.toLocaleString()}
                    </span>
                    <span className="text-xs font-mono text-muted-foreground ml-1">
                      {trade.tokenSymbol}
                    </span>
                  </div>
                  <div className="text-[9px] font-mono text-muted-foreground/60 mt-1 uppercase">
                    ADR: {trade.fromAddress} {'>'} {trade.toAddress}
                  </div>
                </div>
              </div>

              {/* Decorative terminal scanning line effect */}
              <div className="absolute inset-0 bg-bullish/5 opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none" />
            </div>
          ))}
        </div>
      </ScrollArea>
    </Card>
  )
}
