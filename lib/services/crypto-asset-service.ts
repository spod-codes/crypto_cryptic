// Crypto Asset Price Service — Binance API
// Fetches real OHLCV data for any supported symbol
// Falls back to null silently on error

import { CryptoPriceData, CryptoPricePoint, AssetInfo } from '@/lib/types'

const BINANCE_BASE = 'https://api.binance.com/api/v3'

export async function fetchCryptoPrice(asset: AssetInfo): Promise<CryptoPriceData | null> {
  try {
    const endTime = Date.now()
    const startTime = endTime - 90 * 24 * 60 * 60 * 1000 // 90 days

    // Fetch klines (candlestick) + 24hr ticker in parallel
    const [klinesRes, tickerRes] = await Promise.all([
      fetch(
        `${BINANCE_BASE}/klines?symbol=${asset.symbol}&interval=1d&startTime=${startTime}&endTime=${endTime}&limit=90`,
        { signal: AbortSignal.timeout(12000) }
      ),
      fetch(
        `${BINANCE_BASE}/ticker/24hr?symbol=${asset.symbol}`,
        { signal: AbortSignal.timeout(8000) }
      )
    ])

    if (!klinesRes.ok || !tickerRes.ok) {
      console.log(`[CryptoPrice] Binance error for ${asset.symbol}`)
      return null
    }

    const klines: [number, string, string, string, string, string][] = await klinesRes.json()
    const ticker = await tickerRes.json()

    const priceHistory: CryptoPricePoint[] = klines.map(k => ({
      date: new Date(k[0]).toISOString().split('T')[0],
      open:   parseFloat(parseFloat(k[1]).toFixed(2)),
      high:   parseFloat(parseFloat(k[2]).toFixed(2)),
      low:    parseFloat(parseFloat(k[3]).toFixed(2)),
      price:  parseFloat(parseFloat(k[4]).toFixed(2)),
      volume: parseFloat(parseFloat(k[5]).toFixed(2))
    }))

    if (priceHistory.length === 0) return null

    const currentPrice = parseFloat(parseFloat(ticker.lastPrice).toFixed(2))
    const change24h    = parseFloat(parseFloat(ticker.priceChange).toFixed(2))
    const changePct    = parseFloat(parseFloat(ticker.priceChangePercent).toFixed(2))
    const high24h      = parseFloat(parseFloat(ticker.highPrice).toFixed(2))
    const low24h       = parseFloat(parseFloat(ticker.lowPrice).toFixed(2))
    const volume24h    = parseFloat(parseFloat(ticker.quoteVolume).toFixed(2))

    return {
      symbol: asset.symbol,
      currentPrice,
      change24h,
      changePercent24h: changePct,
      high24h,
      low24h,
      volume24h,
      priceHistory,
      available: true,
      lastUpdated: new Date()
    }
  } catch (error) {
    console.log('[CryptoPrice] Failed:', error instanceof Error ? error.message : 'Unknown')
    return null
  }
}

export function calculatePriceTrend(data: CryptoPricePoint[]): 'rising' | 'falling' | 'stable' | 'unknown' {
  if (data.length < 5) return 'unknown'
  const recent   = data.slice(-7)
  const previous = data.slice(-14, -7)
  if (previous.length === 0) return 'unknown'
  const recentAvg   = recent.reduce((s, d) => s + d.price, 0) / recent.length
  const previousAvg = previous.reduce((s, d) => s + d.price, 0) / previous.length
  const change = ((recentAvg - previousAvg) / previousAvg) * 100
  if (change > 2) return 'rising'
  if (change < -2) return 'falling'
  return 'stable'
}

export function getSupportResistance(data: CryptoPricePoint[]): { support: number; resistance: number } | null {
  if (data.length < 10) return null
  const lows  = data.map(d => d.low)
  const highs = data.map(d => d.high)
  return {
    support:    parseFloat(Math.min(...lows.slice(-30)).toFixed(2)),
    resistance: parseFloat(Math.max(...highs.slice(-30)).toFixed(2))
  }
}
