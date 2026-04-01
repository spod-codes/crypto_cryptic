'use client'

import useSWR from 'swr'
import { DashboardData, ConflictingNarratives, SUPPORTED_ASSETS, AssetInfo } from '@/lib/types'
import { useState, useCallback } from 'react'

interface NarrativesResponse {
  success: boolean
  data: DashboardData
  conflicts: ConflictingNarratives[]
  meta: {
    totalNarratives: number
    totalClusters: number
    sourcesAvailable: number
    sourcesTotal: number
    cryptoPriceAvailable: boolean
    asset: AssetInfo
  }
  error?: string
}

const fetcher = async (url: string): Promise<NarrativesResponse> => {
  const res = await fetch(url)
  if (!res.ok) throw new Error('Failed to fetch narratives')
  return res.json()
}

export function useNarratives() {
  const [selectedAsset, setSelectedAsset] = useState<AssetInfo>(SUPPORTED_ASSETS[0])

  const apiUrl = `/api/narratives?symbol=${selectedAsset.symbol}`

  const { data, error, isLoading, mutate } = useSWR<NarrativesResponse>(
    apiUrl,
    fetcher,
    {
      refreshInterval:   5 * 60 * 1000,
      revalidateOnFocus: false,
      dedupingInterval:  60 * 1000
    }
  )

  const selectAsset = useCallback((asset: AssetInfo) => {
    setSelectedAsset(asset)
  }, [])

  return {
    data:          data?.data,
    conflicts:     data?.conflicts ?? [],
    meta:          data?.meta,
    isLoading,
    isError:       error || !data?.success,
    errorMessage:  error?.message || data?.error,
    refresh:       mutate,
    selectedAsset,
    selectAsset,
    availableAssets: SUPPORTED_ASSETS
  }
}
