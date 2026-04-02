// Core Types for Crypto Narrative Intelligence System

export type SentimentType = 'bullish' | 'bearish' | 'neutral'
export type LifecyclePhase = 'emergence' | 'acceleration' | 'peak' | 'decay'
export type SignalType = 'BUY' | 'SELL' | 'HOLD'
import { FearAndGreedData } from './services/fear-and-greed-service'

export interface AssetInfo {
  id: string
  symbol: string    // e.g. 'BTCUSDT'
  base: string      // e.g. 'BTC'
  name: string      // e.g. 'Bitcoin'
  color: string     // hex accent color for charts
  category?: 'Majors' | 'Alt-L1s' | 'L2s' | 'DeFi/RWA' | 'AI/Infra' | 'Stables/Gold' | 'Memecoins' | 'Altcoins' | 'PolitiFi'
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

export interface DexScreenerData {
  priceUsd: string;
  volume24h: number;
  liquidityUsd: number;
  fdv: number;
  pairUrl: string;
}

export interface PolymarketData {
  title: string;
  probability: number;
  volume: number;
  url: string;
}

export interface WhaleTrade {
  id: string;
  timestamp: string;
  fromAddress: string;
  toAddress: string;
  amountUsd: number;
  tokenSymbol: string;
  txHash: string;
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
  dexData?: DexScreenerData | null
  polymarket?: PolymarketData[] | null
  whaleTrades?: WhaleTrade[] | null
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

export interface ForecastCandle {
  day: string
  open: number
  high: number
  low: number
  close: number
}

export interface HourlyForecastPoint {
  hour: number
  price: number
  changePercent: number
  sentiment: SentimentType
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
  // ── Majors (Top Market Caps) ──
  { id: '1',  symbol: 'BTCUSDT',  base: 'BTC',   name: 'Bitcoin',       color: '#F7931A', category: 'Majors' },
  { id: '2',  symbol: 'ETHUSDT',  base: 'ETH',   name: 'Ethereum',      color: '#627EEA', category: 'Majors' },
  { id: '3',  symbol: 'BNBUSDT',  base: 'BNB',   name: 'BNB',           color: '#F3BA2F', category: 'Majors' },
  { id: '4',  symbol: 'SOLUSDT',  base: 'SOL',   name: 'Solana',        color: '#9945FF', category: 'Majors' },
  { id: '5',  symbol: 'XRPUSDT',  base: 'XRP',   name: 'Ripple',        color: '#00AAE4', category: 'Majors' },

  // ── Alt-L1s (Top Layer 1 Blockchains) ──
  { id: '6',  symbol: 'ADAUSDT',  base: 'ADA',   name: 'Cardano',       color: '#0033AD', category: 'Alt-L1s' },
  { id: '7',  symbol: 'AVAXUSDT', base: 'AVAX',  name: 'Avalanche',     color: '#E84142', category: 'Alt-L1s' },
  { id: '8',  symbol: 'DOTUSDT',  base: 'DOT',   name: 'Polkadot',      color: '#E6007A', category: 'Alt-L1s' },
  { id: '9',  symbol: 'TRXUSDT',  base: 'TRX',   name: 'TRON',          color: '#FF0013', category: 'Alt-L1s' },
  { id: '10', symbol: 'LINKUSDT', base: 'LINK',  name: 'Chainlink',     color: '#2A5ADA', category: 'Alt-L1s' },
  { id: '11', symbol: 'SUIUSDT',  base: 'SUI',   name: 'Sui',           color: '#6FB1E7', category: 'Alt-L1s' },
  { id: '12', symbol: 'APTUSDT',  base: 'APT',   name: 'Aptos',         color: '#2DD8A3', category: 'Alt-L1s' },
  { id: '13', symbol: 'NEARUSDT', base: 'NEAR',  name: 'NEAR Protocol', color: '#00C08B', category: 'Alt-L1s' },
  { id: '14', symbol: 'ATOMUSDT', base: 'ATOM',  name: 'Cosmos',        color: '#2E3148', category: 'Alt-L1s' },
  { id: '15', symbol: 'ICPUSDT',  base: 'ICP',   name: 'Internet Comp', color: '#F15A24', category: 'Alt-L1s' },
  { id: '16', symbol: 'HBARUSDT', base: 'HBAR',  name: 'Hedera',        color: '#333333', category: 'Alt-L1s' },
  { id: '17', symbol: 'FILUSDT',  base: 'FIL',   name: 'Filecoin',      color: '#0090FF', category: 'Alt-L1s' },
  { id: '18', symbol: 'TIAUSDT',  base: 'TIA',   name: 'Celestia',      color: '#7B2BF9', category: 'Alt-L1s' },
  { id: '19', symbol: 'KASUSDT',  base: 'KAS',   name: 'Kaspa',         color: '#70C5CE', category: 'Alt-L1s' },
  { id: '20', symbol: 'STXUSDT',  base: 'STX',   name: 'Stacks',        color: '#5546FF', category: 'Alt-L1s' },

  // ── L2s (Scaling Solutions) ──
  { id: '21', symbol: 'MATICUSDT',base: 'POL',   name: 'Polygon',       color: '#8247E5', category: 'L2s' },
  { id: '22', symbol: 'OPUSDT',   base: 'OP',    name: 'Optimism',      color: '#FF0420', category: 'L2s' },
  { id: '23', symbol: 'ARBUSDT',  base: 'ARB',   name: 'Arbitrum',      color: '#28A0F0', category: 'L2s' },
  { id: '24', symbol: 'MNTUSDT',  base: 'MNT',   name: 'Mantle',        color: '#000000', category: 'L2s' },
  { id: '25', symbol: 'LDOUSDT',  base: 'LDO',   name: 'Lido',          color: '#00A3FF', category: 'L2s' },
  { id: '26', symbol: 'STRKUSDT', base: 'STRK',  name: 'Starknet',      color: '#1A0D31', category: 'L2s' },
  { id: '27', symbol: 'ZKUSDT',   base: 'ZK',    name: 'zkSync',        color: '#FFFFFF', category: 'L2s' },

  // ── DeFi & RWA (Finance & Assets) ──
  { id: '28', symbol: 'UNIUSDT',  base: 'UNI',    name: 'Uniswap',      color: '#FF007A', category: 'DeFi/RWA' },
  { id: '29', symbol: 'AAVEUSDT', base: 'AAVE',   name: 'Aave',         color: '#B6509E', category: 'DeFi/RWA' },
  { id: '30', symbol: 'MKRUSDT',  base: 'MKR',    name: 'Maker',        color: '#1AAB9B', category: 'DeFi/RWA' },
  { id: '31', symbol: 'SNXUSDT',  base: 'SNX',    name: 'Synthetix',    color: '#00D1FF', category: 'DeFi/RWA' },
  { id: '32', symbol: 'COMPUSDT', base: 'COMP',   name: 'Compound',     color: '#00D395', category: 'DeFi/RWA' },
  { id: '33', symbol: 'CRVUSDT',  base: 'CRV',    name: 'Curve',        color: '#000000', category: 'DeFi/RWA' },
  { id: '34', symbol: 'ONDOUSDT', base: 'ONDO',   name: 'Ondo',         color: '#E29C1F', category: 'DeFi/RWA' },
  { id: '35', symbol: 'PENDLEUSDT', base: 'PENDLE', name: 'Pendle',     color: '#16D3C9', category: 'DeFi/RWA' },

  // ── AI & Infra (Architecture & Data) ──
  { id: '36', symbol: 'RENDERUSDT', base: 'RENDER', name: 'Render',     color: '#1ECBE1', category: 'AI/Infra' },
  { id: '37', symbol: 'FETUSDT',   base: 'FET',     name: 'ASI',        color: '#000000', category: 'AI/Infra' },
  { id: '38', symbol: 'TAOUSDT',   base: 'TAO',     name: 'Bittensor',  color: '#00D1FF', category: 'AI/Infra' },
  { id: '39', symbol: 'AKTUSDT',   base: 'AKT',     name: 'Akash',      color: '#E01B24', category: 'AI/Infra' },
  { id: '40', symbol: 'GRTUSDT',   base: 'GRT',     name: 'The Graph',  color: '#6742ED', category: 'AI/Infra' },
  { id: '41', symbol: 'ENSUSDT',   base: 'ENS',     name: 'ENS',        color: '#5298FF', category: 'AI/Infra' },
  { id: '42', symbol: 'THETAUSDT', base: 'THETA',   name: 'Theta',      color: '#2DE0E5', category: 'AI/Infra' },
  { id: '43', symbol: 'ARUSDT',    base: 'AR',      name: 'Arweave',    color: '#000000', category: 'AI/Infra' },

  // ── Stables & Gold (Commodities) ──
  { id: '44', symbol: 'USDTUSDT',  base: 'USDT',   name: 'Tether',      color: '#26A17B', category: 'Stables/Gold' },
  { id: '45', symbol: 'USDCUSDT',  base: 'USDC',   name: 'USD Coin',    color: '#2775CA', category: 'Stables/Gold' },
  { id: '46', symbol: 'DAIUSDT',   base: 'DAI',    name: 'Dai',         color: '#F5AC37', category: 'Stables/Gold' },
  { id: '47', symbol: 'PAXGUSDT',  base: 'PAXG',   name: 'Pax Gold',    color: '#E4CE63', category: 'Stables/Gold' },
  { id: '48', symbol: 'ENAUSDT',   base: 'ENA',    name: 'Ethena',      color: '#000000', category: 'Stables/Gold' },

  // ── Memecoins (Culture & Community) ──
  { id: '49', symbol: 'DOGEUSDT',  base: 'DOGE',   name: 'Dogecoin',    color: '#C2A633', category: 'Memecoins' },
  { id: '50', symbol: 'SHIBUSDT',  base: 'SHIB',   name: 'Shiba Inu',   color: '#E25A38', category: 'Memecoins' },
  { id: '51', symbol: 'PEPEUSDT',  base: 'PEPE',   name: 'Pepe',        color: '#33A652', category: 'Memecoins' },
  { id: '52', symbol: 'WIFUSDT',   base: 'WIF',    name: 'dogwifhat',   color: '#E1B88B', category: 'Memecoins' },
  { id: '53', symbol: 'FLOKIUSDT', base: 'FLOKI',  name: 'Floki',       color: '#E8A317', category: 'Memecoins' },
  { id: '54', symbol: 'BONKUSDT',  base: 'BONK',   name: 'Bonk',        color: '#F5A623', category: 'Memecoins' },
  { id: '55', symbol: 'TRUMPUSDT', base: 'TRUMP',  name: 'TRUMP',       color: '#B22234', category: 'Memecoins' },
  { id: '56', symbol: 'POPCATUSDT',base: 'POPCAT', name: 'Popcat',      color: '#FFFFFF', category: 'Memecoins' },
  { id: '57', symbol: 'BRETTUSDT', base: 'BRETT',  name: 'Brett',       color: '#28A0F0', category: 'Memecoins' },
  { id: '58', symbol: 'MOGUSDT',   base: 'MOG',    name: 'Mog Coin',    color: '#8A2BE2', category: 'Memecoins' },
  { id: '59', symbol: 'BOMEUSDT',  base: 'BOME',   name: 'Book of Meme',color: '#000000', category: 'Memecoins' },
  { id: '60', symbol: 'TURBOUSDT', base: 'TURBO',  name: 'Turbo',       color: '#F3BA2F', category: 'Memecoins' },
]

