import {
  Activity,
  BatteryCharging,
  Boxes,
  Database,
  GaugeCircle,
  GitCompareArrows,
  Lightbulb,
  Settings,
  TrendingDown,
  Workflow,
  type LucideIcon,
} from 'lucide-react'

export interface NavItem { to: string; label: string; icon: LucideIcon; description: string }
export interface NavGroup { label: string; items: NavItem[] }

export const NAV: NavGroup[] = [
  {
    label: 'Workspace',
    items: [
      { to: '/app', label: 'Overview', icon: GaugeCircle, description: 'Summary of both datasets and models' },
      { to: '/app/explorer', label: 'Battery Explorer', icon: BatteryCharging, description: 'Interactive 3D pack and cell explorer' },
      { to: '/app/analytics', label: 'Analytics', icon: Activity, description: 'Local pack operating patterns, clusters and PCA' },
      { to: '/app/degradation', label: 'Degradation Analysis', icon: TrendingDown, description: 'NASA capacity, SOH and forecasts' },
      { to: '/app/insights', label: 'AI Insights', icon: Lightbulb, description: 'Traceable findings from models and data' },
      { to: '/app/compare', label: 'Compare Batteries', icon: GitCompareArrows, description: 'Side-by-side profiles and trajectories' },
    ],
  },
  {
    label: 'Research',
    items: [
      { to: '/app/datasets', label: 'Datasets', icon: Database, description: 'Sources, features and provenance' },
      { to: '/app/models', label: 'Model Performance', icon: Boxes, description: 'Validation results and limitations' },
      { to: '/app/pipeline', label: 'Pipeline Status', icon: Workflow, description: 'Artifacts, services and commands' },
    ],
  },
  {
    label: 'System',
    items: [{ to: '/app/settings', label: 'Settings', icon: Settings, description: 'Display, motion and API configuration' }],
  },
]

export const ALL_NAV_ITEMS = NAV.flatMap((group) => group.items)
