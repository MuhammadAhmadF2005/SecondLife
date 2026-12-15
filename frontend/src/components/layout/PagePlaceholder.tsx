import { Hammer } from 'lucide-react'
import { Panel } from '@/components/ui/Panel'
import { Badge } from '@/components/ui/Badge'

/** Shown for sections that are routed but not yet built. Never presents fake data. */
export function PagePlaceholder({ title, planned }: { title: string; planned: string[] }) {
  return (
    <Panel
      title={title}
      description="This section is in development and does not show data yet."
      meta={<Badge tone="amber">In development</Badge>}
    >
      <div className="flex items-start gap-4">
        <div className="grid size-10 shrink-0 place-items-center rounded-lg border border-white/10 bg-ink-900 text-fg-muted">
          <Hammer className="size-4.5" aria-hidden />
        </div>
        <div>
          <p className="text-sm text-fg">Planned for this view</p>
          <ul className="mt-2 list-disc space-y-1 pl-4 text-[13px] text-fg-muted">
            {planned.map((item) => <li key={item}>{item}</li>)}
          </ul>
        </div>
      </div>
    </Panel>
  )
}
