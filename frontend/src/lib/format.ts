const nf = (digits: number) => new Intl.NumberFormat('en-US', { minimumFractionDigits: digits, maximumFractionDigits: digits })

export const fmt = {
  int: (v: number) => new Intl.NumberFormat('en-US').format(Math.round(v)),
  num: (v: number | null | undefined, digits = 2) => (v == null || Number.isNaN(v) ? '—' : nf(digits).format(v)),
  ah: (v: number | null | undefined, digits = 3) => (v == null ? '—' : `${nf(digits).format(v)} Ah`),
  pct: (v: number | null | undefined, digits = 1) => (v == null ? '—' : `${nf(digits).format(v)}%`),
  compact: (v: number) => new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 1 }).format(v),
  duration: (seconds: number | null | undefined) => {
    if (seconds == null) return '—'
    const h = Math.floor(seconds / 3600)
    const m = Math.round((seconds % 3600) / 60)
    return h ? `${h} h ${m} min` : `${m} min`
  },
}

export const SUBSET_LABEL: Record<string, string> = {
  regular: 'Regular',
  recommissioned: 'Recommissioned',
  second_life: 'Second life',
}

export const PROFILE_FEATURE_META: Record<string, { label: string; unit: string; digits: number }> = {
  episode_duration_s: { label: 'Episode duration', unit: 's', digits: 0 },
  observed_row_count: { label: 'Observed rows', unit: '', digits: 0 },
  charge_row_count: { label: 'Charge rows', unit: '', digits: 0 },
  rest_row_count: { label: 'Rest rows', unit: '', digits: 0 },
  discharge_row_count: { label: 'Discharge rows', unit: '', digits: 0 },
  charger_voltage_v_mean: { label: 'Charger voltage', unit: 'V', digits: 2 },
  battery_temperature_c_mean: { label: 'Battery temperature', unit: '°C', digits: 1 },
  battery_temperature_c_std: { label: 'Temperature spread (σ)', unit: '°C', digits: 2 },
  load_voltage_v_mean: { label: 'Load voltage', unit: 'V', digits: 2 },
  load_current_a_mean: { label: 'Load current', unit: 'A', digits: 2 },
  mosfet_temperature_c_mean: { label: 'MOSFET temperature', unit: '°C', digits: 1 },
  resistor_temperature_c_mean: { label: 'Resistor temperature', unit: '°C', digits: 1 },
}

export const CAPACITY_FEATURE_META: Record<string, { label: string; unit: string; digits: number }> = {
  cycle_index: { label: 'Discharge checkpoint', unit: '', digits: 0 },
  ambient_temperature_c: { label: 'Ambient temperature', unit: '°C', digits: 1 },
  discharge_duration_s: { label: 'Discharge duration', unit: 's', digits: 0 },
  discharge_voltage_mean_v: { label: 'Mean voltage', unit: 'V', digits: 3 },
  discharge_voltage_min_v: { label: 'Min voltage', unit: 'V', digits: 3 },
  discharge_voltage_max_v: { label: 'Max voltage', unit: 'V', digits: 3 },
  discharge_voltage_end_v: { label: 'End voltage', unit: 'V', digits: 3 },
  discharge_current_mean_a: { label: 'Mean current', unit: 'A', digits: 3 },
  discharge_temperature_mean_c: { label: 'Mean temperature', unit: '°C', digits: 1 },
  discharge_temperature_max_c: { label: 'Max temperature', unit: '°C', digits: 1 },
  discharge_temperature_end_c: { label: 'End temperature', unit: '°C', digits: 1 },
}
