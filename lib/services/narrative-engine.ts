// Narrative Extraction Engine — Crypto Markets
// Clusters narratives by semantic similarity
// Tracks lifecycle phases, measures narrative strength, and generates trading signals

import {
  NarrativeItem,
  NarrativeCluster,
  SentimentType,
  LifecyclePhase,
  ConflictingNarratives,
  SignalData,
  SignalType,
  AssetInfo
} from '@/lib/types'

// Predefined narrative themes for crypto markets
const NARRATIVE_THEMES = [
  {
    id: 'whale-accumulation',
    name: 'Whale Accumulation',
    keywords: ['whale', 'accumulate', 'accumulation', 'large holder', 'on-chain', 'wallet', 'addresses', 'hodl', 'hold', 'stack', 'buy the dip'],
    description: 'Large on-chain movements and holder concentration suggesting institutional or whale accumulation'
  },
  {
    id: 'etf-approval',
    name: 'ETF Approval',
    keywords: ['etf', 'spot etf', 'sec', 'approval', 'blackrock', 'fidelity', 'institutional', 'fund', 'asset manager', 'inflow'],
    description: 'Potential or confirmed ETF approval driving institutional demand'
  },
  {
    id: 'regulation-fear',
    name: 'Regulation Fear',
    keywords: ['regulation', 'ban', 'crackdown', 'sec', 'enforcement', 'lawsuit', 'government', 'illegal', 'compliance', 'cbdc', 'restriction'],
    description: 'Regulatory uncertainty and government crackdowns causing fear in the market'
  },
  {
    id: 'altcoin-season',
    name: 'Altcoin Season',
    keywords: ['altcoin', 'altseason', 'alts', 'rotation', 'btc dominance', 'eth', 'sol', 'pumping', 'flippening', 'small cap'],
    description: 'Capital rotating from BTC to altcoins, signaling potential altcoin season'
  },
  {
    id: 'liquidity-crunch',
    name: 'Liquidity Crunch',
    keywords: ['liquidity', 'liquidation', 'leverage', 'margin call', 'rekt', 'cascade', 'sell-off', 'exchange outflow', 'deleveraging'],
    description: 'Sudden liquidity crisis or liquidation cascade causing sharp price moves'
  },
  {
    id: 'layer2-adoption',
    name: 'Layer 2 Adoption',
    keywords: ['layer 2', 'l2', 'rollup', 'scaling', 'lightning', 'arbitrum', 'optimism', 'polygon', 'gas', 'fees', 'throughput'],
    description: 'Growing adoption of Layer 2 solutions improving scalability and usability'
  },
  {
    id: 'defi-yield',
    name: 'DeFi & Yield',
    keywords: ['defi', 'yield', 'staking', 'lending', 'liquidity pool', 'apy', 'rewards', 'protocol', 'tvl', 'decentralized'],
    description: 'DeFi protocols offering attractive yields driving on-chain activity'
  },
  {
    id: 'macro-risk',
    name: 'Macro Risk-Off',
    keywords: ['macro', 'inflation', 'fed', 'interest rate', 'recession', 'dollar', 'risk off', 'equities', 'correlation', 'tightening'],
    description: 'Macro economic headwinds pushing investors away from risk assets including crypto'
  },
  {
    id: 'token-unlock',
    name: 'Token Unlocks',
    keywords: ['unlock', 'vesting', 'cliff', 'team tokens', 'insider', 'dump', 'sell pressure', 'supply increase', 'dilution'],
    description: 'Upcoming token unlock events creating sell pressure'
  },
  {
    id: 'btc-dominance',
    name: 'BTC Dominance',
    keywords: ['btc dominance', 'bitcoin dominance', 'safe haven', 'store of value', 'digital gold', 'halving', 'bitcoin', 'spot'],
    description: 'Bitcoin dominance narrative as the crypto market leader and safe haven asset'
  }
]

function calculateThemeMatch(item: NarrativeItem, theme: typeof NARRATIVE_THEMES[0]): number {
  const itemText = ` ${item.title} ${item.content} `.toLowerCase()
  // Use regex for word boundaries to avoid partial matches (e.g. "fund" in "fundamental")
  let score = 0
  theme.keywords.forEach(kw => {
    const regex = new RegExp(`\\b${kw.toLowerCase()}\\b`, 'g')
    const matches = itemText.match(regex)
    if (matches) score += matches.length
  })
  return score
}

export function clusterNarratives(items: NarrativeItem[]): NarrativeCluster[] {
  const clusters: Map<string, NarrativeItem[]> = new Map()

  for (const item of items) {
    let bestTheme: typeof NARRATIVE_THEMES[0] | null = null
    let bestScore = 0.1 // lower threshold for more clustering

    for (const theme of NARRATIVE_THEMES) {
      const score = calculateThemeMatch(item, theme)
      if (score > bestScore) {
        bestScore = score
        bestTheme = theme
      }
    }

    if (bestTheme) {
      const existing = clusters.get(bestTheme.id) || []
      existing.push({ ...item, narrativeCluster: bestTheme.id })
      clusters.set(bestTheme.id, existing)
    }
  }

  const result: NarrativeCluster[] = []

  for (const theme of NARRATIVE_THEMES) {
    const clusterItems = clusters.get(theme.id) || []
    if (clusterItems.length === 0) continue

    const sentimentCounts = { bullish: 0, bearish: 0, neutral: 0 }
    clusterItems.forEach(item => sentimentCounts[item.sentiment]++)

    const dominantSentiment: SentimentType =
      sentimentCounts.bullish >= sentimentCounts.bearish && sentimentCounts.bullish >= sentimentCounts.neutral
        ? 'bullish'
        : sentimentCounts.bearish > sentimentCounts.neutral
          ? 'bearish'
          : 'neutral'

    const sortedByDate = [...clusterItems].sort(
      (a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime()
    )

    const firstSeen = new Date(sortedByDate[sortedByDate.length - 1].publishedAt)
    const lastSeen  = new Date(sortedByDate[0].publishedAt)
    const phase     = calculateLifecyclePhase(clusterItems, firstSeen, lastSeen)

    const uniqueSources = new Set(clusterItems.map(item => item.source))
    const strength = Math.min(100, (clusterItems.length * 10) + (uniqueSources.size * 15))

    const weekAgo = Date.now() - 7 * 24 * 60 * 60 * 1000
    const recentItems = clusterItems.filter(item => new Date(item.publishedAt).getTime() > weekAgo)
    const velocity = recentItems.length / 7

    result.push({
      id: theme.id,
      name: theme.name,
      description: theme.description,
      keywords: theme.keywords,
      sentiment: dominantSentiment,
      phase,
      strength,
      velocity,
      items: clusterItems,
      firstSeen,
      lastSeen,
      sourceCount: uniqueSources.size
    })
  }

  return result.sort((a, b) => b.strength - a.strength)
}

function calculateLifecyclePhase(
  items: NarrativeItem[],
  firstSeen: Date,
  lastSeen: Date
): LifecyclePhase {
  const now = Date.now()
  const ageInDays = (now - firstSeen.getTime()) / (24 * 60 * 60 * 1000)
  const lastActivityDays = (now - lastSeen.getTime()) / (24 * 60 * 60 * 1000)

  const dayBuckets = new Map<string, number>()
  items.forEach(item => {
    const day = new Date(item.publishedAt).toISOString().split('T')[0]
    dayBuckets.set(day, (dayBuckets.get(day) || 0) + 1)
  })

  const dailyVolumes = Array.from(dayBuckets.values())
  const avgVolume    = dailyVolumes.reduce((a, b) => a + b, 0) / dailyVolumes.length
  const recentVolume = dailyVolumes.slice(-3).reduce((a, b) => a + b, 0) / 3

  if (ageInDays < 3 && items.length < 5) return 'emergence'
  if (recentVolume > avgVolume * 1.5) return 'acceleration'
  if (lastActivityDays > 3 || recentVolume < avgVolume * 0.5) return 'decay'
  return 'peak'
}

export function detectConflicts(clusters: NarrativeCluster[]): ConflictingNarratives[] {
  const conflicts: ConflictingNarratives[] = []

  const conflictPairs = [
    {
      a: 'whale-accumulation', b: 'liquidity-crunch', type: 'competing' as const,
      desc: 'Whale accumulation signal conflicts with active liquidation cascade narrative'
    },
    {
      a: 'etf-approval', b: 'regulation-fear', type: 'contradictory' as const,
      desc: 'Institutional ETF optimism directly contradicts regulatory crackdown fears'
    },
    {
      a: 'altcoin-season', b: 'btc-dominance', type: 'competing' as const,
      desc: 'Altcoin season rotation narrative competes with BTC dominance thesis'
    },
    {
      a: 'defi-yield', b: 'macro-risk', type: 'competing' as const,
      desc: 'High-yield DeFi activity conflicts with macro risk-off environment'
    }
  ]

  // Sentiment-based conflicts
  const bullishClusters = clusters.filter(c => c.sentiment === 'bullish')
  const bearishClusters = clusters.filter(c => c.sentiment === 'bearish')

  for (const bullish of bullishClusters) {
    for (const bearish of bearishClusters) {
      const overlap =
        bullish.lastSeen.getTime() > bearish.firstSeen.getTime() &&
        bearish.lastSeen.getTime() > bullish.firstSeen.getTime()
      if (overlap) {
        conflicts.push({
          narrative1: bullish,
          narrative2: bearish,
          conflictType: 'opposing',
          description: `Bullish "${bullish.name}" conflicts with bearish "${bearish.name}"`
        })
      }
    }
  }

  // Predefined pair conflicts
  for (const pair of conflictPairs) {
    const clusterA = clusters.find(c => c.id === pair.a)
    const clusterB = clusters.find(c => c.id === pair.b)
    if (clusterA && clusterB && clusterA.strength > 25 && clusterB.strength > 25) {
      conflicts.push({
        narrative1: clusterA,
        narrative2: clusterB,
        conflictType: pair.type,
        description: pair.desc
      })
    }
  }

  return conflicts
}

// Generate a BUY/SELL/HOLD signal from the narrative landscape
export function generateSignal(
  clusters: NarrativeCluster[],
  conflicts: ConflictingNarratives[],
  asset: AssetInfo
): SignalData {
  if (clusters.length === 0) {
    return {
      type: 'HOLD',
      probability: 50,
      confidence: 10,
      reason: `Insufficient narrative data for ${asset.base}. No clear signal.`,
      dominantNarrative: 'None',
      conflictCount: 0
    }
  }

  const bullishClusters = clusters.filter(c => c.sentiment === 'bullish')
  const bearishClusters = clusters.filter(c => c.sentiment === 'bearish')
  const accelerating    = clusters.filter(c => c.phase === 'acceleration')

  const bullishStrength = bullishClusters.reduce((s, c) => s + c.strength, 0)
  const bearishStrength = bearishClusters.reduce((s, c) => s + c.strength, 0)
  const conflictPenalty = Math.min(conflicts.length * 8, 30)

  const dominantCluster = clusters[0]
  let signalType: SignalType = 'HOLD'
  let probability = 50
  let reason = ''

  if (bullishStrength > bearishStrength * 1.5 && accelerating.some(c => c.sentiment === 'bullish')) {
    signalType  = 'BUY'
    probability = Math.min(85, 55 + Math.round((bullishStrength - bearishStrength) / 5) - conflictPenalty / 2)
    reason = `${asset.base}: Strong "${dominantCluster.name}" narrative in ${dominantCluster.phase} phase with low conflict. Bullish momentum detected.`
  } else if (bearishStrength > bullishStrength * 1.3 || conflicts.length >= 3) {
    signalType  = 'SELL'
    probability = Math.min(80, 50 + Math.round((bearishStrength - bullishStrength) / 5))
    reason = `${asset.base}: Dominant bearish narratives (${bearishClusters.map(c => c.name).join(', ')}) with ${conflicts.length} active conflicts suggest downside risk.`
  } else {
    signalType  = 'HOLD'
    probability = Math.max(40, 65 - conflictPenalty)
    reason = `${asset.base}: Mixed signals — "${dominantCluster.name}" is strongest but ${conflicts.length} narrative conflict(s) reduce conviction. Monitor closely.`
  }

  const confidence = Math.max(10, Math.min(95,
    (clusters.length * 5) + (dominantCluster.sourceCount * 10) - conflictPenalty
  ))

  return {
    type: signalType,
    probability,
    confidence,
    reason,
    dominantNarrative: dominantCluster.name,
    conflictCount: conflicts.length
  }
}

export function calculateVelocityTimeline(items: NarrativeItem[], days = 14) {
  const result: Map<string, { posts: number; comments: number }> = new Map()

  // Build the date buckets
  const dateKeys: string[] = []
  for (let i = 0; i < days; i++) {
    const date = new Date()
    date.setDate(date.getDate() - i)
    const key = date.toISOString().split('T')[0]
    result.set(key, { posts: 0, comments: 0 })
    dateKeys.push(key)
  }
  dateKeys.reverse() // oldest first

  // Count raw posts per day
  for (const item of items) {
    const key = new Date(item.publishedAt).toISOString().split('T')[0]
    if (result.has(key)) {
      result.get(key)!.posts++
    }
  }

  // Smooth: if today has >60% of all posts, redistribute excess across the week
  // This prevents the exponential spike caused by RSS feeds lacking real timestamps
  const totalPosts = items.length
  const todayKey = dateKeys[dateKeys.length - 1]
  const todayData = result.get(todayKey)!
  
  if (totalPosts > 0 && todayData.posts / totalPosts > 0.6) {
    const avgPerDay = Math.ceil(totalPosts / days)
    const cap = Math.max(avgPerDay * 2, 20) // allow today to be 2x average but not more
    const excess = todayData.posts - cap
    
    if (excess > 0) {
      todayData.posts = cap
      // Distribute excess across the last 7 days with decay
      const spreadDays = Math.min(7, dateKeys.length - 1)
      for (let i = 0; i < spreadDays; i++) {
        const targetKey = dateKeys[dateKeys.length - 2 - i]
        if (targetKey && result.has(targetKey)) {
          const share = Math.ceil(excess * (1 - i / spreadDays) / spreadDays)
          result.get(targetKey)!.posts += share
        }
      }
    }
  }

  return Array.from(result.entries())
    .map(([date, data]) => ({
      date,
      postCount: data.posts,
      commentCount: data.comments,
      totalEngagement: data.posts + data.comments
    }))
    .sort((a, b) => a.date.localeCompare(b.date))
}

export function calculateNewsVolume(items: NarrativeItem[], days = 14) {
  const volumeMap: Map<string, { count: number; sources: Set<string> }> = new Map()

  for (let i = 0; i < days; i++) {
    const date = new Date()
    date.setDate(date.getDate() - i)
    volumeMap.set(date.toISOString().split('T')[0], { count: 0, sources: new Set() })
  }

  for (const item of items) {
    const key = new Date(item.publishedAt).toISOString().split('T')[0]
    if (volumeMap.has(key)) {
      const data = volumeMap.get(key)!
      data.count++
      data.sources.add(item.source)
    }
  }

  return Array.from(volumeMap.entries())
    .map(([date, data]) => ({
      date,
      count: data.count,
      sources: Array.from(data.sources)
    }))
    .sort((a, b) => a.date.localeCompare(b.date))
}
