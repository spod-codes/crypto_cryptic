// Core Types for Crypto Narrative Intelligence System

export type SentimentType = 'bullish' | 'bearish' | 'neutral'
export type LifecyclePhase = 'emergence' | 'acceleration' | 'peak' | 'decay'
export type SignalType = 'BUY' | 'SELL' | 'HOLD'
import { FearAndGreedData } from './services/fear-and-greed-service'

export interface AssetInfo {
  symbol: string    // e.g. 'BTCUSDT'
  base: string      // e.g. 'BTC'
  name: string      // e.g. 'Bitcoin'
  color: string     // hex accent color for charts
}

export interface SignalData {
  type: SignalType
  probability: number  // 0-100
  confidence: number   // 0-100
  reason: string       // narrative-driven explanation
  dominantNarrative: string
  conflictCount: number
}

export interface NarrativeItem {
  id: string
  title: string
  content: string
  source: string
  sourceUrl: string
  publishedAt: Date
  sentiment: SentimentType
  keywords: string[]
  narrativeCluster?: string
}

export interface NarrativeCluster {
  id: string
  name: string
  description: string
  keywords: string[]
  sentiment: SentimentType
  phase: LifecyclePhase
  strength: number // 0-100
  velocity: number // rate of change
  items: NarrativeItem[]
  firstSeen: Date
  lastSeen: Date
  sourceCount: number
}

export interface TrendDataPoint {
  date: string
  value: number
}

export interface NarrativeVelocity {
  date: string
  postCount: number
  commentCount: number
  totalEngagement: number
}

export interface NewsVolumeData {
  date: string
  count: number
  sources: string[]
}

export interface DataSourceStatus {
  name: string
  status: 'available' | 'unavailable' | 'partial'
  lastFetched: Date | null
  itemCount: number
  error?: string
}

export interface DashboardData {
  narratives: NarrativeItem[]
  clusters: NarrativeCluster[]
  cryptoPrice: CryptoPriceData | null
  narrativeVelocity: NarrativeVelocity[]
  newsVolume: NewsVolumeData[]
  dataSources: DataSourceStatus[]
  lastUpdated: Date
  signal: SignalData | null
  asset: AssetInfo
  fearAndGreed: FearAndGreedData | null
}

export interface ChatMessage {
  id: string
  role: 'user' | 'assistant'
  content: string
  timestamp: Date
  dataContext?: string[]
}

export interface ConflictingNarratives {
  narrative1: NarrativeCluster
  narrative2: NarrativeCluster
  conflictType: 'opposing' | 'contradictory' | 'competing'
  description: string
}

export interface CryptoPricePoint {
  date: string
  price: number
  open: number
  high: number
  low: number
  volume: number
}

export interface CryptoPriceData {
  symbol: string
  currentPrice: number
  change24h: number
  changePercent24h: number
  high24h: number
  low24h: number
  volume24h: number
  marketCap?: number
  priceHistory: CryptoPricePoint[]
  available: boolean
  lastUpdated: Date
}

// Supported assets for multi-asset UI
export const SUPPORTED_ASSETS: AssetInfo[] = [
  { symbol: 'BTCUSDT', base: 'BTC', name: 'Bitcoin',  color: '#F7931A' },
  { symbol: 'ETHUSDT', base: 'ETH', name: 'Ethereum', color: '#627EEA' },
  { symbol: 'SOLUSDT', base: 'SOL', name: 'Solana',   color: '#9945FF' },
  { symbol: 'ADAUSDT', base: 'ADA', name: 'Cardano',  color: '#0033AD' },
  { symbol: 'XRPUSDT', base: 'XRP', name: 'Ripple',   color: '#00AAE4' },
  { symbol: 'DOGEUSDT', base: 'DOGE', name: 'Dogecoin', color: '#C2A633' },
]
