'use client'

import dynamic from 'next/dynamic'

const AppShell = dynamic(() => import('@/components/epilab/AppShell').then((m) => m.AppShell), {
  ssr: false,
  loading: () => (
    <div className="flex h-screen w-screen items-center justify-center bg-background text-muted-foreground">
      <div className="flex flex-col items-center gap-3">
        <div className="h-8 w-8 animate-pulse rounded-sm bg-primary/20" />
        <div className="font-mono text-xs uppercase tracking-wider">Loading EpiLab…</div>
      </div>
    </div>
  ),
})

export default function Home() {
  return <AppShell />
}
