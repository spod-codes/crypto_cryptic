// RSS Feed Service — Crypto Markets
// Sources: Reddit crypto subreddits, Google News crypto, CoinDesk RSS
// Crypto-aware sentiment analysis and keyword extraction

import { NarrativeItem, SentimentType, AssetInfo } from '@/lib/types'

interface RSSItem {
  title: string
  link: string
  pubDate?: string
  description?: string
}

// Crypto-aware sentiment analysis (updated with negation detection)
function analyzeSentiment(text: string): SentimentType {
  const t = text.toLowerCase()

  const bullishKeywords = [
    'rally', 'surge', 'bullish', 'moon', 'hodl', 'accumulate', 'buy', 'breakout',
    'soar', 'skyrocket', 'upside', 'gains', 'higher', 'pump', 'ath', 'all time high',
    'institutional', 'adoption', 'approved', 'etf', 'inflow', 'squeeze', 'upgrade'
  ]
  const bearishKeywords = [
    'crash', 'dump', 'bearish', 'sell', 'decline', 'drop', 'fall', 'plunge',
    'collapse', 'rekt', 'liquidation', 'ban', 'regulation', 'fine', 'hack',
    'exploit', 'rug', 'scam', 'bubble', 'overvalued', 'outflow', 'fear'
  ]

  let bull = 0, bear = 0
  bullishKeywords.forEach(k => { if (t.includes(k)) bull++ })
  bearishKeywords.forEach(k => { if (t.includes(k)) bear++ })

  // Negation check (e.g. "not bullish")
  const negations = ['not', 'no', 'never', 'unlikely', 'stops', 'fails']
  const hasNegation = negations.some(n => t.includes(`${n} `))

  if (hasNegation) {
    // If negation exists, swap or neutralize
    if (bull > bear) return 'bearish'
    if (bear > bull) return 'bullish'
    return 'neutral'
  }

  if (bull > bear) return 'bullish'
  if (bear > bull) return 'bearish'
  return 'neutral'
}

// Extract crypto-relevant keywords
function extractKeywords(text: string, asset: AssetInfo): string[] {
  const t = text.toLowerCase()
  const globalCryptoKeywords = [
    'bitcoin', 'btc', 'ethereum', 'eth', 'crypto', 'blockchain', 'defi', 'nft',
    'web3', 'altcoin', 'whale', 'hodl', 'etf', 'sec', 'regulation', 'halving',
    'layer 2', 'staking', 'yield', 'liquidity', 'on-chain', 'wallet', 'exchange',
    'binance', 'coinbase', 'solana', 'sol', 'ada', 'xrp', 'doge', 'dominance'
  ]
  const assetKeywords = [asset.base.toLowerCase(), asset.name.toLowerCase()]
  const allKeywords = [...new Set([...globalCryptoKeywords, ...assetKeywords])]
  return allKeywords.filter(k => t.includes(k))
}

function parseRSSXML(xml: string): RSSItem[] {
  const items: RSSItem[] = []
  try {
    const itemRegex = /<item>([\s\S]*?)<\/item>/gi
    for (const match of xml.matchAll(itemRegex)) {
      const body = match[1]
      const titleMatch   = body.match(/<title>(?:<!\[CDATA\[)?(.*?)(?:\]\]>)?<\/title>/i)
      const linkMatch    = body.match(/<link>(?:<!\[CDATA\[)?(.*?)(?:\]\]>)?<\/link>/i)
      const pubMatch     = body.match(/<pubDate>(.*?)<\/pubDate>/i)
      const descMatch    = body.match(/<description>(?:<!\[CDATA\[)?([\s\S]*?)(?:\]\]>)?<\/description>/i)
      if (titleMatch && linkMatch) {
        items.push({
          title:       titleMatch[1].trim(),
          link:        linkMatch[1].trim(),
          pubDate:     pubMatch?.[1],
          description: descMatch?.[1]?.replace(/<[^>]*>/g, '').trim() || ''
        })
      }
    }
    // Atom feeds
    const entryRegex = /<entry>([\s\S]*?)<\/entry>/gi
    for (const match of xml.matchAll(entryRegex)) {
      const body = match[1]
      const titleMatch   = body.match(/<title[^>]*>(.*?)<\/title>/i)
      const linkMatch    = body.match(/<link[^>]*href="([^"]*)"[^>]*\/?>/i)
      const updatedMatch = body.match(/<updated>(.*?)<\/updated>/i)
      const contentMatch = body.match(/<content[^>]*>([\s\S]*?)<\/content>/i)
      if (titleMatch) {
        items.push({
          title:       titleMatch[1].trim(),
          link:        linkMatch?.[1] || '',
          pubDate:     updatedMatch?.[1],
          description: contentMatch?.[1]?.replace(/<[^>]*>/g, '').trim() || ''
        })
      }
    }
  } catch { /* silent */ }
  return items
}

async function fetchRSS(url: string): Promise<RSSItem[]> {
  try {
    const response = await fetch(url, {
      headers: {
        'User-Agent':     'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        'Accept':         'application/rss+xml, application/xml, text/xml, */*',
        'Accept-Language': 'en-US,en;q=0.9',
        'Cache-Control':   'no-cache',
        'Pragma':          'no-cache'
      },
      signal: AbortSignal.timeout(10000)
    })
    if (!response.ok) return []
    const xml = await response.text()
    return parseRSSXML(xml)
  } catch {
    return []
  }
}

function rssToNarratives(items: RSSItem[], source: string, asset: AssetInfo): NarrativeItem[] {
  return items.map((item, i) => {
    const fullText = `${item.title} ${item.description || ''}`
    
    // Date Jitter: if pubDate is missing, spread items over the last 12 hours 
    // to avoid the "Everything at once" spike in velocity charts
    let pubDate = item.pubDate ? new Date(item.pubDate) : new Date()
    if (!item.pubDate) {
      const offset = Math.floor(Math.random() * 12 * 60 * 60 * 1000)
      pubDate = new Date(Date.now() - offset)
    }

    // Stable ID for deduplication: use source + slugified link (or title) + date segment
    // This prevents the same item from appearing multiple times if fetched again
    // We add a short date segment to ensure distinctness if a title is recycled
    const dateStr = pubDate.toISOString().split('T')[0]
    const slug = (item.link || item.title).replace(/[^a-z0-9]/gi, '-').toLowerCase().slice(-60)
    const id = `${source.toLowerCase().replace(/[^a-z0-9]/g, '')}-${dateStr}-${slug}`

    return {
      id,
      title:       item.title,
      content:     item.description || '',
      source,
      sourceUrl:   item.link,
      publishedAt: pubDate,
      sentiment:   analyzeSentiment(fullText),
      keywords:    extractKeywords(fullText, asset)
    }
  })
}

// Reddit crypto subreddits (Direct JSON Sourcing with humanized fingerprinting)
async function fetchRedditCrypto(asset: AssetInfo): Promise<NarrativeItem[]> {
  const subreddits = ['CryptoCurrency', 'CryptoMarkets', asset.base]
  const results: NarrativeItem[] = []

  // Randomize User-Agent slightly to avoid hard-coded pattern detection
  const userAgents = [
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/121.0.0.0 Safari/537.36',
    'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36',
    'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
  ]

  for (const sub of subreddits) {
    const url = `https://www.reddit.com/r/${sub}/new.json?limit=25`
    
    // Add 500ms staggered delay to avoid burst rate-limiting
    await new Promise(resolve => setTimeout(resolve, 500))

    try {
      const response = await fetch(url, {
        headers: {
          'User-Agent': userAgents[Math.floor(Math.random() * userAgents.length)],
          'Accept': 'application/json',
          'Accept-Language': 'en-US,en;q=0.9',
          'Cache-Control': 'no-cache',
          'Referer': 'https://www.reddit.com/'
        },
        signal: AbortSignal.timeout(8000),
        cache: 'no-store'
      })

      if (!response.ok) {
        if (response.status === 429) {
          console.warn(`[RSS Service] Reddit (r/${sub}) rate-limited (429). Staggering future requests more heavily.`)
        }
        continue
      }
      
      const data = await response.json()
      const children = data?.data?.children || []
      
      if (children.length === 0) continue

      const narratives: NarrativeItem[] = children.map((child: any) => {
        const post = child.data
        const fullText = `${post.title} ${post.selftext || ''}`
        const slug = post.id || post.url.replace(/[^a-z0-9]/gi, '-').toLowerCase().slice(-50)
        
        return {
          id: `reddit-${slug}`,
          title: post.title,
          content: post.selftext || '',
          source: `r/${sub}`,
          sourceUrl: `https://reddit.com${post.permalink}`,
          publishedAt: new Date(post.created_utc * 1000),
          sentiment: analyzeSentiment(fullText),
          keywords: extractKeywords(fullText, asset)
        }
      })
      
      results.push(...narratives)
    } catch (err) {
      console.error(`[RSS Service] Failed to fetch Reddit JSON for r/${sub}:`, err)
    }
  }
  return results
}

// Google News — crypto query
async function fetchGoogleNewsCrypto(asset: AssetInfo): Promise<NarrativeItem[]> {
  const query = encodeURIComponent(`${asset.name} crypto market`)
  const url = `https://news.google.com/rss/search?q=${query}&hl=en-US&gl=US&ceid=US:en`
  const items = await fetchRSS(url)
  return rssToNarratives(items, 'Google News', asset)
}

// CoinDesk RSS — general crypto news
async function fetchCoinDeskNews(asset: AssetInfo): Promise<NarrativeItem[]> {
  const url = 'https://www.coindesk.com/arc/outboundfeeds/rss/'
  const items = await fetchRSS(url)
  return rssToNarratives(items, 'CoinDesk', asset)
}

// X.com / Twitter — via RSSHub bridge for social crypto mentions
async function fetchTwitterCrypto(asset: AssetInfo): Promise<NarrativeItem[]> {
  const symbol = asset.base.toLowerCase()
  const feeds = [
    { url: `https://rsshub.app/twitter/search/${encodeURIComponent(symbol + ' crypto')}`, source: 'X.com' },
    { url: `https://nitter.privacydev.net/${symbol}/rss`, source: 'X.com (Nitter)' },
  ]
  const results: NarrativeItem[] = []
  for (const feed of feeds) {
    try {
      const items = await fetchRSS(feed.url)
      results.push(...rssToNarratives(items, feed.source, asset))
    } catch {
      // X.com bridges are unreliable — silently skip
    }
  }
  return results
}

// Aggregate all RSS sources
export async function fetchAllRSSNarratives(asset: AssetInfo): Promise<{
  items: NarrativeItem[]
  sources: { name: string; count: number; available: boolean }[]
}> {
  const [reddit, google, coindesk, twitter] = await Promise.all([
    fetchRedditCrypto(asset),
    fetchGoogleNewsCrypto(asset),
    fetchCoinDeskNews(asset),
    fetchTwitterCrypto(asset)
  ])

  return {
    items: [...reddit, ...google, ...coindesk, ...twitter],
    sources: [
      { name: 'Reddit',      count: reddit.length,   available: reddit.length > 0   },
      { name: 'Google News', count: google.length,   available: google.length > 0   },
      { name: 'CoinDesk',    count: coindesk.length, available: coindesk.length > 0 },
      { name: 'X.com',       count: twitter.length,  available: twitter.length > 0  }
    ]
  }
}
