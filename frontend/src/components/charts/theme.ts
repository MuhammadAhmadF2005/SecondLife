/** Shared chart vocabulary. Measured = solid cyan, predicted = dashed lime. */
export const chartColors = {
  measured: '#00D5E8',
  predicted: '#B8F36A',
  warning: '#F5AD48',
  grid: '#ffffff0d',
  axis: '#5d6b73',
  label: '#8B9AA3',
  text: '#F2F5F6',
  surface: '#171F25',
  // Categorical series for packs/cells/clusters (distinct in hue and lightness).
  series: ['#00D5E8', '#B8F36A', '#F5AD48', '#9C8CFF', '#FF7AB6', '#5FD3A0', '#E6E9EB'],
}

export const fontMono = "'Geist Mono Variable', ui-monospace, monospace"
export const fontSans = "'Geist Variable', ui-sans-serif, system-ui"

export function baseAxis(name?: string) {
  return {
    name,
    nameLocation: 'middle' as const,
    nameGap: 34,
    nameTextStyle: { color: chartColors.label, fontFamily: fontSans, fontSize: 11.5 },
    axisLine: { lineStyle: { color: '#ffffff1a' } },
    axisTick: { show: false },
    axisLabel: { color: chartColors.axis, fontFamily: fontMono, fontSize: 10.5 },
    splitLine: { lineStyle: { color: chartColors.grid } },
  }
}

export const baseTooltip = {
  backgroundColor: '#0B0F12f2',
  borderColor: '#ffffff1f',
  borderWidth: 1,
  padding: [8, 10],
  textStyle: { color: chartColors.text, fontFamily: fontSans, fontSize: 12 },
  extraCssText: 'border-radius:8px;box-shadow:0 8px 28px -8px #000;backdrop-filter:blur(8px);',
}

export function tooltipRow(color: string, label: string, value: string, dashed = false) {
  const swatch = `<span style="display:inline-block;width:12px;height:0;border-top:2px ${dashed ? 'dashed' : 'solid'} ${color};margin-right:6px;vertical-align:middle"></span>`
  return `<div style="display:flex;justify-content:space-between;gap:16px;line-height:20px"><span style="color:#8B9AA3">${swatch}${label}</span><span style="font-family:${fontMono}">${value}</span></div>`
}
