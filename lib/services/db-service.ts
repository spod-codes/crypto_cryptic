// Local JSON Database for 7-Day Historical Data
// This provides a lightweight file-based store for local prototypes.
import fs from 'fs/promises';
import path from 'path';
import { NarrativeItem } from '@/lib/types';

const DATA_DIR = path.join(process.cwd(), 'data');

async function initDB() {
  try {
    await fs.mkdir(DATA_DIR, { recursive: true });
  } catch {
    // Already exists
  }
}

function getDBPath(assetBase: string) {
  return path.join(DATA_DIR, `narratives_${assetBase.toLowerCase()}.json`);
}

export async function mergeAndSaveNarratives(newItems: NarrativeItem[], assetBase: string): Promise<NarrativeItem[]> {
  const dbPath = getDBPath(assetBase);
  await initDB();
  
  let existingItems: NarrativeItem[] = [];
  try {
    const raw = await fs.readFile(dbPath, 'utf-8');
    existingItems = JSON.parse(raw);
  } catch {
    // File doesn't exist yet, we'll start fresh
  }

  // Deduplicate by sourceUrl (best) or a unique content key
  const mergedMap = new Map<string, NarrativeItem>();
  
  const getDedupeKey = (item: NarrativeItem) => {
    if (item.sourceUrl) return item.sourceUrl;
    return `${item.source}-${item.title}-${item.publishedAt}`;
  };

  for (const item of [...existingItems, ...newItems]) {
    if (item) {
      const key = getDedupeKey(item);
      // If we already have this item, prefer the one with a stable ID (no slashes/timestamps) 
      // or just keep the first one found.
      if (!mergedMap.has(key)) {
        mergedMap.set(key, item);
      }
    }
  }

  // Filter items older than 7 days
  const sevenDaysAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;
  let filteredItems = Array.from(mergedMap.values()).filter(item => {
    return new Date(item.publishedAt).getTime() >= sevenDaysAgo;
  });

  // Sort by date descending and cap at 500 items for local performance
  filteredItems.sort((a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime());
  if (filteredItems.length > 500) {
    filteredItems = filteredItems.slice(0, 500);
  }

  try {
    await fs.writeFile(dbPath, JSON.stringify(filteredItems, null, 2), 'utf-8');
  } catch (error) {
    console.error('[DB Service] Error saving narratives:', error);
  }

  return filteredItems;
}

export async function get7DayNarratives(assetBase: string): Promise<NarrativeItem[]> {
  const dbPath = getDBPath(assetBase);
  try {
    const raw = await fs.readFile(dbPath, 'utf-8');
    const items: NarrativeItem[] = JSON.parse(raw);
    const sevenDaysAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;
    return items.filter(item => new Date(item.publishedAt).getTime() >= sevenDaysAgo);
  } catch {
    return [];
  }
}

