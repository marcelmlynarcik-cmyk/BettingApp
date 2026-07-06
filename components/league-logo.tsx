'use client'

import { useState } from 'react'
import Image from 'next/image'
import { cn } from '@/lib/utils'

interface LeagueLogoProps {
  name: string
  logoUrl?: string | null
  className?: string
  imageClassName?: string
}

function getInitials(name: string) {
  const words = name
    .trim()
    .split(/\s+/)
    .filter(Boolean)

  if (words.length === 0) return '?'
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase()

  return `${words[0][0]}${words[1][0]}`.toUpperCase()
}

export function LeagueLogo({ name, logoUrl, className, imageClassName }: LeagueLogoProps) {
  const [hasImageError, setHasImageError] = useState(false)
  const canShowImage = Boolean(logoUrl) && !hasImageError

  return (
    <div
      className={cn(
        'flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-border/70 bg-white text-[11px] font-black text-muted-foreground shadow-sm',
        className,
      )}
      aria-label={`Logo ligy ${name}`}
    >
      {canShowImage ? (
        <Image
          src={logoUrl || ''}
          alt=""
          width={36}
          height={36}
          unoptimized
          className={cn('h-full w-full object-contain p-1.5', imageClassName)}
          onError={() => setHasImageError(true)}
        />
      ) : (
        <span>{getInitials(name)}</span>
      )}
    </div>
  )
}
