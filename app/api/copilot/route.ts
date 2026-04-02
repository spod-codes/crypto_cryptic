// Crypto Prophet API — Ollama (Qwen) Edition
// Pipeline: Query Router → System Data Fetch → Prompt Builder → Ollama → Response
// DO NOT use edge runtime — Ollama runs on localhost which edge can't reach

import { NextResponse } from 'next/server'
import { fetchAllRSSNarratives } from '@/lib/services/rss-service'
import { clusterNarratives, detectConflicts, generateSignal } from '@/lib/services/narrative-engine'
import { SUPPORTED_ASSETS, AssetInfo, NarrativeCluster, ConflictingNarratives, SignalData, WhaleTrade, NarrativeItem, ForecastCandle } from '@/lib/types'
import { fetchFearAndGreed, FearAndGreedData } from '@/lib/services/fear-and-greed-service'
import { mergeAndSaveNarratives } from '@/lib/services/db-service'
import { fetchDexScreenerData } from '@/lib/services/dexscreener-service'
import { fetchPolymarketOdds } from '@/lib/services/polymarket-service'
import { fetchWhaleTrades } from '@/lib/services/whale-service'
import { DexScreenerData, PolymarketData, HourlyForecastPoint } from '@/lib/types'
import { fetchCryptoPrice } from '@/lib/services/crypto-asset-service'

export const dynamic = 'force-dynamic'
// Node runtime — edge runtime cannot reach localhost:11434
export const runtime = 'nodejs'

const OLLAMA_URL = 'http://localhost:11434/api/generate'
const PREFERRED_MODELS = ['qwen2.5:7b', 'qwen2:7b', 'qwen:8b', 'llama3:8b', 'mistral:7b']

interface CopilotRequest {
  message?: string
  symbol?: string
  forecastOnly?: boolean
}

type QueryMode = 'grounded' | 'extended' | 'prediction'

interface SystemContext {
  mode:        QueryMode
  asset:       AssetInfo
  clusters:    NarrativeCluster[]
  conflicts:   ConflictingNarratives[]
  signal:      SignalData | null
  sentiment:   { bullish: number; bearish: number; neutral: number; total: number }
  dataAvailable: boolean
  fearAndGreed: FearAndGreedData | null
  historyCount: number
  dexData: DexScreenerData | null
  polymarket: PolymarketData[]
  currentPrice: number | null
  whaleTrades: WhaleTrade[]
  rawNarratives: NarrativeItem[]
}

const GROUNDED_PATTERNS = [
  /\b(btc|eth|sol|ada|xrp|doge|bitcoin|ethereum|solana|cardano)\b/i,
  /\b(signal|buy|sell|hold|trade|position)\b/i,
  /\b(narrative|cluster|theme|sentiment|bullish|bearish|neutral)\b/i,
  /\b(conflict|contradict|diverge|competing)\b/i,
  /\b(whale|accumulation|etf|regulation|altcoin|season|dominance|big boy|inflow)\b/i,
  /\b(velocity|momentum|accelerat|trend|phase)\b/i,
  /\b(price|chart|market|volume|support|resistance)\b/i,
]

const PREDICTION_PATTERNS = [
  /\b(predict|prediction|forecast|future|will .+ go|where .+ heading|next week|next month|outlook|projection|target|price target|expected|estimate|potential|could reach|might reach|prophesy|prophecy|doom|moon)\b/i,
  /\b(outlook|upside|downside|trend .+ continue|bullish on|bearish on)\b/i,
  /\b(what do you think about|how does .+ look|should i buy|should i sell)\b/i,
]

function routeQuery(question: string): { mode: QueryMode, days: number } {
  let mode: QueryMode = GROUNDED_PATTERNS.some(p => p.test(question)) ? 'grounded' : 'extended'
  if (PREDICTION_PATTERNS.some(p => p.test(question))) mode = 'prediction'

  let days = 7
  const dayMatch = question.match(/(\d+)\s*(day|week)/i)
  if (dayMatch) {
    const val = parseInt(dayMatch[1])
    const unit = dayMatch[2].toLowerCase()
    days = unit.includes('week') ? val * 7 : val
  }
  days = Math.max(1, Math.min(30, days))
  return { mode, days }
}

async function fetchSystemContext(asset: AssetInfo, mode: QueryMode): Promise<SystemContext> {
  const base: SystemContext = {
    mode, asset, clusters: [], conflicts: [], signal: null,
    sentiment: { bullish: 0, bearish: 0, neutral: 0, total: 0 },
    dataAvailable: false, fearAndGreed: null, historyCount: 0,
    dexData: null, polymarket: [], currentPrice: null, whaleTrades: [], rawNarratives: []
  }
  try {
    const rssResult = await fetchAllRSSNarratives(asset)
    const merged7DayItems = await mergeAndSaveNarratives(rssResult.items, asset.base)
    if (merged7DayItems.length === 0) return base
    const clusters  = clusterNarratives(merged7DayItems)
    const conflicts = detectConflicts(clusters)
    const signal    = generateSignal(clusters, conflicts, asset)
    const [fngData, dexData, polymarket, priceData, whaleTrades] = await Promise.all([
      fetchFearAndGreed(),
      fetchDexScreenerData(asset),
      fetchPolymarketOdds(asset),
      fetchCryptoPrice(asset),
      fetchWhaleTrades(asset)
    ])
    const sentiment = { bullish: 0, bearish: 0, neutral: 0, total: merged7DayItems.length }
    merged7DayItems.forEach(n => {
      if (n.sentiment === 'bullish') sentiment.bullish++
      else if (n.sentiment === 'bearish') sentiment.bearish++
      else sentiment.neutral++
    })
    return {
      mode, asset, clusters, conflicts, signal, sentiment,
      dataAvailable: true,
      fearAndGreed: fngData?.[0] || null,
      historyCount: merged7DayItems.length,
      dexData: dexData || null,
      polymarket: polymarket || [],
      currentPrice: priceData?.currentPrice ?? null,
      whaleTrades: whaleTrades || [],
      rawNarratives: merged7DayItems
    }
  } catch (err) {
    console.error('[Copilot] Context fetch error:', err)
    return base
  }
}

async function getBestAvailableModel(): Promise<string> {
  try {
    const res = await fetch('http://localhost:11434/api/tags', { signal: AbortSignal.timeout(5000) })
    if (!res.ok) return 'qwen2:7b'
    const data = await res.json()
    const models: string[] = (data.models ?? []).map((m: any) => m.name)
    for (const p of PREFERRED_MODELS) {
      if (models.includes(p)) return p
    }
    const fallback = models.find(m => m.includes('qwen') || m.includes('llama') || m.includes('mistral'))
    return fallback || (models.length > 0 ? models[0] : 'qwen2:7b')
  } catch {
    return 'qwen2:7b'
  }
}

async function callOllama(prompt: string): Promise<string> {
  const model = await getBestAvailableModel()
  const res = await fetch(OLLAMA_URL, {
    method:  'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model:  model,
      prompt,
      stream: false,
      options: { temperature: 0.6, top_p: 0.9, num_predict: 2048, num_ctx: 8192 }
    }),
    signal: AbortSignal.timeout(60000),
    cache: 'no-store'
  })
  if (!res.ok) {
    const err = await res.text().catch(() => 'Unknown error')
    throw new Error(`Ollama error ${res.status}: ${err}`)
  }
  const data = await res.json()
  const text: string = data.response ?? ''
  const thinkEnd = text.indexOf('</think>')
  return (thinkEnd !== -1 ? text.slice(thinkEnd + 8) : text).trim()
}

// ─── 3. PROMPT BUILDER (DATA-FIRST v3.0) ──────────────────────────────────────
function buildPrompt(question: string, ctx: SystemContext, forecastDays: number): string {
  const { asset, clusters, signal, dataAvailable, fearAndGreed, whaleTrades, rawNarratives } = ctx
  let prompt = `System: You are the "Crypto Prophet", a high-fidelity market intelligence engine. Your task is to provide an analytical synthesis of the last 7 days of raw data into a 600-word prophecy.\n\n`
  if (dataAvailable) {
    prompt += `BLOCK 1: THE RAW EVIDENCE (PAST 7 DAYS)\n`
    prompt += `Historical Narratives (Last 100 items for ${asset.base}):\n`
    if (rawNarratives && rawNarratives.length > 0) {
      rawNarratives.slice(0, 100).forEach(n => {
        const date = new Date(n.publishedAt).toLocaleDateString()
        prompt += `• [${date}] ${n.source}: "${n.title}" (Sentiment: ${n.sentiment})\n`
      })
    } else {
      prompt += `[Notice: No raw items found in the 7-day memory. Visions may be clouded.]\n`
    }
    prompt += `\nInternal Market Signals:\n`
    if (signal) prompt += `• Signal: ${signal.type} (${signal.probability}% Prob) | Rationale: ${signal.reason}\n`
    if (whaleTrades.length > 0) {
      prompt += `• Whale Activity: ${whaleTrades.length} big-ticket trades registered ($1M+).\n`
      whaleTrades.forEach(t => prompt += `  - ${(t.amountUsd / 1e6).toFixed(1)}M inflow of ${t.tokenSymbol}\n`)
    }
    if (fearAndGreed) prompt += `• Global Sentiment: Index at ${fearAndGreed.value} (${fearAndGreed.value_classification})\n`
    prompt += `\nDominant Themes:\n`
    clusters.slice(0, 5).forEach(c => prompt += `• ${c.name} (Strength: ${c.strength}/100, Sentiment: ${c.sentiment})\n`)
    prompt += `BLOCK 1 END.\n\n`
  }
  prompt += `BLOCK 2: THE USER QUERY\n`
  prompt += `Query: "${question}"\n`
  prompt += `BLOCK 2 END.\n\n`
  prompt += `BLOCK 3: THE ANALYTICAL TASK (600 WORDS)\n`
  prompt += `Instructions for the Prophet:\n`
  prompt += `1. Analyze the BLOCK 1 EVIDENCE meticulously.\n`
  prompt += `2. Synthesize whale activity with social narratives to address the Query in BLOCK 2.\n`
  prompt += `3. Provide an exhaustive, multi-paragraph 600-word analysis.\n`
  prompt += `4. Be authoritative and analytical. Clearly justify your vision for the NEXT ${forecastDays} DAYS using the past 7 days of history.\n`
  prompt += `5. End with "Not financial advice".\n`
  prompt += `BLOCK 3 END.\n\n`
  prompt += `PROPHECY:`
  return prompt
}

function generateForecast(ctx: SystemContext, totalDays: number = 7): ForecastCandle[] | null {
  if (!ctx.currentPrice || ctx.currentPrice <= 0) return null
  const price = ctx.currentPrice
  const { signal, sentiment, clusters } = ctx
  let dailyDrift = 0
  if (signal) {
    if (signal.type === 'BUY')  dailyDrift = 0.005 + (signal.probability / 10000)
    if (signal.type === 'SELL') dailyDrift = -0.005 - (signal.probability / 10000)
    if (signal.type === 'HOLD') dailyDrift = 0.001 * (Math.random() > 0.5 ? 1 : -1)
  }
  if (sentiment.total > 0) {
    const sentimentBias = (sentiment.bullish - sentiment.bearish) / sentiment.total
    dailyDrift += sentimentBias * 0.005
  }
  const conflictFactor = 1 + (ctx.conflicts.length * 0.05)
  dailyDrift = dailyDrift / conflictFactor
  const avgVelocity = clusters.length > 0 ? clusters.reduce((s: number, c: any) => s + (c.velocity || 0), 0) / clusters.length : 0
  const volatilityMultiplier = (1 + Math.min(avgVelocity / 40, 0.8)) * conflictFactor
  const points: ForecastCandle[] = []
  let currentOpen = price
  for (let i = 0; i <= totalDays; i++) {
    const date = new Date()
    date.setDate(date.getDate() + i)
    const dayStr = date.toISOString().split('T')[0]
    const noise = (Math.random() - 0.48) * 0.03 * volatilityMultiplier
    const change = dailyDrift + noise
    const close = currentOpen * (1 + change)
    const wick  = currentOpen * 0.01 * volatilityMultiplier
    const high  = Math.max(currentOpen, close) + wick * Math.random()
    const low   = Math.min(currentOpen, close) - wick * Math.random()
    points.push({ day: dayStr, open: Math.round(currentOpen * 100) / 100, high: Math.round(high * 100) / 100, low: Math.round(low * 100) / 100, close: Math.round(close * 100) / 100 })
    currentOpen = close
  }
  return points
}

function generateHourlyForecast(ctx: SystemContext): HourlyForecastPoint[] {
  if (!ctx.currentPrice || ctx.currentPrice <= 0) return []
  const price = ctx.currentPrice
  const { signal, sentiment, clusters } = ctx
  let dailyDrift = 0
  if (signal) {
    if (signal.type === 'BUY')  dailyDrift = 0.005 + (signal.probability / 10000)
    if (signal.type === 'SELL') dailyDrift = -0.005 - (signal.probability / 10000)
    if (signal.type === 'HOLD') dailyDrift = 0.001 * (Math.random() > 0.5 ? 1 : -1)
  }
  if (sentiment.total > 0) {
    const sentimentBias = (sentiment.bullish - sentiment.bearish) / sentiment.total
    dailyDrift += sentimentBias * 0.005
  }
  const conflictFactor = 1 + (ctx.conflicts.length * 0.05)
  dailyDrift = dailyDrift / conflictFactor
  const avgVelocity = clusters.length > 0 ? clusters.reduce((s: number, c: any) => s + (c.velocity || 0), 0) / clusters.length : 0
  const volatilityMultiplier = (1 + Math.min(avgVelocity / 40, 0.8)) * conflictFactor
  
  // Hourly drift
  const hourlyDrift = dailyDrift / 24
  const points: HourlyForecastPoint[] = []
  
  for (let i = 0; i <= 24; i++) {
    const noise = (Math.random() - 0.48) * 0.005 * volatilityMultiplier
    const totalChange = (hourlyDrift * i) + noise
    const projectedPrice = price * (1 + totalChange)
    const changePercent = totalChange * 100
    
    points.push({
      hour: i,
      price: Math.round(projectedPrice * 100) / 100,
      changePercent: Math.round(changePercent * 100) / 100,
      sentiment: totalChange > 0 ? 'bullish' : totalChange < 0 ? 'bearish' : 'neutral'
    })
  }
  return points
}

export async function POST(request: Request) {
  try {
    const body: CopilotRequest = await request.json()
    const { message = '', symbol = 'BTCUSDT', forecastOnly = false } = body
    
    const asset = SUPPORTED_ASSETS.find(a => a.symbol === symbol) || SUPPORTED_ASSETS[0]
    const { mode, days } = routeQuery(message)
    const ctx = await fetchSystemContext(asset, mode)
    
    let response = ''
    if (!forecastOnly && message.trim()) {
      const prompt = buildPrompt(message, ctx, days)
      try {
        response = await callOllama(prompt)
        if (!response) throw new Error('Empty')
      } catch (ollamaErr: any) {
        console.error('[Copilot] Ollama Error:', ollamaErr.message)
        response = buildFallbackResponse(message, ctx)
      }
    }
    
    const forecast = (mode === 'prediction' || forecastOnly) ? generateForecast(ctx, days) : null
    const hourlyForecast = generateHourlyForecast(ctx)
    
    return NextResponse.json({
      response: response || (forecastOnly ? 'Forecast update success.' : 'Ask a question.'),
      mode, forecast, hourlyForecast,
      dataContext: {
        narrativeCount:   ctx.sentiment.total,
        clusterCount:     ctx.clusters.length,
        conflictCount:    ctx.conflicts.length,
        sourcesAvailable: ctx.dataAvailable ? 5 : 0,
        asset,
        ollamaUsed: !!response && !response.includes('offline')
      }
    })
  } catch (error) {
    console.error('[Copilot] Fatal:', error)
    return NextResponse.json({ response: 'Error.', mode: null, dataContext: null })
  }
}

function buildFallbackResponse(question: string, ctx: SystemContext): string {
  const { asset, signal, clusters, sentiment, conflicts } = ctx
  const dom = sentiment.bullish >= sentiment.bearish ? 'BULLISH' : 'BEARISH'
  
  return `### ${asset.base} Overview: ${clusters.length} clusters, Signal: ${signal?.type ?? 'HOLD'}, Sentiment: ${dom}

---
⚠️ **Ollama Offline — Intelligent Fallback Mode**

Based on my internal narrative engine:
- **Active Clusters**: ${clusters.length}
- **Market Signal**: ${signal?.type || 'HOLD'} (${signal?.probability || 0}% Probability)
- **Conflicts**: ${conflicts.length} narrative contradictions detected.

**You need Ollama on your local device to run the full OMEGA Intelligence model.**
`
}
