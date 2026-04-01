// API Route: Crypto Narrative Intelligence
// Accepts ?symbol=BTCUSDT — defaults to BTC
// Returns narratives, clusters, conflicts, signal, and price for selected asset

import { NextResponse } from 'next/server'
import { fetchAllRSSNarratives } from '@/lib/services/rss-service'
import {
  clusterNarratives,
  detectConflicts,
  calculateVelocityTimeline,
  calculateNewsVolume,
  generateSignal
} from '@/lib/services/narrative-engine'
import { fetchCryptoPrice } from '@/lib/services/crypto-asset-service'
import { DataSourceStatus, DashboardData, SUPPORTED_ASSETS, AssetInfo } from '@/lib/types'
import { fetchFearAndGreed } from '@/lib/services/fear-and-greed-service'

export const dynamic = 'force-dynamic'
export const revalidate = 0

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url)
    const symbolParam = searchParams.get('symbol') || 'BTCUSDT'

    const asset: AssetInfo =
      SUPPORTED_ASSETS.find(a => a.symbol === symbolParam) || SUPPORTED_ASSETS[0]

    // Fetch narratives + price + fear & greed in parallel
    const [rssResult, cryptoPrice, fngResult] = await Promise.all([
      fetchAllRSSNarratives(asset),
      fetchCryptoPrice(asset),
      fetchFearAndGreed(1)
    ])

    const clusters   = clusterNarratives(rssResult.items)
    const conflicts  = detectConflicts(clusters)
    const velocity   = calculateVelocityTimeline(rssResult.items)
    const newsVolume = calculateNewsVolume(rssResult.items)
    const signal     = generateSignal(clusters, conflicts, asset)

    const dataSources: DataSourceStatus[] = [
      ...rssResult.sources.map(s => ({
        name:        s.name,
        status:      s.available ? 'available' as const : 'unavailable' as const,
        lastFetched: new Date(),
        itemCount:   s.count
      })),
      {
        name:        `${asset.base} Price (Binance)`,
        status:      cryptoPrice?.available ? 'available' as const : 'unavailable' as const,
        lastFetched: new Date(),
        itemCount:   cryptoPrice?.priceHistory.length || 0
      },
      {
        name:        'Fear & Greed Index',
        status:      fngResult && fngResult.length > 0 ? 'available' as const : 'unavailable' as const,
        lastFetched: new Date(),
        itemCount:   1
      }
    ]

    const dashboardData: DashboardData = {
      narratives:       rssResult.items,
      clusters,
      cryptoPrice,
      narrativeVelocity: velocity,
      newsVolume,
      dataSources,
      lastUpdated: new Date(),
      signal,
      asset,
      fearAndGreed: fngResult && fngResult.length > 0 ? fngResult[0] : null
    }

    return NextResponse.json({
      success: true,
      data: dashboardData,
      conflicts,
      meta: {
        totalNarratives:    rssResult.items.length,
        totalClusters:      clusters.length,
        sourcesAvailable:   rssResult.sources.filter(s => s.available).length,
        sourcesTotal:       rssResult.sources.length,
        cryptoPriceAvailable: cryptoPrice?.available ?? false,
        asset
      }
    })

  } catch (error) {
    console.error('[API] Error fetching crypto narratives:', error)
    const asset = SUPPORTED_ASSETS[0]
    return NextResponse.json({
      success: false,
      data: {
        narratives: [], clusters: [], cryptoPrice: null,
        narrativeVelocity: [], newsVolume: [], dataSources: [],
        lastUpdated: new Date(), signal: null, asset, fearAndGreed: null
      },
      conflicts: [],
      meta: {
        totalNarratives: 0, totalClusters: 0,
        sourcesAvailable: 0, sourcesTotal: 0,
        cryptoPriceAvailable: false, asset
      },
      error: 'Data sources temporarily unavailable'
    })
  }
}
