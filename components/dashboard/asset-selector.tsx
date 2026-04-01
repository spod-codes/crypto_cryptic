'use client'

import { AssetInfo } from '@/lib/types'
import { TrendingUp } from 'lucide-react'

interface AssetSelectorProps {
  assets: AssetInfo[]
  selected: AssetInfo
  onSelect: (asset: AssetInfo) => void
}

export function AssetSelector({ assets, selected, onSelect }: AssetSelectorProps) {
  return (
    <div className="rounded-lg border border-border bg-card px-4 py-3">
      <div className="flex items-center gap-3 flex-wrap">
        <div className="flex items-center gap-1.5 mr-2">
          <TrendingUp className="h-3 w-3 text-muted-foreground" />
          <span className="text-[10px] font-mono font-semibold text-muted-foreground tracking-wider">
            ASSET
          </span>
        </div>
        {assets.map(asset => {
          const isActive = asset.symbol === selected.symbol
          return (
            <button
              key={asset.symbol}
              onClick={() => onSelect(asset)}
              className={`
                relative flex items-center gap-1.5 px-3 py-1.5 rounded-md
                text-xs font-mono font-semibold tracking-wide
                transition-all duration-200 border
                ${isActive
                  ? 'text-background border-transparent'
                  : 'text-muted-foreground border-border hover:border-foreground/30 hover:text-foreground bg-transparent'
                }
              `}
              style={isActive ? { backgroundColor: asset.color, borderColor: asset.color } : {}}
            >
              {/* Active indicator dot */}
              {isActive && (
                <span className="h-1.5 w-1.5 rounded-full bg-background/80 animate-pulse" />
              )}
              {asset.base}
              <span className={`text-[9px] font-normal ${isActive ? 'text-background/70' : 'text-muted-foreground/60'}`}>
                {asset.name}
              </span>
            </button>
          )
        })}
      </div>
    </div>
  )
}
