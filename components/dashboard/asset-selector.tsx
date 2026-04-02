'use client'

import { useState } from 'react'
import { AssetInfo } from '@/lib/types'
import { Filter, TrendingUp } from 'lucide-react'

interface AssetSelectorProps {
  assets: AssetInfo[]
  selected: AssetInfo
  onSelect: (asset: AssetInfo) => void
}

export function AssetSelector({ assets, selected, onSelect }: AssetSelectorProps) {
  const [activeCategory, setActiveCategory] = useState<string>('All')

  // Generate unique categories dynamically from the assets list
  const categories = ['All', ...Array.from(new Set(assets.map(a => a.category).filter(Boolean) as string[]))]

  const filteredAssets = activeCategory === 'All' 
    ? assets 
    : assets.filter(a => a.category === activeCategory)

  return (
    <div className="flex flex-col gap-3">
      {/* ── SECTOR FILTER TABS ── */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar scrollbar-hide">
        <div className="flex items-center gap-1.5 px-2 text-[10px] font-mono text-muted-foreground uppercase border-r border-border mr-1">
          <Filter className="h-3 w-3" />
          SECTOR
        </div>
        {categories.map(cat => (
          <button
            key={cat}
            onClick={() => setActiveCategory(cat)}
            className={`
              whitespace-nowrap px-3 py-1 rounded-md text-[10px] font-mono font-bold tracking-wider uppercase
              transition-all duration-200 border
              ${activeCategory === cat
                ? 'bg-primary text-primary-foreground border-primary shadow-sm'
                : 'bg-secondary/40 text-muted-foreground border-border/60 hover:border-primary/40 hover:text-foreground'
              }
            `}
          >
            {cat.replace('/', ' ')}
          </button>
        ))}
      </div>

      {/* ── ASSET PILLS GRID ── */}
      <div className="rounded-xl border border-border bg-card/60 backdrop-blur-md p-4 shadow-sm relative overflow-hidden group">
        {/* Subtle background glow based on active category? Maybe overkill. Just clean design. */}
        <div className="flex items-center gap-2.5 flex-wrap">
          <div className="flex items-center gap-1.5 mr-2">
            <TrendingUp className="h-3 w-3 text-muted-foreground/60" />
            <span className="text-[10px] font-mono font-bold text-muted-foreground/40 tracking-[0.2em] uppercase">
              {activeCategory} LIQUIDITY
            </span>
          </div>
          
          {filteredAssets.map(asset => {
            const isActive = asset.symbol === selected.symbol
            return (
              <button
                key={asset.symbol}
                onClick={() => onSelect(asset)}
                className={`
                  relative flex items-center gap-2 px-3 py-1.5 rounded-lg
                  text-xs font-mono font-bold tracking-tight
                  transition-all duration-300 border
                  ${isActive
                    ? 'text-white border-transparent shadow-[0_0_15px_rgba(0,0,0,0.2)] scale-105 z-10'
                    : 'text-muted-foreground/80 border-border/40 hover:border-foreground/20 hover:text-foreground bg-secondary/20'
                  }
                `}
                style={isActive ? { backgroundColor: asset.color, borderColor: asset.color } : {}}
              >
                {/* Visual pulse for active asset */}
                {isActive && (
                  <span className="h-1.5 w-1.5 rounded-full bg-white animate-pulse shadow-[0_0_8px_#fff]" />
                )}
                {asset.base}
                <span className={`text-[9px] font-medium tracking-normal opacity-60`}>
                  {asset.name}
                </span>

                {/* Selection underline indicator */}
                {isActive && (
                  <div className="absolute -bottom-1 left-1/2 -translate-x-1/2 w-1/2 h-0.5 bg-white/40 rounded-full" />
                )}
              </button>
            )
          })}
        </div>
      </div>
    </div>
  )
}

