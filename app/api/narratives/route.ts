// API Route: Crypto Narrative Intelligence
// Accepts ?symbol=BTCUSDT — defaults to BTC
// Returns narratives, clusters, conflicts, signal, and price for selected asset

import { NextResponse } from 'next/server'
import { fetchAllRSSNarratives } from '@/lib/services/rss-service'
import { mergeAndSaveNarratives } from '@/lib/services/db-service'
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
import { fetchDexScreenerData } from '@/lib/services/dexscreener-service'
import { fetchPolymarketOdds } from '@/lib/services/polymarket-service'
import { fetchWhaleTrades } from '@/lib/services/whale-service'

export const dynamic = 'force-dynamic'
export const revalidate = 0

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url)
    const symbolParam = searchParams.get('symbol') || 'BTCUSDT'

    const asset: AssetInfo =
      SUPPORTED_ASSETS.find(a => a.symbol === symbolParam) || SUPPORTED_ASSETS[0]

    // Fetch narratives + price + fear & greed + dex + polymarket + whales in parallel
    const [rssResult, cryptoPrice, fngResult, dexData, polymarket, whaleTrades] = await Promise.all([
      fetchAllRSSNarratives(asset),
      fetchCryptoPrice(asset),
      fetchFearAndGreed(1),
      fetchDexScreenerData(asset),
      fetchPolymarketOdds(asset),
      fetchWhaleTrades(asset)
    ])

    // Combine the live fetched data with the historical 7-day database
    const merged7DayItems = await mergeAndSaveNarratives(rssResult.items, asset.base)

    const clusters   = clusterNarratives(merged7DayItems)
    const conflicts  = detectConflicts(clusters)
    const velocity   = calculateVelocityTimeline(merged7DayItems)
    const newsVolume = calculateNewsVolume(merged7DayItems)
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
      },
      {
        name:        'DexScreener (On-Chain)',
        status:      dexData ? 'available' as const : 'unavailable' as const,
        lastFetched: new Date(),
        itemCount:   dexData ? 1 : 0
      },
      {
        name:        'Polymarket (Prediction)',
        status:      polymarket && polymarket.length > 0 ? 'available' as const : 'unavailable' as const,
        lastFetched: new Date(),
        itemCount:   polymarket?.length || 0
      },
      {
        name:        'Whale Tracker (Solana)',
        status:      whaleTrades && whaleTrades.length > 0 ? 'available' as const : 'unavailable' as const,
        lastFetched: new Date(),
        itemCount:   whaleTrades?.length || 0
      }
    ]

    const dashboardData: DashboardData = {
      narratives:       merged7DayItems,
      clusters,
      cryptoPrice,
      narrativeVelocity: velocity,
      newsVolume,
      dataSources,
      lastUpdated: new Date(),
      signal,
      asset,
      fearAndGreed: fngResult && fngResult.length > 0 ? fngResult[0] : null,
      dexData,
      polymarket,
      whaleTrades
    }

    return NextResponse.json({
      success: true,
      data: dashboardData,
      conflicts,
      meta: {
        totalNarratives:    merged7DayItems.length,
        totalClusters:      clusters.length,
        sourcesAvailable:   rssResult.sources.filter(s => s.available).length + (whaleTrades?.length ? 1 : 0),
        sourcesTotal:       rssResult.sources.length + 1,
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
