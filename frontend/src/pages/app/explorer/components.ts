/**
 * Components of the conceptual 3D models and what is actually measured for
 * each. A component is "measured" only when the dataset has a field recorded
 * at that location. Everything else is drawn for orientation only.
 */
export type ComponentId =
  | 'pack-terminals'
  | 'pack-sensor'
  | 'pack-loadboard'
  | 'pack-cells'
  | 'pack-enclosure'
  | 'cell-terminals'
  | 'cell-thermocouple'
  | 'cell-body'
  | 'cell-chamber'

export interface ComponentInfo {
  id: ComponentId
  label: string
  measured: boolean
  description: string
  /** Dataset fields recorded at this component. */
  fields: { key: string; label: string; unit: string; digits: number }[]
}

export const LOCAL_COMPONENTS: ComponentInfo[] = [
  {
    id: 'pack-terminals',
    label: 'Pack terminals',
    measured: true,
    description: 'Pack-level voltage on the charger side, and load voltage and current during discharge.',
    fields: [
      { key: 'charger_voltage_v_mean', label: 'Charger voltage', unit: 'V', digits: 3 },
      { key: 'load_voltage_v_mean', label: 'Load voltage', unit: 'V', digits: 3 },
      { key: 'load_current_a_mean', label: 'Load current', unit: 'A', digits: 3 },
    ],
  },
  {
    id: 'pack-sensor',
    label: 'Surface temperature sensor',
    measured: true,
    description: 'One sensor on a cell electrode surface. It is the only battery temperature recorded for the pack.',
    fields: [
      { key: 'battery_temperature_c_mean', label: 'Battery temperature', unit: '°C', digits: 2 },
      { key: 'battery_temperature_c_std', label: 'Temperature spread (σ)', unit: '°C', digits: 2 },
    ],
  },
  {
    id: 'pack-loadboard',
    label: 'Load board',
    measured: true,
    description: 'Discharge electronics. Its MOSFET and current-sense resistor temperatures are logged during discharge only.',
    fields: [
      { key: 'mosfet_temperature_c_mean', label: 'MOSFET temperature', unit: '°C', digits: 2 },
      { key: 'resistor_temperature_c_mean', label: 'Resistor temperature', unit: '°C', digits: 2 },
    ],
  },
  {
    id: 'pack-cells',
    label: 'Cells',
    measured: false,
    description: 'Drawn for orientation. The dataset has no per-cell voltage, temperature or capacity, and the cell count and layout here are illustrative.',
    fields: [],
  },
  {
    id: 'pack-enclosure',
    label: 'Enclosure',
    measured: false,
    description: 'Illustrative housing. No measurements are associated with it.',
    fields: [],
  },
]

export const NASA_COMPONENTS: ComponentInfo[] = [
  {
    id: 'cell-terminals',
    label: 'Cell terminals',
    measured: true,
    description: 'Terminal voltage and output current, summarised over each discharge.',
    fields: [
      { key: 'discharge_voltage_mean_v', label: 'Mean voltage', unit: 'V', digits: 3 },
      { key: 'discharge_voltage_min_v', label: 'Minimum voltage', unit: 'V', digits: 3 },
      { key: 'discharge_voltage_end_v', label: 'End voltage', unit: 'V', digits: 3 },
      { key: 'discharge_current_mean_a', label: 'Mean current', unit: 'A', digits: 3 },
    ],
  },
  {
    id: 'cell-thermocouple',
    label: 'Cell temperature',
    measured: true,
    description: 'Cell temperature measured during each discharge.',
    fields: [
      { key: 'discharge_temperature_mean_c', label: 'Mean temperature', unit: '°C', digits: 2 },
      { key: 'discharge_temperature_max_c', label: 'Peak temperature', unit: '°C', digits: 2 },
      { key: 'discharge_temperature_end_c', label: 'End temperature', unit: '°C', digits: 2 },
    ],
  },
  {
    id: 'cell-body',
    label: 'Cell capacity',
    measured: true,
    description: 'Capacity measured by full discharge to the cutoff voltage at each checkpoint.',
    fields: [
      { key: 'measured_capacity_ah', label: 'Measured capacity', unit: 'Ah', digits: 4 },
      { key: 'soh_pct', label: 'State of health', unit: '%', digits: 2 },
      { key: 'discharge_duration_s', label: 'Discharge duration', unit: 's', digits: 0 },
    ],
  },
  {
    id: 'cell-chamber',
    label: 'Test chamber',
    measured: true,
    description: 'Ambient temperature of the environmental chamber.',
    fields: [{ key: 'ambient_temperature_c', label: 'Ambient temperature', unit: '°C', digits: 1 }],
  },
]
