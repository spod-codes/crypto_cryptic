// Narrative Copilot API — Ollama (Qwen) Edition
// Pipeline: Query Router → System Data Fetch → Prompt Builder → Ollama → Response
// DO NOT use edge runtime — Ollama runs on localhost which edge can't reach

import { NextResponse } from 'next/server'
import { fetchAllRSSNarratives } from '@/lib/services/rss-service'
import { clusterNarratives, detectConflicts, generateSignal } from '@/lib/services/narrative-engine'
import { SUPPORTED_ASSETS, AssetInfo, NarrativeCluster, ConflictingNarratives, SignalData } from '@/lib/types'
import { fetchFearAndGreed, FearAndGreedData } from '@/lib/services/fear-and-greed-service'
import { get7DayHistory, saveHistoricalSignal, HistoryEntry } from '@/lib/services/db-service'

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
type QueryMode = 'grounded' | 'extended'

const GROUNDED_PATTERNS = [
  /\b(btc|eth|sol|ada|xrp|doge|bitcoin|ethereum|solana|cardano)\b/i,
  /\b(signal|buy|sell|hold|trade|position)\b/i,
  /\b(narrative|cluster|theme|sentiment|bullish|bearish|neutral)\b/i,
  /\b(conflict|contradict|diverge|competing)\b/i,
  /\b(whale|accumulation|etf|regulation|altcoin|season|dominance)\b/i,
  /\b(velocity|momentum|accelerat|trend|phase)\b/i,
  /\b(price|chart|market|volume|support|resistance)\b/i,
]

function routeQuery(question: string): QueryMode {
  return GROUNDED_PATTERNS.some(p => p.test(question)) ? 'grounded' : 'extended'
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
  history:      HistoryEntry[]
}

async function fetchSystemContext(asset: AssetInfo, mode: QueryMode): Promise<SystemContext> {
  const base: SystemContext = {
    mode, asset,
    clusters: [], conflicts: [], signal: null,
    sentiment: { bullish: 0, bearish: 0, neutral: 0, total: 0 },
    dataAvailable: false,
    fearAndGreed: null,
    history: []
  }

  try {
    const rssResult = await fetchAllRSSNarratives(asset)
    if (rssResult.items.length === 0) return base

    const clusters  = clusterNarratives(rssResult.items)
    const conflicts = detectConflicts(clusters)
    const signal    = generateSignal(clusters, conflicts, asset)
    const fngData   = await fetchFearAndGreed()
    const history   = await get7DayHistory(asset.base)

    if (signal) {
      await saveHistoricalSignal({
        timestamp: new Date().toISOString(),
        asset: asset.base,
        signalType: signal.type,
        signalProbability: signal.probability
      })
    }

    const sentiment = { bullish: 0, bearish: 0, neutral: 0, total: rssResult.items.length }
    rssResult.items.forEach(n => sentiment[n.sentiment]++)

    return { mode, asset, clusters, conflicts, signal, sentiment, dataAvailable: true, fearAndGreed: fngData?.[0] || null, history }
  } catch {
    return { ...base, fearAndGreed: null, history: [] }
  }
}

// ─── 3. PROMPT BUILDER ───────────────────────────────────────────────────────
function buildPrompt(question: string, ctx: SystemContext): string {
  const { asset, clusters, conflicts, signal, sentiment, mode, dataAvailable, fearAndGreed, history } = ctx

  // System persona
  let prompt = `You are a crypto market intelligence assistant for the Crypto Narrative Intelligence system.
Your job is to give concise, analytical answers grounded in system data.
Do NOT hallucinate. If data is insufficient, say so clearly.\n\n`

  // Attach system data for grounded queries
  if (mode === 'grounded' && dataAvailable) {
    const topClusters = clusters.slice(0, 3)

    prompt += `=== LIVE SYSTEM DATA (${asset.base}/USDT) ===\n\n`

    // Signal
    if (signal) {
      prompt += `SIGNAL: ${signal.type}  |  Probability: ${signal.probability}%  |  Confidence: ${signal.confidence}%\n`
      prompt += `Signal Reason: ${signal.reason}\n\n`
    }

    // Fear and Greed & History
    if (fearAndGreed) {
      prompt += `MACRO SENTIMENT: Global Crypto Fear & Greed Index is at ${fearAndGreed.value} (${fearAndGreed.value_classification})\n`
    }
    if (history.length > 0) {
      prompt += `7-DAY HISTORY: Analyzed ${history.length} recorded signals for ${asset.base} recently.\n`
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

    prompt += `=== END OF SYSTEM DATA ===\n\n`
  } else if (mode === 'grounded' && !dataAvailable) {
    prompt += `NOTE: Live system data is currently unavailable. Answer based on general crypto knowledge but flag this clearly.\n\n`
  } else {
    // Extended mode — include minimal context if available
    if (dataAvailable && signal) {
      prompt += `MINIMAL CONTEXT: Asset=${asset.base}, Signal=${signal.type}, Top Narrative=${clusters[0]?.name ?? 'N/A'}\n\n`
    }
  }

  prompt += `USER QUESTION: ${question}\n\n`
  prompt += `INSTRUCTIONS:\n`
  prompt += `- Be concise and analytical (max 4-6 sentences unless more detail is needed)\n`
  prompt += `- Reference system data when relevant\n`
  prompt += `- For trading questions, always note: "Not financial advice"\n`
  prompt += `- If data is insufficient, say "Insufficient data to determine confidently"\n`
  prompt += `- Do not repeat the system data verbatim — synthesize and interpret it\n\n`
  prompt += `RESPONSE:`

  return prompt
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
    const mode = routeQuery(message)

    // Step 2 — Fetch system data
    const ctx = await fetchSystemContext(asset, mode)

    // Step 3 — Build prompt
    const prompt = buildPrompt(message, ctx)

    // Step 4 — Call Ollama
    let response: string
    try {
      response = await callOllama(prompt)
      if (!response) throw new Error('Empty response from Ollama')
    } catch (ollamaErr) {
      console.error('[Copilot] Ollama unreachable:', ollamaErr)
      // Graceful degradation — fall back to rule-based if Ollama is down
      response = buildFallbackResponse(message, ctx)
    }

    return NextResponse.json({
      response,
      mode,
      dataContext: {
        narrativeCount:   ctx.sentiment.total,
        clusterCount:     ctx.clusters.length,
        conflictCount:    ctx.conflicts.length,
        sourcesAvailable: ctx.dataAvailable ? 3 : 0,
        asset,
        ollamaUsed: true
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
