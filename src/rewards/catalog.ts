export type RewardCategory =
  | 'math-lab'
  | 'graphing'
  | 'ai-explanations'
  | 'exports'
  | 'themes'
  | 'workspace';

export interface RewardDefinition {
  id: string;
  title: string;
  description: string;
  category: RewardCategory;
  durationMinutes: number; // 0 = single consumable credit pack
  credits?: number;
  dailyLimit: number;
  cooldownMinutes: number;
  tier: 'starter' | 'standard' | 'boost';
  perkKey: string;
}

export interface RewardEntitlement {
  id: string;
  rewardId: string;
  perkKey: string;
  title: string;
  category: RewardCategory;
  grantedAt: string;
  expiresAt: string | null; // null for permanent/single-use credits until consumed
  remainingCredits: number;
  status: 'active' | 'expired' | 'consumed';
  source: 'verified_webhook';
  nonce: string;
}

export interface RewardHistoryEntry {
  id: string;
  rewardId: string;
  title: string;
  event: 'started' | 'granted' | 'expired' | 'rejected' | 'declined';
  timestamp: string;
  detail: string;
}

export const REWARD_CATEGORIES: Array<{ id: RewardCategory | 'all'; label: string }> = [
  { id: 'all', label: 'All Perks' },
  { id: 'math-lab', label: 'Math Lab' },
  { id: 'graphing', label: 'Graphing' },
  { id: 'ai-explanations', label: 'AI Explanations' },
  { id: 'exports', label: 'Exports' },
  { id: 'themes', label: 'Themes' },
  { id: 'workspace', label: 'Workspace' },
];

interface CategoryBlueprint {
  category: RewardCategory;
  items: Array<{
    slug: string;
    title: string;
    description: string;
    durationMinutes: number;
    credits?: number;
    dailyLimit: number;
    cooldownMinutes: number;
    tier: 'starter' | 'standard' | 'boost';
    perkKey: string;
  }>;
}

const BLUEPRINTS: CategoryBlueprint[] = [
  {
    category: 'math-lab',
    items: [
      { slug: 'ml-precision-1k-2h', title: '1,000-Digit Precision Pass (2h)', description: 'Temporarily unlock extended precision presets in the Math Lab.', durationMinutes: 120, dailyLimit: 3, cooldownMinutes: 30, tier: 'starter', perkKey: 'precision_1000' },
      { slug: 'ml-precision-2k-4h', title: '2,000-Digit Precision Pass (4h)', description: 'High-precision Decimal.js workspace session for deep numerical checks.', durationMinutes: 240, dailyLimit: 2, cooldownMinutes: 60, tier: 'standard', perkKey: 'precision_2000' },
      { slug: 'ml-precision-5k-6h', title: '5,000-Digit Precision Boost (6h)', description: 'Maximum arbitrary-precision session tier for constants and roots.', durationMinutes: 360, dailyLimit: 1, cooldownMinutes: 180, tier: 'boost', perkKey: 'precision_5000' },
      { slug: 'ml-matrix-batch-12h', title: 'Matrix Snapshot Slots (12h)', description: 'Save extra matrix & vector sets during your active study session.', durationMinutes: 720, dailyLimit: 2, cooldownMinutes: 60, tier: 'standard', perkKey: 'matrix_slots' },
      { slug: 'ml-series-high-4h', title: 'Extended Series Depth (4h)', description: 'Raise Σ/Π series evaluation comfort limits for convergence tests.', durationMinutes: 240, dailyLimit: 2, cooldownMinutes: 60, tier: 'standard', perkKey: 'series_depth' },
      { slug: 'ml-poly-roots-12h', title: 'Polynomial Root Workbench (12h)', description: 'Unlock extra root-history comparison rows for higher-degree curves.', durationMinutes: 720, dailyLimit: 2, cooldownMinutes: 60, tier: 'starter', perkKey: 'poly_history' },
      { slug: 'ml-stats-dataset-24h', title: 'Stats Dataset Bookmarks (24h)', description: 'Pin multiple comma-separated datasets for side-by-side regression.', durationMinutes: 1440, dailyLimit: 1, cooldownMinutes: 120, tier: 'boost', perkKey: 'stats_bookmarks' },
    ],
  },
  {
    category: 'graphing',
    items: [
      { slug: 'gr-multi-6-4h', title: '6-Curve Overlay Pass (4h)', description: 'Plot up to six simultaneous Cartesian, polar, or parametric curves.', durationMinutes: 240, dailyLimit: 3, cooldownMinutes: 30, tier: 'starter', perkKey: 'graph_curves_6' },
      { slug: 'gr-multi-10-12h', title: '10-Curve Overlay Pass (12h)', description: 'Compare full function families with intersection highlights.', durationMinutes: 720, dailyLimit: 2, cooldownMinutes: 60, tier: 'standard', perkKey: 'graph_curves_10' },
      { slug: 'gr-hd-png-3', title: '3× High-DPI Graph PNG Credits', description: 'Export crisp 2x resolution graph snapshots with axes labels.', durationMinutes: 0, credits: 3, dailyLimit: 3, cooldownMinutes: 20, tier: 'starter', perkKey: 'graph_export_hd' },
      { slug: 'gr-hd-png-10', title: '10× High-DPI Graph PNG Pack', description: 'Bundle of ten high-resolution plot exports for reports and slides.', durationMinutes: 0, credits: 10, dailyLimit: 1, cooldownMinutes: 120, tier: 'boost', perkKey: 'graph_export_hd' },
      { slug: 'gr-param-24h', title: 'Parametric Studio Pass (24h)', description: 'Extended parameter sweep resolution for smooth Lissajous and spiral plots.', durationMinutes: 1440, dailyLimit: 1, cooldownMinutes: 120, tier: 'standard', perkKey: 'graph_param_hd' },
      { slug: 'gr-polar-24h', title: 'Polar Rose Gallery Pass (24h)', description: 'Unlock preset rose, limaçon, and cardioid templates in Math Lab.', durationMinutes: 1440, dailyLimit: 1, cooldownMinutes: 120, tier: 'standard', perkKey: 'graph_polar_presets' },
      { slug: 'gr-table-csv-12h', title: 'Intersection Table CSV Pass (12h)', description: 'Download sampled (x, y) tables and root crossings as CSV.', durationMinutes: 720, dailyLimit: 2, cooldownMinutes: 60, tier: 'starter', perkKey: 'graph_table_csv' },
    ],
  },
  {
    category: 'ai-explanations',
    items: [
      { slug: 'ai-steps-2', title: '+2 Bonus AI Explanation Credits', description: 'Two extra guided step-by-step AI explanations (separate from exact engine).', durationMinutes: 0, credits: 2, dailyLimit: 3, cooldownMinutes: 30, tier: 'starter', perkKey: 'ai_explain_credit' },
      { slug: 'ai-steps-5', title: '+5 Bonus AI Explanation Credits', description: 'Five extra AI-assisted formula translations and walkthroughs.', durationMinutes: 0, credits: 5, dailyLimit: 2, cooldownMinutes: 90, tier: 'standard', perkKey: 'ai_explain_credit' },
      { slug: 'ai-verify-badge-24h', title: 'Study Review Mode (24h)', description: 'Enable expanded side-by-side AI vs. engine verification checklist.', durationMinutes: 1440, dailyLimit: 1, cooldownMinutes: 180, tier: 'standard', perkKey: 'ai_verify_checklist' },
      { slug: 'ai-proof-outline-3', title: '3× Concept Outline Credits', description: 'Generate concise intuition notes alongside verified numeric results.', durationMinutes: 0, credits: 3, dailyLimit: 2, cooldownMinutes: 60, tier: 'starter', perkKey: 'ai_outline_credit' },
      { slug: 'ai-unit-coach-12h', title: 'Dimensional Hint Pass (12h)', description: 'Highlight SI base-unit cancellation tips inside the converter view.', durationMinutes: 720, dailyLimit: 2, cooldownMinutes: 60, tier: 'starter', perkKey: 'ai_unit_hints' },
      { slug: 'ai-mistake-scan-3', title: '3× Expression Sanity Credits', description: 'Check parentheses, angle-mode traps, and domain limits with AI notes.', durationMinutes: 0, credits: 3, dailyLimit: 2, cooldownMinutes: 60, tier: 'boost', perkKey: 'ai_sanity_credit' },
    ],
  },
  {
    category: 'exports',
    items: [
      { slug: 'ex-txt-5', title: '5× Full-Digit .TXT Export Pack', description: 'Download complete multi-thousand-digit exact calculation outputs.', durationMinutes: 0, credits: 5, dailyLimit: 3, cooldownMinutes: 20, tier: 'starter', perkKey: 'export_txt' },
      { slug: 'ex-txt-20', title: '20× Full-Digit .TXT Export Pack', description: 'Extended export allowance for factorials, powers, and Pi runs.', durationMinutes: 0, credits: 20, dailyLimit: 1, cooldownMinutes: 120, tier: 'boost', perkKey: 'export_txt' },
      { slug: 'ex-latex-12h', title: 'LaTeX Copy Helper (12h)', description: 'Copy expressions and fraction results in clean LaTeX syntax.', durationMinutes: 720, dailyLimit: 2, cooldownMinutes: 60, tier: 'starter', perkKey: 'export_latex' },
      { slug: 'ex-csv-stats-12h', title: 'Stats CSV Export Pass (12h)', description: 'Export descriptive stats, regression slope, and residuals cleanly.', durationMinutes: 720, dailyLimit: 2, cooldownMinutes: 60, tier: 'standard', perkKey: 'export_stats_csv' },
      { slug: 'ex-matrix-json-24h', title: 'Matrix JSON Bundle (24h)', description: 'Export matrices, inverses, and eigenvalues as structured JSON.', durationMinutes: 1440, dailyLimit: 1, cooldownMinutes: 120, tier: 'standard', perkKey: 'export_matrix_json' },
      { slug: 'ex-session-report-24h', title: 'Printable Study Summary (24h)', description: 'Format selected history pins into a clean study sheet.', durationMinutes: 1440, dailyLimit: 1, cooldownMinutes: 120, tier: 'boost', perkKey: 'export_study_sheet' },
    ],
  },
  {
    category: 'themes',
    items: [
      { slug: 'th-aurora-24h', title: 'Aurora Glass Theme Trial (24h)', description: 'Try the translucent aurora accent preset without a Pro purchase.', durationMinutes: 1440, dailyLimit: 1, cooldownMinutes: 180, tier: 'starter', perkKey: 'theme_aurora' },
      { slug: 'th-solar-24h', title: 'Solar Amber Lab Theme (24h)', description: 'Warm high-contrast amber palette tuned for night calculations.', durationMinutes: 1440, dailyLimit: 1, cooldownMinutes: 180, tier: 'starter', perkKey: 'theme_solar' },
      { slug: 'th-emerald-24h', title: 'Emerald Terminal Theme (24h)', description: 'Monospace phosphor-inspired look for exact BigInt runs.', durationMinutes: 1440, dailyLimit: 1, cooldownMinutes: 180, tier: 'standard', perkKey: 'theme_emerald' },
      { slug: 'th-violet-24h', title: 'Nebula Violet Theme (24h)', description: 'Subtle ultraviolet highlight accents for graphing curves.', durationMinutes: 1440, dailyLimit: 1, cooldownMinutes: 180, tier: 'standard', perkKey: 'theme_violet' },
      { slug: 'th-paper-24h', title: 'Drafting Paper Light Theme (24h)', description: 'Crisp low-glare daylight theme styled like engineering graph paper.', durationMinutes: 1440, dailyLimit: 1, cooldownMinutes: 180, tier: 'starter', perkKey: 'theme_paper' },
      { slug: 'th-custom-keys-48h', title: 'Keypad Shape Preview (48h)', description: 'Preview rounded, pill, and precision flat key geometry options.', durationMinutes: 2880, dailyLimit: 1, cooldownMinutes: 240, tier: 'boost', perkKey: 'theme_keyshapes' },
    ],
  },
  {
    category: 'workspace',
    items: [
      { slug: 'ws-pins-20-24h', title: '+20 History Pin Slots (24h)', description: 'Keep extra reference constants and answers pinned in the sidebar.', durationMinutes: 1440, dailyLimit: 2, cooldownMinutes: 90, tier: 'starter', perkKey: 'history_pins_extra' },
      { slug: 'ws-pins-50-72h', title: '+50 History Pin Slots (72h)', description: 'Three-day study sprint slot boost for large calculation sets.', durationMinutes: 4320, dailyLimit: 1, cooldownMinutes: 240, tier: 'boost', perkKey: 'history_pins_extra' },
      { slug: 'ws-notes-10-24h', title: '+10 Quick Note Scratchpads (24h)', description: 'Store extra local Quick Notes inside the Workspace Hub tab.', durationMinutes: 1440, dailyLimit: 2, cooldownMinutes: 60, tier: 'starter', perkKey: 'quick_notes_extra' },
      { slug: 'ws-mem-bank-24h', title: 'Extended Memory Presets (24h)', description: 'Snapshot and label extra memory register values locally.', durationMinutes: 1440, dailyLimit: 2, cooldownMinutes: 60, tier: 'standard', perkKey: 'memory_presets' },
      { slug: 'ws-conv-favs-24h', title: 'Unit Converter Favorites (24h)', description: 'Bookmark frequent unit conversion pairs for one-tap access.', durationMinutes: 1440, dailyLimit: 2, cooldownMinutes: 60, tier: 'starter', perkKey: 'converter_favs' },
      { slug: 'ws-focus-24h', title: 'Compact Focus Layout Pass (24h)', description: 'Hide secondary panels and maximize keypad/canvas workspace.', durationMinutes: 1440, dailyLimit: 2, cooldownMinutes: 60, tier: 'standard', perkKey: 'focus_layout' },
      { slug: 'ws-adfree-calc-1h', title: 'Quiet Calculator Banner (1h)', description: 'Pause optional web banner display below the calculator for 1 hour.', durationMinutes: 60, dailyLimit: 2, cooldownMinutes: 120, tier: 'boost', perkKey: 'quiet_banner_1h' },
      { slug: 'ws-adfree-mathlab-1h', title: 'Quiet Math Lab Banner (1h)', description: 'Pause optional web banner display inside Math Lab for 1 hour.', durationMinutes: 60, dailyLimit: 2, cooldownMinutes: 120, tier: 'boost', perkKey: 'quiet_mathlab_1h' },
    ],
  },
];

export const REWARD_CATALOG: RewardDefinition[] = BLUEPRINTS.flatMap((bp) =>
  bp.items.map((item) => ({
    id: item.slug,
    title: item.title,
    description: item.description,
    category: bp.category,
    durationMinutes: item.durationMinutes,
    credits: item.credits,
    dailyLimit: item.dailyLimit,
    cooldownMinutes: item.cooldownMinutes,
    tier: item.tier,
    perkKey: item.perkKey,
  })),
);

export function getRewardById(id: string): RewardDefinition | undefined {
  return REWARD_CATALOG.find((r) => r.id === id);
}

export function isEntitlementActive(entry: RewardEntitlement, nowMs = Date.now()): boolean {
  if (entry.status !== 'active') return false;
  if (entry.expiresAt) {
    return new Date(entry.expiresAt).getTime() > nowMs;
  }
  return entry.remainingCredits > 0;
}

export function formatRemainingDuration(entry: RewardEntitlement, nowMs = Date.now()): string {
  if (entry.expiresAt) {
    const diffMs = new Date(entry.expiresAt).getTime() - nowMs;
    if (diffMs <= 0) return 'Expired';
    const totalMins = Math.ceil(diffMs / 60_000);
    if (totalMins < 60) return `${totalMins}m left`;
    const hours = Math.floor(totalMins / 60);
    const mins = totalMins % 60;
    if (hours < 24) return mins > 0 ? `${hours}h ${mins}m left` : `${hours}h left`;
    const days = Math.floor(hours / 24);
    const remH = hours % 24;
    return remH > 0 ? `${days}d ${remH}h left` : `${days}d left`;
  }
  return `${entry.remainingCredits} credit${entry.remainingCredits === 1 ? '' : 's'} left`;
}
