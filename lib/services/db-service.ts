// Local JSON Database for 7-Day Historical Data
// This provides a lightweight file-based store for local prototypes.
import fs from 'fs/promises';
import path from 'path';

export interface HistoryEntry {
  timestamp: string;
  asset: string;
  signalType: string;
  signalProbability: number;
}

// Store in a relative data folder at the root project directory
const DB_PATH = path.join(process.cwd(), 'data', 'history.json');

async function initDB() {
  try {
    await fs.mkdir(path.dirname(DB_PATH), { recursive: true });
    await fs.access(DB_PATH);
  } catch {
    await fs.writeFile(DB_PATH, JSON.stringify([]), 'utf-8');
  }
}

export async function saveHistoricalSignal(entry: HistoryEntry) {
  try {
    await initDB();
    const raw = await fs.readFile(DB_PATH, 'utf-8');
    const db: HistoryEntry[] = JSON.parse(raw);
    
    // Remove exact duplicates if called multiple times in a day for the same asset
    // Keeping it simple: just append
    db.push(entry);
    
    // Write back
    await fs.writeFile(DB_PATH, JSON.stringify(db, null, 2), 'utf-8');
  } catch (error) {
    console.error('[DB Service] Error saving sequence:', error);
  }
}

export async function get7DayHistory(asset: string): Promise<HistoryEntry[]> {
  try {
    await initDB();
    const raw = await fs.readFile(DB_PATH, 'utf-8');
    const db: HistoryEntry[] = JSON.parse(raw);
    
    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
    
    // Filter by asset and date
    return db.filter(d => 
      d.asset === asset && new Date(d.timestamp) >= sevenDaysAgo
    );
  } catch (error) {
    console.error('[DB Service] Error reading sequence:', error);
    return [];
  }
}
