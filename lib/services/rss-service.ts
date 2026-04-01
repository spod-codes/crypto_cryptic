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

// Crypto-aware sentiment analysis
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
        'User-Agent': 'Mozilla/5.0 (compatible; CryptoNarrativeBot/1.0)',
        'Accept':     'application/rss+xml, application/xml, text/xml'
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
    return {
      id:          `${source}-${Date.now()}-${i}`,
      title:       item.title,
      content:     item.description || '',
      source,
      sourceUrl:   item.link,
      publishedAt: item.pubDate ? new Date(item.pubDate) : new Date(),
      sentiment:   analyzeSentiment(fullText),
      keywords:    extractKeywords(fullText, asset)
    }
  })
}

// Reddit crypto subreddits (asset-aware)
async function fetchRedditCrypto(asset: AssetInfo): Promise<NarrativeItem[]> {
  const feeds = [
    { url: 'https://www.reddit.com/r/CryptoCurrency/.rss',  source: 'r/CryptoCurrency'  },
    { url: 'https://www.reddit.com/r/CryptoMarkets/.rss',   source: 'r/CryptoMarkets'   },
    { url: `https://www.reddit.com/r/${asset.base}/.rss`,   source: `r/${asset.base}`   },
  ]
  const results: NarrativeItem[] = []
  for (const feed of feeds) {
    const items = await fetchRSS(feed.url)
    results.push(...rssToNarratives(items, feed.source, asset))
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

// Aggregate all RSS sources
export async function fetchAllRSSNarratives(asset: AssetInfo): Promise<{
  items: NarrativeItem[]
  sources: { name: string; count: number; available: boolean }[]
}> {
  const [reddit, google, coindesk] = await Promise.all([
    fetchRedditCrypto(asset),
    fetchGoogleNewsCrypto(asset),
    fetchCoinDeskNews(asset)
  ])

  return {
    items: [...reddit, ...google, ...coindesk],
    sources: [
      { name: 'Reddit',      count: reddit.length,   available: reddit.length > 0   },
      { name: 'Google News', count: google.length,   available: google.length > 0   },
      { name: 'CoinDesk',   count: coindesk.length, available: coindesk.length > 0 }
    ]
  }
}
