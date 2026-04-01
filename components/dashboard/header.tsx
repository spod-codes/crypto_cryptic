'use client'

import { RefreshCw, Activity, Database, TrendingUp } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { DataSourceStatus } from '@/lib/types'
import { FearAndGreedData } from '@/lib/services/fear-and-greed-service'

interface HeaderProps {
  lastUpdated?: Date
  dataSources?: DataSourceStatus[]
  fearAndGreed?: FearAndGreedData | null
  onRefresh?: () => void
  isLoading?: boolean
}

export function DashboardHeader({ lastUpdated, dataSources, fearAndGreed, onRefresh, isLoading }: HeaderProps) {
  const availableSources = dataSources?.filter(s => s.status === 'available').length ?? 0
  const totalSources = dataSources?.length ?? 0

  return (
    <header className="border-b border-border bg-card/50 backdrop-blur-sm sticky top-0 z-50">
      <div className="px-6 py-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-2">
              <div className="h-8 w-8 rounded-md bg-primary/10 flex items-center justify-center">
                <Activity className="h-4 w-4 text-primary" />
              </div>
              <div>
                <h1 className="text-lg font-semibold tracking-tight text-foreground">
                  Crypto Cryptic
                </h1>
                <p className="text-xs text-muted-foreground font-mono">
                  MULTI-ASSET NARRATIVE & SIGNAL ANALYSIS
                </p>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-4">
            {/* Data Sources Status */}
            <div className="flex items-center gap-2 text-xs font-mono border-r border-border pr-4">
              <Database className="h-3.5 w-3.5 text-muted-foreground" />
              <span className="text-muted-foreground">SOURCES:</span>
              <span className={availableSources > 0 ? 'text-bullish' : 'text-muted-foreground'}>
                {availableSources}/{totalSources}
              </span>
            </div>

            {/* Fear & Greed Index */}
            {fearAndGreed && (
              <div className="flex items-center gap-2 text-xs font-mono border-r border-border pr-4">
                <TrendingUp className="h-3.5 w-3.5 text-muted-foreground" />
                <span className="text-muted-foreground">F&G INDEX:</span>
                <span className={
                  parseInt(fearAndGreed.value) > 55 ? 'text-bullish' : 
                  parseInt(fearAndGreed.value) < 45 ? 'text-bearish' : 'text-foreground'
                }>
                  {fearAndGreed.value} ({fearAndGreed.value_classification})
                </span>
              </div>
            )}

            {/* Last Updated */}
            {lastUpdated && (
              <div className="text-xs font-mono text-muted-foreground">
                <span className="text-muted-foreground/60">UPDATED: </span>
                {new Date(lastUpdated).toLocaleTimeString()}
              </div>
            )}

            {/* Refresh Button */}
            <Button
              variant="outline"
              size="sm"
              onClick={onRefresh}
              disabled={isLoading}
              className="h-8 gap-2 font-mono text-xs bg-transparent"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${isLoading ? 'animate-spin' : ''}`} />
              REFRESH
            </Button>
          </div>
        </div>
      </div>
    </header>
  )
}
