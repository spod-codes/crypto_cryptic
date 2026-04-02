// Crypto Prophet API — Ollama (Qwen) Edition
// Pipeline: Query Router → System Data Fetch → Prompt Builder → Ollama → Response
// DO NOT use edge runtime — Ollama runs on localhost which edge can't reach

import { NextResponse } from 'next/server'
import { fetchAllRSSNarratives } from '@/lib/services/rss-service'
import { clusterNarratives, detectConflicts, generateSignal } from '@/lib/services/narrative-engine'
import { SUPPORTED_ASSETS, AssetInfo, NarrativeCluster, ConflictingNarratives, SignalData, WhaleTrade } from '@/lib/types'
import { fetchFearAndGreed, FearAndGreedData } from '@/lib/services/fear-and-greed-service'
import { mergeAndSaveNarratives } from '@/lib/services/db-service'
import { fetchDexScreenerData } from '@/lib/services/dexscreener-service'
import { fetchPolymarketOdds } from '@/lib/services/polymarket-service'
import { fetchWhaleTrades } from '@/lib/services/whale-service'
import { DexScreenerData, PolymarketData } from '@/lib/types'
import { fetchCryptoPrice } from '@/lib/services/crypto-asset-service'

export const dynamic = 'force-dynamic'
// Node runtime — edge runtime cannot reach localhost:11434
export const runtime = 'nodejs'

const OLLAMA_URL   = 'http://localhost:11434/api/generate'
const OLLAMA_MODEL = 'qwen3:8b'

interface CopilotRequest {
  message: string
  symbol?: string
}

// ─── 1. QUERY ROUTER ──────────────────────────────────────────────────────────
type QueryMode = 'grounded' | 'extended' | 'prediction'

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

  // Extract day count if specified (e.g., "15 days", "next 30 days")
  let days = 7
  const dayMatch = question.match(/(\d+)\s*(day|week)/i)
  if (dayMatch) {
    const val = parseInt(dayMatch[1])
    const unit = dayMatch[2].toLowerCase()
    days = unit.includes('week') ? val * 7 : val
  }
  
  // Cap at 30 days for reliability
  days = Math.max(1, Math.min(30, days))

  return { mode, days }
}

// ─── 2. SYSTEM DATA FETCH ─────────────────────────────────────────────────────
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
}

async function fetchSystemContext(asset: AssetInfo, mode: QueryMode): Promise<SystemContext> {
  const base: SystemContext = {
    mode, asset,
    clusters: [], conflicts: [], signal: null,
    sentiment: { bullish: 0, bearish: 0, neutral: 0, total: 0 },
    dataAvailable: false,
    fearAndGreed: null,
    historyCount: 0,
    dexData: null,
    polymarket: [],
    currentPrice: null,
    whaleTrades: []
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
    merged7DayItems.forEach(n => sentiment[n.sentiment]++)

    return {
      mode, asset, clusters, conflicts, signal, sentiment,
      dataAvailable: true,
      fearAndGreed: fngData?.[0] || null,
      historyCount: merged7DayItems.length,
      dexData: dexData || null,
      polymarket: polymarket || [],
      currentPrice: priceData?.currentPrice ?? null,
      whaleTrades: whaleTrades || []
    }
  } catch {
    return { ...base, fearAndGreed: null, historyCount: 0, dexData: null, polymarket: [], currentPrice: null, whaleTrades: [] }
  }
}

// ─── 3. PROMPT BUILDER ───────────────────────────────────────────────────────
function buildPrompt(question: string, ctx: SystemContext): string {
  const { asset, clusters, conflicts, signal, sentiment, mode, dataAvailable, fearAndGreed, historyCount, whaleTrades } = ctx

  // System persona
  let prompt = `You are the "Crypto Prophet", a high-fidelity market intelligence engine for the Crypto Narrative Intelligence system.
You are visionary, precise, and authoritative. You combine on-chain whale activity, social narratives, and prediction market odds into a singular market interpretation.
Your job is to give concise, analytical answers grounded strictly in the 7-day system data.
You MUST base your entire response strictly on the 7-day historical data and live signals provided below. 
If whale activity (Big Boy Trades) is present, use it to confirm or deny the validity of current narratives.
Do not give generic crypto answers or hallucinate. If data is insufficient, state that the oracle is clouded by lack of narrative volume.\n\n`

  // Attach system data for grounded or prediction queries
  if ((mode === 'grounded' || mode === 'prediction') && dataAvailable) {
    const topClusters = clusters.slice(0, 3)

    prompt += `=== LIVE PROPHETIC DATA (${asset.base}/USDT) ===\n\n`

    // Signal
    if (signal) {
      prompt += `SIGNAL: ${signal.type}  |  Probability: ${signal.probability}%  |  Confidence: ${signal.confidence}%\n`
      prompt += `Signal Reason: ${signal.reason}\n\n`
    }

    // Whale Activity
    if (whaleTrades && whaleTrades.length > 0) {
      prompt += `WHALE ACTIVITY (Big Boy Trades >$1M):\n`
      whaleTrades.forEach(t => {
        prompt += `  • $${(t.amountUsd / 1e6).toFixed(2)}M inflow of ${t.tokenSymbol} detected on-chain.\n`
      })
      prompt += `Whale Sentiment: High-conviction on-chain conviction detected.\n\n`
    }

    // Fear and Greed & History
    if (fearAndGreed) {
      prompt += `MACRO SENTIMENT: Global Crypto Fear & Greed Index is at ${fearAndGreed.value} (${fearAndGreed.value_classification})\n`
    }
    if (historyCount > 0) {
      prompt += `7-DAY HISTORY: You are analyzing ${historyCount} recorded narrative data points over the last 7 days for ${asset.base}.\n`
    }
    prompt += '\n'

    // Sentiment
    const { bullish, bearish, neutral, total } = sentiment
    if (total > 0) {
      prompt += `SENTIMENT (${total} narratives):\n`
      prompt += `  Bullish ${Math.round(bullish/total*100)}%  |  Bearish ${Math.round(bearish/total*100)}%  |  Neutral ${Math.round(neutral/total*100)}%\n\n`
    }

    // Top narratives
    if (topClusters.length > 0) {
      prompt += `TOP NARRATIVE CLUSTERS:\n`
      topClusters.forEach((c, i) => {
        prompt += `  ${i+1}. ${c.name} — Strength: ${c.strength}/100, Phase: ${c.phase}, Sentiment: ${c.sentiment}, Velocity: ${c.velocity.toFixed(1)}/day\n`
      })
      prompt += '\n'
    }

    // Conflicts
    if (conflicts.length > 0) {
      prompt += `ACTIVE CONFLICTS (${conflicts.length}):\n`
      conflicts.slice(0, 3).forEach(c => {
        prompt += `  • ${c.narrative1.name} vs ${c.narrative2.name} [${c.conflictType}]\n`
      })
      prompt += '\n'
    }

    // DexScreener on-chain data (memecoins)
    if (ctx.dexData) {
      prompt += `ON-CHAIN DATA (DexScreener):\n`
      prompt += `  Price: $${ctx.dexData.priceUsd}  |  24h Volume: $${(ctx.dexData.volume24h / 1e6).toFixed(1)}M  |  Liquidity: $${(ctx.dexData.liquidityUsd / 1e6).toFixed(1)}M  |  FDV: $${(ctx.dexData.fdv / 1e9).toFixed(2)}B\n\n`
    }

    // Polymarket prediction odds
    if (ctx.polymarket && ctx.polymarket.length > 0) {
      prompt += `POLYMARKET PREDICTIONS:\n`
      ctx.polymarket.forEach(p => {
        prompt += `  • "${p.title}" — ${p.probability}% Yes  |  Volume: $${(p.volume / 1e6).toFixed(1)}M\n`
      })
      prompt += '\n'
    }

    prompt += `=== END OF PROPHETIC DATA ===\n\n`
  } else if ((mode === 'grounded' || mode === 'prediction') && !dataAvailable) {
    prompt += `NOTE: Live prophetic data is currently unavailable. Answer based on general market knowledge but flag the oracle's blindness clearly.\n\n`
  } else {
    // Extended mode — include minimal context if available
    if (dataAvailable && signal) {
      prompt += `MINIMAL CONTEXT: Asset=${asset.base}, Signal=${signal.type}, Top Narrative=${clusters[0]?.name ?? 'N/A'}\n\n`
    }
  }

  prompt += `USER SEEKING PROPHECY: ${question}\n\n`
  prompt += `INSTRUCTIONS:\n`
  prompt += `- Be concise, mystical yet analytical (max 4-6 sentences unless more detail is needed)\n`
  prompt += `- Synthesize Whale activity and Narratives into a single "Prophecy"\n`
  prompt += `- For trading questions, always note: "Not financial advice"\n`
  prompt += `- If data is insufficient, say "Oracle is clouded — insufficient data"\n`
  if (mode === 'prediction') {
    prompt += `- The user is seeking a PROPHECY/FORECAST. You MUST provide a directional outlook with high-conviction reasoning.\n`
    prompt += `- Mention key price levels, narrative momentum, and the "Whale Signal" if present.\n`
  }
  prompt += `\nPROPHECY:`

  return prompt
}

// ─── 3b. FORECAST GENERATOR ──────────────────────────────────────────────────
interface ForecastPoint {
  day: string
  price: number
  low: number
  high: number
}

function generateForecast(ctx: SystemContext, totalDays: number = 7): ForecastPoint[] | null {
  if (!ctx.currentPrice || ctx.currentPrice <= 0) return null

  const price = ctx.currentPrice
  const { signal, sentiment, clusters } = ctx

  // Derive directional bias from narrative signals
  let dailyDrift = 0 // percentage per day
  if (signal) {
    if (signal.type === 'BUY')  dailyDrift = 0.005 + (signal.probability / 10000)
    if (signal.type === 'SELL') dailyDrift = -0.005 - (signal.probability / 10000)
    if (signal.type === 'HOLD') dailyDrift = 0.001 * (Math.random() > 0.5 ? 1 : -1)
  }

  // Adjust by sentiment ratio
  if (sentiment.total > 0) {
    const sentimentBias = (sentiment.bullish - sentiment.bearish) / sentiment.total
    dailyDrift += sentimentBias * 0.005 // increased bias weight
  }

  // Adjust by active conflicts (higher conflict = more uncertainty/volatility)
  const conflictFactor = 1 + (ctx.conflicts.length * 0.05)
  dailyDrift = dailyDrift / conflictFactor // conflicts dampen directional certainty
  
  // Adjust by narrative velocity (strong narratives = bigger moves)
  const avgVelocity = clusters.length > 0
    ? clusters.reduce((s, c) => s + c.velocity, 0) / clusters.length
    : 0
  const volatilityMultiplier = (1 + Math.min(avgVelocity / 40, 0.8)) * conflictFactor

  // Generate forward projection
  const points: ForecastPoint[] = []
  let currentPrice = price

  for (let i = 0; i <= totalDays; i++) {
    const date = new Date()
    date.setDate(date.getDate() + i)
    const dayStr = date.toISOString().split('T')[0]

    if (i === 0) {
      points.push({ day: dayStr, price: currentPrice, low: currentPrice, high: currentPrice })
    } else {
      // Random walk with narrative-driven drift
      const noise = (Math.random() - 0.48) * 0.02 * volatilityMultiplier
      const change = dailyDrift + noise
      currentPrice = currentPrice * (1 + change)
      
      // Confidence bands widen over time
      const bandWidth = price * 0.01 * i * volatilityMultiplier
      points.push({
        day: dayStr,
        price: Math.round(currentPrice * 100) / 100,
        low:   Math.round((currentPrice - bandWidth) * 100) / 100,
        high:  Math.round((currentPrice + bandWidth) * 100) / 100
      })
    }
  }

  return points
}

// ─── 4. OLLAMA CALL ───────────────────────────────────────────────────────────
async function callOllama(prompt: string): Promise<string> {
  const res = await fetch(OLLAMA_URL, {
    method:  'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model:  OLLAMA_MODEL,
      prompt,
      stream: false,
      options: {
        temperature: 0.4,   // slightly creative but analytical
        top_p:       0.9,
        num_predict: 400,   // keep answers tight
        num_ctx:     2048,  // constrain context window to reduce RAM usage
      }
    }),
    signal: AbortSignal.timeout(60000), // 60s max for local LLM
    cache: 'no-store' // Fix Next.js aggressive caching to ensure sync
  })

  if (!res.ok) {
    const err = await res.text().catch(() => 'Unknown error')
    throw new Error(`Ollama error ${res.status}: ${err}`)
  }

  const data = await res.json()
  const text: string = data.response ?? ''
  // Trim any output after </think> tag if Qwen uses chain-of-thought
  const thinkEnd = text.indexOf('</think>')

  return (thinkEnd !== -1 ? text.slice(thinkEnd + 8) : text).trim()
}

// ─── 5. MAIN HANDLER ─────────────────────────────────────────────────────────
export async function POST(request: Request) {
  try {
    const body: CopilotRequest = await request.json()
    const { message, symbol = 'BTCUSDT' } = body

    if (!message?.trim()) {
      return NextResponse.json({
        response: 'Please ask a question about crypto market narratives or trading signals.',
        mode: null
      })
    }

    const asset = SUPPORTED_ASSETS.find(a => a.symbol === symbol) || SUPPORTED_ASSETS[0]

    // Step 1 — Route
    const { mode, days } = routeQuery(message)

    // Step 2 — Fetch system data
    const ctx = await fetchSystemContext(asset, mode)

    // Step 3 — Build prompt
    const prompt = buildPrompt(message, ctx)

    // Step 4 — Call Ollama
    let response: string
    try {
      response = await callOllama(prompt)
      if (!response) throw new Error('Empty response from Ollama')
    } catch (ollamaErr: any) {
      console.error('[Copilot] Ollama unreachable:', ollamaErr)
      const errMsg = ollamaErr?.message || ''
      if (errMsg.includes('more memory than is available')) {
        response = `⚠️ **Ollama Out of Memory** — The model \`${OLLAMA_MODEL}\` requires more RAM than is currently free on your system.\n\n**Fix:** Close other applications to free RAM, or run a smaller model:\n\`\`\`\nollama run qwen2.5:1.5b\n\`\`\`\n\nFalling back to rule-based analysis:\n\n` + buildFallbackResponse(message, ctx)
      } else {
        response = buildFallbackResponse(message, ctx)
      }
    }

    // Generate forecast if prediction mode
    const forecast = mode === 'prediction' ? generateForecast(ctx, days) : null

    return NextResponse.json({
      response,
      mode,
      forecast,
      dataContext: {
        narrativeCount:   ctx.sentiment.total,
        clusterCount:     ctx.clusters.length,
        conflictCount:    ctx.conflicts.length,
        sourcesAvailable: ctx.dataAvailable ? 3 : 0,
        asset,
        ollamaUsed: !!response && !response.includes('offline — limit') && !response.includes('Ollama Out of Memory')
      }
    })

  } catch (error) {
    console.error('[Copilot] Fatal error:', error)
    return NextResponse.json({
      response: 'Unable to process your query. Please try again in a moment.',
      mode: null,
      dataContext: null
    })
  }
}

// ─── FALLBACK (when Ollama is offline) ────────────────────────────────────────
function buildFallbackResponse(question: string, ctx: SystemContext): string {
  const { asset, signal, clusters, conflicts, sentiment, dataAvailable } = ctx
  const q = question.toLowerCase()

  if (!dataAvailable) {
    return `⚠️ Ollama is offline and no system data is available. Please check that Ollama is running with: \`ollama run ${OLLAMA_MODEL}\``
  }

  if (q.includes('signal') || q.includes('buy') || q.includes('sell') || q.includes('hold')) {
    return signal
      ? `**${asset.base} Signal: ${signal.type}** (${signal.probability}% probability, ${signal.confidence}% confidence)\n\n${signal.reason}\n\n⚠️ *Ollama offline — rule-based response. Not financial advice.*`
      : 'Signal unavailable. Please refresh data.'
  }

  if (q.includes('sentiment')) {
    const { bullish, bearish, neutral, total } = sentiment
    if (total === 0) return 'No sentiment data available.'
    const dom = bullish >= bearish && bullish >= neutral ? 'BULLISH' : bearish > neutral ? 'BEARISH' : 'NEUTRAL'
    return `**${asset.base} Sentiment:** ${dom} dominant across ${total} narratives (${Math.round(Math.max(bullish,bearish,neutral)/total*100)}%)\n\n⚠️ *Ollama offline — rule-based response.*`
  }

  const top = clusters.slice(0, 3).map(c => `${c.name} (${c.sentiment}, strength ${c.strength})`).join(', ')
  return `**${asset.base} Overview:** ${clusters.length} clusters, ${conflicts.length} conflicts, Signal: ${signal?.type ?? 'N/A'}\nTop narratives: ${top || 'None'}\n\n⚠️ *Ollama offline — limited rule-based response.*`
}
