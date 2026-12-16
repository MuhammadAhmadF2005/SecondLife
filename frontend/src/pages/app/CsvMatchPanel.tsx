import { useEffect, useRef, useState } from 'react'
import { Button, buttonClass } from '@/components/ui/Button'
import { Panel } from '@/components/ui/Panel'
import { API_BASE_URL, request } from '@/lib/api/client'

interface Match {
  pack_id: string
  rank: number
  historical_battery_id: string
  similarity: number
}

interface MatchResult {
  matches: Match[]
  csv: string
}

export default function CsvMatchPanel() {
  const [file, setFile] = useState<File | null>(null)
  const [result, setResult] = useState<MatchResult | null>(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const pending = useRef<AbortController | null>(null)
  useEffect(() => () => pending.current?.abort(), [])

  async function matchFile() {
    if (!file || pending.current) return
    setError('')
    setResult(null)
    if (file.size > 256 * 1024) {
      setError('Choose a CSV file of 256 KiB or less.')
      return
    }
    const controller = new AbortController()
    pending.current = controller
    setBusy(true)
    try {
      const text = await file.text()
      const response = await request<MatchResult>('/battery/recommend/csv', {
        method: 'POST', json: text, signal: controller.signal,
      })
      if (!controller.signal.aborted) setResult(response)
    } catch (cause) {
      if (!controller.signal.aborted) setError(cause instanceof Error ? cause.message : 'Could not match this file.')
    } finally {
      pending.current = null
      if (!controller.signal.aborted) setBusy(false)
    }
  }

  function exportMatches() {
    if (!result) return
    const url = URL.createObjectURL(new Blob([result.csv], { type: 'text/csv;charset=utf-8' }))
    const link = document.createElement('a')
    link.href = url
    link.download = 'historical-pack-matches.csv'
    link.click()
    window.setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  return (
    <Panel title="Match your pack measurements" description="Upload one profile per pack to find its three closest historical operating profiles by cosine similarity.">
      <p className="mb-3 text-sm text-fg-muted">Use a unique pack_id and at least one measurement column from the sample. Include a number in every measurement field. Up to 100 packs per CSV, 256 KiB maximum.</p>
      <div className="flex flex-wrap items-center gap-3">
        <a className={buttonClass('ghost', 'sm')} href={API_BASE_URL + '/battery/recommend/sample.csv'}>Download sample CSV</a>
        <input type="file" aria-label="Pack measurement CSV" accept=".csv,text/csv" disabled={busy}
          className="max-w-full text-sm text-fg-muted"
          onChange={event => { setFile(event.target.files?.[0] ?? null); setResult(null); setError('') }} />
        <Button variant="primary" size="sm" disabled={!file || busy} onClick={matchFile}>
          {busy ? 'Matching packs…' : 'Find historical matches'}
        </Button>
      </div>
      {error && <p role="alert" className="mt-3 text-sm text-amber">{error}</p>}
      {result && <div className="mt-4">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-medium" role="status">Historical similarity · {result.matches.length} matches</h3>
          <Button size="sm" onClick={exportMatches}>Export matches as CSV</Button>
        </div>
        <div className="max-h-96 overflow-auto"><table className="w-full text-left text-sm">
          <thead><tr>{['Uploaded pack', 'Rank', 'Historical pack', 'Cosine similarity'].map(label =>
            <th key={label} className="border-b border-white/10 p-2">{label}</th>)}</tr></thead>
          <tbody>{result.matches.map(row => <tr key={JSON.stringify([row.pack_id, row.rank])}>
            <td className="p-2">{row.pack_id}</td><td className="p-2">{row.rank}</td>
            <td className="p-2">{row.historical_battery_id}</td><td className="p-2 font-mono">{row.similarity.toFixed(4)}</td>
          </tr>)}</tbody>
        </table></div>
      </div>}
    </Panel>
  )
}
