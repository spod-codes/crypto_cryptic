'use client'

import { useMemo } from 'react'
import {
  Area,
  AreaChart,
  ResponsiveContainer,
  XAxis,
  YAxis,
  Tooltip,
  ReferenceLine
} from 'recharts'
import { TrendingUp, TrendingDown, Minus, AlertCircle, RefreshCw } from 'lucide-react'
import { CryptoPriceData, SignalData, AssetInfo, HourlyForecastPoint } from '@/lib/types'
import { calculatePriceTrend, getSupportResistance } from '@/lib/services/crypto-asset-service'
import { useState } from 'react'

interface CryptoPriceChartProps {
  data:   CryptoPriceData | null
  signal: SignalData | null
  asset:  AssetInfo
  hourlyForecast?: HourlyForecastPoint[] | null
  isLoadingForecast?: boolean
  onRefreshForecast?: () => void
}

const SIGNAL_STYLES = {
  BUY:  { bg: 'bg-bullish/10',  text: 'text-bullish',  border: 'border-bullish/30',  dot: '#22c55e' },
  SELL: { bg: 'bg-bearish/10',  text: 'text-bearish',  border: 'border-bearish/30',  dot: '#ef4444' },
  HOLD: { bg: 'bg-muted',       text: 'text-muted-foreground', border: 'border-border', dot: '#6b7280' }
}

export function CryptoPriceChart({ data, signal, asset, hourlyForecast, isLoadingForecast, onRefreshForecast }: CryptoPriceChartProps) {
  const [selectedHour, setSelectedHour] = useState(0)
  const trend = useMemo(() => {
    if (!data?.available || !data.priceHistory.length) return 'unknown'
    return calculatePriceTrend(data.priceHistory)
  }, [data])

  const levels = useMemo(() => {
    if (!data?.priceHistory) return null
    return getSupportResistance(data.priceHistory)
  }, [data])

  const chartData = useMemo(() => {
    if (!data?.priceHistory) return []
    return data.priceHistory.map(d => ({
      ...d,
      dateLabel: new Date(d.date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
    }))
  }, [data])

  const priceRange = useMemo(() => {
    if (!chartData.length) return { min: 0, max: 100 }
    const prices = chartData.map(d => d.price)
    return {
      min: parseFloat((Math.min(...prices) * 0.98).toFixed(2)),
      max: parseFloat((Math.max(...prices) * 1.02).toFixed(2))
    }
  }, [chartData])

  const formatPrice = (v: number) => {
    if (v >= 1000) return `$${(v / 1000).toFixed(1)}k`
    return `$${v.toFixed(2)}`
  }

  if (!data?.available || chartData.length === 0) {
    return (
      <div className="rounded-lg border border-border bg-card">
        <div className="border-b border-border px-4 py-3">
          <h3 className="text-xs font-mono font-semibold text-muted-foreground tracking-wider">
            {asset.base}/USDT PRICE
          </h3>
        </div>
        <div className="h-64 flex flex-col items-center justify-center gap-2">
          <AlertCircle className="h-5 w-5 text-muted-foreground" />
          <p className="text-sm text-muted-foreground font-mono">PRICE DATA UNAVAILABLE</p>
          <p className="text-[10px] text-muted-foreground/60 font-mono max-w-[200px] text-center">
            {asset.name} price could not be fetched from Binance.
          </p>
        </div>
      </div>
    )
  }

  const isPositive = data.change24h >= 0
  const signalStyle = signal ? SIGNAL_STYLES[signal.type] : SIGNAL_STYLES.HOLD

  const projectedPoint = hourlyForecast ? hourlyForecast[selectedHour] : null

  return (
    <div className="rounded-lg border border-border bg-card">
      {/* Header row */}
      <div className="border-b border-border px-4 py-3">
        <div className="flex items-start justify-between gap-4 flex-wrap">
          {/* Left: Price */}
          <div>
            <h3 className="text-xs font-mono font-semibold text-muted-foreground tracking-wider">
              {asset.base}/USDT
            </h3>
            <div className="flex items-baseline gap-3 mt-1">
              <span className="text-2xl font-mono font-bold text-foreground">
                {formatPrice(data.currentPrice)}
              </span>
              <span className={`text-sm font-mono font-medium ${isPositive ? 'text-bullish' : 'text-bearish'}`}>
                {isPositive ? '+' : ''}{data.change24h.toFixed(2)} ({isPositive ? '+' : ''}{data.changePercent24h.toFixed(2)}%)
              </span>
            </div>
          </div>

          {/* Right: Signal badge */}
          {signal && (
            <div className={`flex flex-col items-end gap-1.5 px-3 py-2 rounded-lg border ${signalStyle.bg} ${signalStyle.border}`}>
              <div className="flex items-center gap-2">
                <span className={`text-lg font-mono font-black tracking-widest ${signalStyle.text}`}>
                  {signal.type}
                </span>
                <div className={`flex flex-col items-end`}>
                  <span className={`text-[10px] font-mono ${signalStyle.text}`}>
                    {signal.probability}% prob
                  </span>
                  <span className="text-[10px] font-mono text-muted-foreground">
                    {signal.confidence}% conf
                  </span>
                </div>
              </div>
              <p className={`text-[9px] font-mono max-w-[220px] text-right leading-relaxed ${signalStyle.text} opacity-70`}>
                {signal.reason.split('.')[0]}.
              </p>
            </div>
          )}

          {/* Trend badge */}
          <div className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-md ${
            trend === 'rising'  ? 'bg-bullish/10 text-bullish' :
            trend === 'falling' ? 'bg-bearish/10 text-bearish' :
            'bg-muted text-muted-foreground'
          }`}>
            {trend === 'rising'  && <TrendingUp   className="h-4 w-4" />}
            {trend === 'falling' && <TrendingDown  className="h-4 w-4" />}
            {(trend === 'stable' || trend === 'unknown') && <Minus className="h-4 w-4" />}
            <span className="text-xs font-mono font-medium uppercase">
              {trend === 'unknown' ? 'N/A' : trend}
            </span>
          </div>
        </div>
      </div>

      {/* Stats row */}
      <div className="grid grid-cols-4 border-b border-border">
        <div className="px-3 py-2 border-r border-border">
          <p className="text-[10px] font-mono text-muted-foreground">24H HIGH</p>
          <p className="text-sm font-mono font-medium text-foreground">{formatPrice(data.high24h)}</p>
        </div>
        <div className="px-3 py-2 border-r border-border">
          <p className="text-[10px] font-mono text-muted-foreground">24H LOW</p>
          <p className="text-sm font-mono font-medium text-foreground">{formatPrice(data.low24h)}</p>
        </div>
        <div className="px-3 py-2 border-r border-border">
          <p className="text-[10px] font-mono text-muted-foreground">SUPPORT</p>
          <p className="text-sm font-mono font-medium text-bearish">
            {levels ? formatPrice(levels.support) : 'N/A'}
          </p>
        </div>
        <div className="px-3 py-2">
          <p className="text-[10px] font-mono text-muted-foreground">RESISTANCE</p>
          <p className="text-sm font-mono font-medium text-bullish">
            {levels ? formatPrice(levels.resistance) : 'N/A'}
          </p>
        </div>
      </div>

      {/* Signal narrative bar */}
      {signal && (
        <div className={`px-4 py-2 border-b border-border text-[10px] font-mono ${signalStyle.text}`}>
          <span className="opacity-60 mr-2">NARRATIVE REASON:</span>
          {signal.reason}
        </div>
      )}

      {/* Quantum Horizon Slider - 24H Price Shift */}
      <style jsx>{`
        input[type='range']::-webkit-slider-thumb {
          -webkit-appearance: none;
          appearance: none;
          width: 18px;
          height: 18px;
          border-radius: 50%;
          background: var(--primary);
          cursor: pointer;
          border: 2px solid white;
          box-shadow: 0 0 10px var(--primary);
        }
        input[type='range']::-moz-range-thumb {
          width: 18px;
          height: 18px;
          border-radius: 50%;
          background: var(--primary);
          cursor: pointer;
          border: 2px solid white;
          box-shadow: 0 0 10px var(--primary);
        }
      `}</style>

      <div className={`px-4 py-6 bg-primary/5 border-b border-border transition-opacity duration-300 ${
        isLoadingForecast ? 'opacity-50 pointer-events-none' : 'opacity-100'
      }`}>
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-3">
            <div className={`h-2.5 w-2.5 rounded-full ${isLoadingForecast ? 'bg-primary animate-ping' : 'bg-primary shadow-[0_0_8px_var(--primary)] animate-pulse'}`} />
            <span className="text-[11px] font-mono font-black text-primary tracking-[0.25em] uppercase">QUANTUM HORIZON</span>
            
            <button
              onClick={onRefreshForecast}
              disabled={isLoadingForecast}
              className={`p-1.5 rounded-md bg-primary/10 hover:bg-primary/20 text-primary transition-all ${
                isLoadingForecast ? 'animate-spin' : ''
              }`}
              title="Refresh Predictions"
            >
              <RefreshCw className="h-3.5 w-3.5" />
            </button>
          </div>
          
          {(hourlyForecast && hourlyForecast.length > 0) ? (
            <div className="flex items-baseline gap-2">
              <span className="text-[10px] font-mono text-muted-foreground font-bold italic">T+{projectedPoint?.hour}H PROJECTED:</span>
              <span className={`text-base font-mono font-black ${
                (projectedPoint?.changePercent ?? 0) >= 0 ? 'text-bullish' : 'text-bearish'
              }`}>
                {projectedPoint ? formatPrice(projectedPoint.price) : 'N/A'}
              </span>
              <span className={`text-xs font-mono font-black px-1.5 py-0.5 rounded ${
                (projectedPoint?.changePercent ?? 0) >= 0 ? 'bg-bullish/20 text-bullish' : 'bg-bearish/20 text-bearish'
              }`}>
                {(projectedPoint?.changePercent ?? 0) >= 0 ? '+' : ''}{projectedPoint?.changePercent.toFixed(2)}%
              </span>
            </div>
          ) : (
            <span className="text-[10px] font-mono text-primary font-bold animate-pulse">SYNCHRONIZING VISION...</span>
          )}
        </div>
        
        <div className="relative h-8 flex items-center group">
          <input
            type="range"
            min="0"
            max="24"
            value={selectedHour}
            onChange={(e) => setSelectedHour(parseInt(e.target.value))}
            disabled={isLoadingForecast || !hourlyForecast}
            className="w-full h-2 bg-muted-foreground/30 rounded-full appearance-none cursor-pointer outline-none transition-all"
          />
          
          {/* Hour markers */}
          <div className="absolute top-6 left-0 w-full flex justify-between px-1">
            {[0, 6, 12, 18, 24].map(h => (
              <span key={h} className="text-[9px] font-mono font-bold text-muted-foreground/60">
                {h === 0 ? 'NOW' : `+${h}H`}
              </span>
            ))}
          </div>
        </div>
      </div>

      {/* Chart */}
      <div className="p-4">
        <div className="h-48">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={chartData} margin={{ top: 5, right: 5, bottom: 5, left: 0 }}>
              <defs>
                <linearGradient id="cryptoGradient" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%"  stopColor={isPositive ? 'var(--bullish)' : 'var(--bearish)'} stopOpacity={0.3} />
                  <stop offset="95%" stopColor={isPositive ? 'var(--bullish)' : 'var(--bearish)'} stopOpacity={0}   />
                </linearGradient>
              </defs>
              <XAxis
                dataKey="dateLabel"
                axisLine={false} tickLine={false}
                tick={{ fill: 'var(--muted-foreground)', fontSize: 10, fontFamily: 'var(--font-mono)' }}
                dy={10} interval="preserveStartEnd"
              />
              <YAxis
                axisLine={false} tickLine={false}
                tick={{ fill: 'var(--muted-foreground)', fontSize: 10, fontFamily: 'var(--font-mono)' }}
                width={55} domain={[priceRange.min, priceRange.max]}
                tickFormatter={formatPrice}
              />
              {levels && (
                <>
                  <ReferenceLine y={levels.support}    stroke="var(--bearish)" strokeDasharray="3 3" strokeOpacity={0.5} />
                  <ReferenceLine y={levels.resistance} stroke="var(--bullish)" strokeDasharray="3 3" strokeOpacity={0.5} />
                </>
              )}
              <Tooltip
                contentStyle={{
                  backgroundColor: 'var(--card)',
                  border:          '1px solid var(--border)',
                  borderRadius:    '0.5rem',
                  fontSize:        '12px',
                  fontFamily:      'var(--font-mono)'
                }}
                labelStyle={{ color: 'var(--foreground)', fontWeight: 'bold' }}
                formatter={(value: number) => [formatPrice(value), asset.base]}
              />
              <Area
                type="monotone"
                dataKey="price"
                stroke={isPositive ? 'var(--bullish)' : 'var(--bearish)'}
                strokeWidth={2}
                fill="url(#cryptoGradient)"
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
        <p className="text-[10px] font-mono text-muted-foreground/60 text-center mt-2">
          90-DAY PRICE HISTORY • {asset.base}/USDT • DATA FROM BINANCE
        </p>
      </div>
    </div>
  )
}
