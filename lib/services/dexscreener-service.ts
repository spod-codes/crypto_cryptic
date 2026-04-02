import { AssetInfo, DexScreenerData } from '@/lib/types';

export async function fetchDexScreenerData(asset: AssetInfo): Promise<DexScreenerData | null> {
  // Only query dexscreener for memecoins or if specifically requested
  if (asset.category !== 'Memecoins') return null;

  try {
    // DexScreener returns pairs matching the query.
    // Example: https://api.dexscreener.com/latest/dex/search?q=PEPE
    const res = await fetch(`https://api.dexscreener.com/latest/dex/search?q=${asset.base}`, {
      // Don't strongly cache live liquidity data
      next: { revalidate: 60 }
    });

    if (!res.ok) return null;

    const data = await res.json();
    if (!data.pairs || data.pairs.length === 0) return null;

    // Filter to find the best matching pair (Ethereum/Solana generally have highest liquidity)
    // We'll just grab the highest liquidity pair that quotes against USD/Stablecoins
    const sortedPairs = data.pairs.sort((a: any, b: any) => (b.liquidity?.usd || 0) - (a.liquidity?.usd || 0));
    const topPair = sortedPairs[0];

    return {
      priceUsd: topPair.priceUsd,
      volume24h: topPair.volume?.h24 || 0,
      liquidityUsd: topPair.liquidity?.usd || 0,
      fdv: topPair.fdv || 0,
      pairUrl: topPair.url,
    };
  } catch (error) {
    console.error(`[DexScreener] Failed to fetch data for ${asset.base}:`, error);
    return null;
  }
}
