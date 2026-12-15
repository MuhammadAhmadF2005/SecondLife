/**
 * Documented project figures, from reports/dataset_audit.md,
 * docs/PHASE_STATUS.md and reports/secondlifeiq_project_report.tex.
 * Used where a static page cannot rely on the API being reachable.
 * The two datasets are listed separately and are never summed.
 */
export const DOCUMENTED = {
  local: { packs: 26, rawRows: 53_529_296, episodes: 854 },
  nasa: { cells: 4, capacityObservations: 636, ratedAh: 2.0, eolAh: 1.4 },
  capacity: {
    linear: { mae: 0.0086, rmse: 0.0103, r2: 0.9973 },
    forest: { mae: 0.0381, rmse: 0.0493, r2: 0.9384 },
    baseline: { mae: 0.1736, rmse: 0.2017, r2: -0.0315 },
  },
  forecast: { persistenceMae: 0.0232, trendMae: 0.0275, holdout: 109, horizon: 5 },
  risk: { precision: 0.121, recall: 0.636, f1: 0.203, prAuc: 0.253, positives: 11, examples: 596 },
  unsupervised: { clusters: 3, silhouette: 0.2851, daviesBouldin: 1.2821, pcaCumulative: 0.678, rules: 12 },
} as const

/**
 * Local-pack results recorded in reports/secondlifeiq_project_report.tex
 * (tables "Inventory of the local pack dataset" and "Unsupervised and
 * descriptive-analysis evidence"). Shown, labelled as report figures, when
 * the processed local artifacts are not available to the API.
 */
export const LOCAL_REPORT = {
  subsets: [
    { name: 'regular', packs: 15, rows: 28_358_264 },
    { name: 'recommissioned', packs: 8, rows: 18_051_060 },
    { name: 'second_life', packs: 3, rows: 7_119_972 },
  ],
  totalRows: 53_529_296,
  dischargeRows: 7_362_015,
  episodes: 854,
  pca: [0.3929, 0.285],
  clusters: 3,
  silhouette: 0.2851,
  daviesBouldin: 1.2821,
  rulesRetained: 12,
  ruleItems: ['discharge-row count', 'mean load current', 'mean battery temperature'],
  exampleRule: { antecedent: 'High discharge-row count', consequent: 'Low mean load current', support: 0.111, confidence: 0.736, lift: 2.089 },
  profiles: 26,
} as const
