// Local JSON Database for 7-Day Historical Data
// This provides a lightweight file-based store for local prototypes.
import fs from 'fs/promises';
import path from 'path';
import { NarrativeItem } from '@/lib/types';

const DATA_DIR = path.join(process.cwd(), 'data');

// Simple in-memory cache to avoid disk I/O on every request
const DB_CACHE = new Map<string, NarrativeItem[]>();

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
  
  let existingItems: NarrativeItem[] = DB_CACHE.get(assetBase) || [];
  
  if (existingItems.length === 0) {
    try {
      const raw = await fs.readFile(dbPath, 'utf-8');
      existingItems = JSON.parse(raw);
      DB_CACHE.set(assetBase, existingItems);
    } catch {
      // File doesn't exist yet, we'll start fresh
    }
  }

  // Deduplicate by sourceUrl (best) or a unique content key
  const mergedMap = new Map<string, NarrativeItem>();
  const idSet = new Set<string>(); // Second lock for ID uniqueness
  
  const getDedupeKey = (item: NarrativeItem) => {
    if (item.sourceUrl) return item.sourceUrl;
    return `${item.source}-${item.title}-${item.publishedAt}`;
  };

  // Only proceed if there are actual new items to merge
  if (newItems.length === 0) return existingItems;

  for (const item of [...existingItems, ...newItems]) {
    if (item && item.id) {
      const key = getDedupeKey(item);
      // Double lock: Key must be unique AND ID must be unique
      if (!mergedMap.has(key) && !idSet.has(item.id)) {
        mergedMap.set(key, item);
        idSet.add(item.id);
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

  // Update memory cache immediately
  DB_CACHE.set(assetBase, filteredItems);

  // Write to disk asynchronously (fire and forget in background)
  fs.writeFile(dbPath, JSON.stringify(filteredItems, null, 2), 'utf-8').catch(err => {
    console.error('[DB Service] Async write error:', err);
  });

  return filteredItems;
}

export async function get7DayNarratives(assetBase: string): Promise<NarrativeItem[]> {
  const cached = DB_CACHE.get(assetBase);
  if (cached) return cached;

  const dbPath = getDBPath(assetBase);
  try {
    const raw = await fs.readFile(dbPath, 'utf-8');
    const items: NarrativeItem[] = JSON.parse(raw);
    const sevenDaysAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;
    const filtered = items.filter(item => new Date(item.publishedAt).getTime() >= sevenDaysAgo);
    DB_CACHE.set(assetBase, filtered);
    return filtered;
  } catch {
    return [];
  }
}

