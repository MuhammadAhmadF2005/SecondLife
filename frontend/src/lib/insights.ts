/**
 * Derives plain-language findings from API data. Every insight records the
 * exact values it was computed from (its evidence), so the UI can show them.
 * Wording is descriptive; nothing here claims causation, safety or reuse.
 */
import type { LocalClustersResponse, LocalProfilesResponse, ModelInfoResponse, NasaCellHistory, AssociationRule } from './api/types'
import type { Source } from '@/components/ui/SourceTag'
import { fmt, PROFILE_FEATURE_META, SUBSET_LABEL } from './format'
import { mean, pearson, slope, std } from './stats'
import { LOCAL_REPORT } from './facts'

export type InsightKind = 'pattern' | 'cluster' | 'anomaly' | 'model' | 'degradation'

export type Evidence =
  | { type: 'table'; columns: string[]; rows: (string | number)[][] }
  | { type: 'series'; label: string; x: number[]; y: number[]; xLabel: string; yLabel: string; highlight?: number[] }

export interface Insight {
  id: string
  kind: InsightKind
  title: string
  body: string
  source: Source
  method: string
  evidence: Evidence
  link?: { to: string; label: string }
  caution?: string
}

export function nasaInsights(histories: NasaCellHistory[]): Insight[] {
  if (!histories.length) return []
  const out: Insight[] = []
  const eol = histories[0].end_of_life_capacity_ah ?? 1.4

  const fade = histories.map((h) => {
    const first = h.records[0].measured_capacity_ah
    const last = h.records[h.records.length - 1].measured_capacity_ah
    const xs = h.records.map((r) => r.cycle_index)
    const ys = h.records.map((r) => r.measured_capacity_ah)
    return { id: h.battery_id, first, last, pct: ((first - last) / first) * 100, rate: slope(xs, ys), n: h.records.length }
  })
  const fastest = [...fade].sort((a, b) => a.rate - b.rate)[0]
  out.push({
    id: 'nasa-fade-rate',
    kind: 'degradation',
    title: `${fastest.id} lost capacity fastest`,
    body: `Across its ${fastest.n} measured discharges, ${fastest.id} fell from ${fmt.ah(fastest.first)} to ${fmt.ah(fastest.last)}, an average of ${fmt.num(Math.abs(fastest.rate) * 1000, 2)} mAh per checkpoint.`,
    source: 'nasa',
    method: 'Least-squares slope of measured capacity against discharge checkpoint, per cell.',
    evidence: {
      type: 'table',
      columns: ['Cell', 'Checkpoints', 'First (Ah)', 'Last (Ah)', 'Fade', 'Slope (mAh/checkpoint)'],
      rows: fade.map((f) => [f.id, f.n, f.first.toFixed(3), f.last.toFixed(3), fmt.pct(f.pct), (f.rate * 1000).toFixed(2)]),
    },
    link: { to: `/app/degradation?cell=${fastest.id}`, label: 'Open in degradation analysis' },
  })

  const jumps = histories.flatMap((h) =>
    h.records.slice(1).map((r, i) => ({ id: h.battery_id, at: r.cycle_index, delta: r.measured_capacity_ah - h.records[i].measured_capacity_ah })),
  )
  const rises = jumps.filter((j) => j.delta > 0.01)
  const biggest = [...jumps].sort((a, b) => b.delta - a.delta)[0]
  const biggestCell = histories.find((h) => h.battery_id === biggest.id)!
  out.push({
    id: 'nasa-recovery',
    kind: 'pattern',
    title: 'Capacity sometimes recovers between discharges',
    body: `Measured capacity rose by more than 10 mAh on ${rises.length} occasions. The largest rise was ${fmt.num(biggest.delta * 1000, 0)} mAh on ${biggest.id} at checkpoint ${biggest.at}. Forecasts that assume a smooth decline will miss these jumps.`,
    source: 'nasa',
    method: 'Difference between consecutive measured capacities within each cell; threshold 0.01 Ah.',
    evidence: {
      type: 'series',
      label: `${biggest.id} measured capacity`,
      x: biggestCell.records.map((r) => r.cycle_index),
      y: biggestCell.records.map((r) => r.measured_capacity_ah),
      xLabel: 'Checkpoint',
      yLabel: 'Ah',
      highlight: rises.filter((r) => r.id === biggest.id).map((r) => r.at),
    },
    link: { to: `/app/degradation?cell=${biggest.id}`, label: 'Inspect the trajectory' },
    caution: 'Recovery after rest is a known lithium-ion behaviour, but this data does not record rest duration, so the cause is not established here.',
  })

  const crossings = histories.map((h) => ({ id: h.battery_id, at: h.records.find((r) => r.measured_capacity_ah <= eol)?.cycle_index ?? null }))
  const crossed = crossings.filter((c) => c.at !== null)
  out.push({
    id: 'nasa-eol',
    kind: 'degradation',
    title: `${crossed.length} of ${histories.length} cells crossed the lab end-of-life cutoff`,
    body: crossed.length
      ? `${crossed.map((c) => `${c.id} at checkpoint ${c.at}`).join(', ')}. The ${eol} Ah cutoff ended the NASA experiment and is not a safety or reuse threshold.`
      : `No cell measured at or below ${eol} Ah.`,
    source: 'nasa',
    method: `First checkpoint where measured capacity ≤ ${eol} Ah.`,
    evidence: { type: 'table', columns: ['Cell', 'First checkpoint ≤ EOL'], rows: crossings.map((c) => [c.id, c.at ?? 'Not reached']) },
  })

  const all = histories.flatMap((h) => h.records)
  const r = pearson(all.map((x) => x.discharge_duration_s), all.map((x) => x.measured_capacity_ah))
  out.push({
    id: 'nasa-duration',
    kind: 'pattern',
    title: 'Discharge time moves almost in step with capacity',
    body: `Across ${all.length} discharges, duration and measured capacity have a Pearson correlation of ${fmt.num(r, 3)}. At a fixed current, a shorter discharge means less charge delivered, which helps explain the regression model's low error on these cells.`,
    source: 'nasa',
    method: 'Pearson correlation over all NASA discharge checkpoints.',
    evidence: {
      type: 'table',
      columns: ['Cell', 'Correlation'],
      rows: histories.map((h) => [h.battery_id, pearson(h.records.map((x) => x.discharge_duration_s), h.records.map((x) => x.measured_capacity_ah)).toFixed(3)]),
    },
    caution: 'A strong association within one lab protocol. It does not hold automatically under different currents or temperatures.',
  })
  return out
}

export function modelInsights(info: ModelInfoResponse): Insight[] {
  const m = info.training_manifest
  if (!m.capacity_grouped_validation) return []
  const out: Insight[] = []
  const validation = m.capacity_grouped_validation
  const selected = m.capacity_model ?? 'linear_regression'
  const baseline = validation.mean_baseline
  out.push({
    id: 'model-capacity',
    kind: 'model',
    title: 'A linear model beat the random forest on held-out cells',
    body: `With each cell held out in turn, ${selected.replace('_', ' ')} reached a mean absolute error of ${fmt.ah(validation[selected]?.mae_ah, 4)}${baseline ? `, against ${fmt.ah(baseline.mae_ah, 4)} for predicting the training mean` : ''}.`,
    source: 'nasa',
    method: m.validation_strategy ?? 'Leave-one-battery-out cross-validation.',
    evidence: {
      type: 'table',
      columns: ['Model', 'MAE (Ah)', 'RMSE (Ah)', 'R²'],
      rows: Object.entries(validation).map(([name, v]) => [name.replace('_', ' '), v.mae_ah.toFixed(4), v.rmse_ah.toFixed(4), v.r2.toFixed(4)]),
    },
    link: { to: '/app/models', label: 'View model performance' },
    caution: 'Four cells from one protocol. This does not show that the model generalises to other batteries.',
  })
  const f = m.forecast_chronological_validation
  if (f) {
    out.push({
      id: 'model-forecast',
      kind: 'model',
      title: 'Repeating the last value forecast better than a trend line',
      body: `Over ${f.holdout_observations} chronological holdout forecasts ${f.horizon_checkpoints} checkpoints ahead, persistence had an MAE of ${fmt.ah(f.persistence_mae_ah, 4)} against ${fmt.ah(f.trend_mae_ah, 4)} for the linear trend, so the API uses persistence by default.`,
      source: 'nasa',
      method: 'Chronological split at 80% of each cell history.',
      evidence: {
        type: 'table',
        columns: ['Method', 'MAE (Ah)', 'RMSE (Ah)'],
        rows: [
          ['Persistence', f.persistence_mae_ah.toFixed(4), f.persistence_rmse_ah.toFixed(4)],
          ['Linear trend', f.trend_mae_ah.toFixed(4), f.trend_rmse_ah.toFixed(4)],
        ],
      },
      link: { to: '/app/degradation', label: 'Run a forecast' },
    })
  }
  const risk = m.risk_grouped_validation
  if (risk) {
    out.push({
      id: 'model-risk',
      kind: 'model',
      title: 'The risk classifier is too sparse to rely on',
      body: `Only ${risk.positive_labels} of ${risk.observations} examples had the positive label. Precision was ${fmt.num(risk.precision, 3)} and recall ${fmt.num(risk.recall, 3)}, so most elevated predictions were false alarms.`,
      source: 'nasa',
      method: 'Leave-one-cell-out validation of a class-weighted logistic regression.',
      evidence: {
        type: 'table',
        columns: ['Measure', 'Value'],
        rows: [
          ['Positive labels', `${risk.positive_labels} / ${risk.observations}`],
          ['Precision', risk.precision.toFixed(3)],
          ['Recall', risk.recall.toFixed(3)],
          ['F1', risk.f1.toFixed(3)],
          ['PR-AUC', risk.pr_auc.toFixed(3)],
        ],
      },
      caution: 'Experimental. Not suitable for operational or safety decisions.',
    })
  }
  return out
}

export function localInsights(profiles: LocalProfilesResponse | undefined, clusters: LocalClustersResponse | undefined, rules: AssociationRule[] | undefined): Insight[] {
  const out: Insight[] = []
  if (clusters?.clusters.length) {
    const sorted = [...clusters.clusters].sort((a, b) => b.episode_count - a.episode_count)
    const total = sorted.reduce((n, c) => n + c.episode_count, 0)
    const hottest = [...clusters.clusters].sort((a, b) => (b.battery_temperature_c_mean ?? 0) - (a.battery_temperature_c_mean ?? 0))[0]
    out.push({
      id: 'local-clusters',
      kind: 'cluster',
      title: `Cluster ${sorted[0].cluster} holds ${fmt.pct((sorted[0].episode_count / total) * 100, 0)} of operating episodes`,
      body: `K-Means grouped ${total} episodes into ${sorted.length} clusters. Cluster ${hottest.cluster} has the highest median battery temperature (${fmt.num(hottest.battery_temperature_c_mean, 1)} °C).${clusters.metrics.silhouette != null ? ` The silhouette score of ${fmt.num(clusters.metrics.silhouette, 3)} indicates overlapping groups.` : ''}`,
      source: 'local',
      method: clusters.method,
      evidence: {
        type: 'table',
        columns: ['Cluster', 'Episodes', 'Packs', 'Temp. (°C)', 'Load current (A)', 'Discharge rows'],
        rows: sorted.map((c) => [c.cluster, c.episode_count, c.battery_count, fmt.num(c.battery_temperature_c_mean, 1), fmt.num(c.load_current_a_mean, 2), fmt.int(c.discharge_row_count ?? 0)]),
      },
      link: { to: '/app/analytics', label: 'Explore clusters' },
      caution: 'Clusters describe operating patterns. They are not health or quality classes.',
    })
  }
  if (profiles?.profiles.length) {
    const fields = ['battery_temperature_c_mean', 'load_current_a_mean', 'charger_voltage_v_mean'] as const
    const anomalies: { id: string; subset: string; field: string; value: number; z: number }[] = []
    for (const field of fields) {
      const values = profiles.profiles.map((p) => p[field]).filter((v): v is number => v != null)
      const m = mean(values)
      const s = std(values)
      if (!s) continue
      for (const p of profiles.profiles) {
        const v = p[field]
        if (v == null) continue
        const z = (v - m) / s
        if (Math.abs(z) >= 2) anomalies.push({ id: p.battery_id, subset: p.subset, field, value: v, z })
      }
    }
    if (anomalies.length) {
      const top = [...anomalies].sort((a, b) => Math.abs(b.z) - Math.abs(a.z))[0]
      const meta = PROFILE_FEATURE_META[top.field]
      out.push({
        id: 'local-anomaly',
        kind: 'anomaly',
        title: `${top.id} stands out on ${meta.label.toLowerCase()}`,
        body: `Its median ${meta.label.toLowerCase()} of ${fmt.num(top.value, meta.digits)} ${meta.unit} is ${fmt.num(Math.abs(top.z), 1)} standard deviations ${top.z > 0 ? 'above' : 'below'} the 26-pack mean. ${anomalies.length > 1 ? `${anomalies.length - 1} other pack measurements also sit beyond two standard deviations.` : ''}`,
        source: 'local',
        method: 'z-score of each pack median against all packs, threshold |z| ≥ 2.',
        evidence: {
          type: 'table',
          columns: ['Pack', 'Subset', 'Field', 'Value', 'z'],
          rows: anomalies.map((a) => [a.id, SUBSET_LABEL[a.subset] ?? a.subset, PROFILE_FEATURE_META[a.field].label, fmt.num(a.value, PROFILE_FEATURE_META[a.field].digits), a.z.toFixed(2)]),
        },
        link: { to: `/app/explorer?pack=${top.id}`, label: 'Inspect this pack' },
        caution: 'Unusual relative to the other packs, not necessarily faulty. Packs ran different load profiles by design.',
      })
    }
  }
  if (rules?.length) {
    const top = rules[0]
    const pretty = (item: string) => {
      const [field, level] = item.split('=')
      return `${level} ${(PROFILE_FEATURE_META[field]?.label ?? field).toLowerCase()}`
    }
    out.push({
      id: 'local-rule',
      kind: 'pattern',
      title: `Episodes with ${pretty(top.antecedent)} tend to have ${pretty(top.consequent)}`,
      body: `This pair co-occurs in ${fmt.pct(top.support * 100, 1)} of episodes, with confidence ${fmt.num(top.confidence, 3)} and lift ${fmt.num(top.lift, 2)}, the strongest of ${rules.length} retained rules.`,
      source: 'local',
      method: 'Association rules over discretised episode features (support ≥ 0.1, confidence ≥ 0.5).',
      evidence: {
        type: 'table',
        columns: ['If', 'Then', 'Support', 'Confidence', 'Lift'],
        rows: rules.slice(0, 8).map((r) => [pretty(r.antecedent), pretty(r.consequent), r.support.toFixed(3), r.confidence.toFixed(3), r.lift.toFixed(2)]),
      },
      link: { to: '/app/analytics#rules', label: 'See all rules' },
      caution: 'Co-occurrence only. It does not show that one causes the other.',
    })
  }
  return out
}

/**
 * Local-pack findings taken from the results recorded in the project report.
 * Used when the processed local artifacts are not available to the API.
 */
export function reportLocalInsights(): Insight[] {
  const r = LOCAL_REPORT
  const rule = r.exampleRule
  return [
    {
      id: 'report-rule',
      kind: 'pattern',
      title: `${rule.antecedent} tends to come with ${rule.consequent.toLowerCase()}`,
      body: `In the local episodes, this pair appears together ${rule.lift.toFixed(2)}× as often as chance would predict (support ${rule.support}, confidence ${rule.confidence}).`,
      source: 'documented',
      method: `Association-rule mining over discretised ${r.ruleItems.join(', ')}; ${r.rulesRetained} rules retained.`,
      evidence: { type: 'table', columns: ['Measure', 'Value', 'Meaning'], rows: [
        ['Support', rule.support, 'Share of episodes with both'],
        ['Confidence', rule.confidence, 'Share of high-row episodes that also have low current'],
        ['Lift', rule.lift, 'Ratio to the base rate of low current'],
      ] },
      link: { to: '/app/analytics', label: 'See the rule explained' },
      caution: 'Co-occurrence only. It does not show that one causes the other.',
    },
    {
      id: 'report-clusters',
      kind: 'cluster',
      title: 'Operating patterns overlap rather than split cleanly',
      body: `K-Means with ${r.clusters} clusters reached a silhouette of ${r.silhouette}, which is weak structure. Clusters describe tendencies in how packs were operated, not distinct kinds of pack.`,
      source: 'documented',
      method: 'K-Means on standardised, median-imputed episode features; silhouette and Davies–Bouldin scores.',
      evidence: { type: 'table', columns: ['Metric', 'Value'], rows: [
        ['Clusters', r.clusters], ['Silhouette', r.silhouette], ['Davies–Bouldin', r.daviesBouldin], ['Episodes', r.episodes],
      ] },
      link: { to: '/app/analytics', label: 'Open analytics' },
    },
    {
      id: 'report-discharge-share',
      kind: 'pattern',
      title: 'Only about one row in seven carries load-board measurements',
      body: `${fmt.int(r.dischargeRows)} of ${fmt.int(r.totalRows)} raw rows (${fmt.pct((r.dischargeRows / r.totalRows) * 100, 2)}) are discharge rows with load voltage, current and component temperatures. The rest are charge or rest periods, where those fields are missing by design.`,
      source: 'documented',
      method: 'Row counts from the dataset audit.',
      evidence: { type: 'table', columns: ['Subset', 'Packs', 'Raw rows'], rows: r.subsets.map((s) => [SUBSET_LABEL[s.name], s.packs, fmt.int(s.rows)]) },
      link: { to: '/app/datasets', label: 'Open datasets' },
    },
  ]
}
