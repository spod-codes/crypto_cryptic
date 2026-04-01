// Crypto Fear & Greed Index Service
// Fetches daily sentiment global data from Alternative.me

export interface FearAndGreedData {
  value: string;
  value_classification: string;
  timestamp: string;
  time_until_update: string;
}

export async function fetchFearAndGreed(limit = 1): Promise<FearAndGreedData[]> {
  try {
    // We add cache: no-store or revalidate 3600 since it updates daily
    const res = await fetch(`https://api.alternative.me/fng/?limit=${limit}`, {
      next: { revalidate: 3600 }
    });
    
    if (!res.ok) throw new Error('Failed to fetch Fear & Greed Index');
    
    const data = await res.json();
    return data.data; // Array of items
  } catch (error) {
    console.error('[FearAndGreedService] Error fetching data:', error);
    return [];
  }
}
