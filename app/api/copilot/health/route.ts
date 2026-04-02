// Health check endpoint — used by the copilot UI to detect Ollama status
import { NextResponse } from 'next/server'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'
export const revalidate = 0
export const fetchCache = 'force-no-store'

export async function GET() {
  try {
    const res = await fetch(`http://localhost:11434/api/tags?t=${Date.now()}`, {
      signal:  AbortSignal.timeout(30000), // Higher timeout for local disk spin-up
      cache:   'no-store',
      headers: { 'Cache-Control': 'no-cache' }
    })
    const data = await res.json()
    const models: string[] = (data.models ?? []).map((m: { name: string }) => m.name)
    return NextResponse.json({
      ollama: res.ok,
      models,
      qwenAvailable: models.some(m => m.startsWith('qwen'))
    })
  } catch {
    return NextResponse.json({ ollama: false, models: [], qwenAvailable: false })
  }
}
