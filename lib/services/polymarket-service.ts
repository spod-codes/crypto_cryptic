import { AssetInfo, PolymarketData } from '@/lib/types';

export async function fetchPolymarketOdds(asset: AssetInfo): Promise<PolymarketData[]> {
  try {
    const res = await fetch(`https://gamma-api.polymarket.com/events?active=true&closed=false&limit=100`, {
      next: { revalidate: 300 } // Cache for 5 mins
    });

    if (!res.ok) return [];

    const data = await res.json();
    if (!Array.isArray(data)) return [];

    // Filter events related to the asset
    const query = asset.base.toLowerCase() === 'btc' ? 'bitcoin' : 
                  asset.base.toLowerCase() === 'eth' ? 'ethereum' : 
                  asset.base.toLowerCase();

    const relatedEvents = data.filter((event: any) => 
      event.title.toLowerCase().includes(query) || 
      (event.description && event.description.toLowerCase().includes(query))
    );

    // Map to normalized format, picking the top 3 markets by volume
    const markets = relatedEvents
      .flatMap(e => e.markets)
      .filter(m => m && m.active && !m.closed)
      .sort((a, b) => (parseFloat(b.volume) || 0) - (parseFloat(a.volume) || 0))
      .slice(0, 3)
      .map(market => {
        // Find the "Yes" outcome probability
        let outcomeProb = 0;
        if (market.outcomePrices && market.outcomes) {
          const yesIndex = market.outcomes.findIndex((o: string) => o.toLowerCase() === 'yes');
          if (yesIndex !== -1 && market.outcomePrices[yesIndex]) {
            outcomeProb = parseFloat(market.outcomePrices[yesIndex]) * 100;
          } else {
             outcomeProb = parseFloat(market.outcomePrices[0] || '0') * 100;
          }
        }

        return {
          title: market.question,
          probability: Math.round(outcomeProb),
          volume: parseFloat(market.volume) || 0,
          url: `https://polymarket.com/event/${market.slug}`
        };
      });

    return markets;
  } catch (error) {
    console.error(`[Polymarket] Failed to fetch data:`, error);
    return [];
  }
}
