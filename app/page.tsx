'use client'

import React, { useState, useEffect, useCallback, useRef } from 'react'
import { callAIAgent } from '@/lib/aiAgent'
import { listSchedules, getScheduleLogs, pauseSchedule, resumeSchedule, triggerScheduleNow, cronToHuman } from '@/lib/scheduler'
import type { Schedule, ExecutionLog } from '@/lib/scheduler'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Separator } from '@/components/ui/separator'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Switch } from '@/components/ui/switch'
import { Slider } from '@/components/ui/slider'
import { Progress } from '@/components/ui/progress'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { RiDashboardLine, RiSignalTowerLine, RiBriefcaseLine, RiHistoryLine, RiSettings3Line } from 'react-icons/ri'
import { HiTrendingUp, HiTrendingDown } from 'react-icons/hi'
import { BiRefresh, BiPlay, BiPause, BiChevronDown, BiChevronUp, BiTargetLock, BiShield } from 'react-icons/bi'
import { AiOutlineLoading3Quarters, AiOutlineWarning, AiOutlineCheckCircle, AiOutlineClockCircle } from 'react-icons/ai'
import { FiActivity, FiAlertTriangle, FiZap } from 'react-icons/fi'

// ============================================================================
// CONSTANTS
// ============================================================================

const AGENT_IDS = {
  TRADING_COORDINATOR: '699aab7840a6251d913b4970',
  DAILY_CYCLE: '699aab9ae0f4d17f2c6aee8d',
  PORTFOLIO_MONITOR: '699aab9be0f4d17f2c6aee8f',
} as const

const SCHEDULE_ID = '699aaba1399dfadeac38250e'

const AGENTS_INFO = [
  { id: AGENT_IDS.TRADING_COORDINATOR, name: 'Trading Analysis Coordinator', purpose: 'Manager agent that orchestrates market research, technical analysis, and risk assessment' },
  { id: AGENT_IDS.DAILY_CYCLE, name: 'Daily Cycle Orchestrator', purpose: 'Scheduled agent that runs automated trading cycles on weekday mornings' },
  { id: AGENT_IDS.PORTFOLIO_MONITOR, name: 'Portfolio Monitor', purpose: 'On-demand portfolio health check with position tracking and recommendations' },
]

// ============================================================================
// TYPES
// ============================================================================

interface TradeSignal {
  asset: string
  direction: string
  entry_price: number
  stop_loss: number
  take_profit: number
  position_size_pct: number
  confidence_score: number
  risk_reward_ratio: number
  reasoning: string
  market_research_summary: string
  technical_summary: string
  risk_summary: string
}

interface AnalysisCycle {
  cycle_id: string
  timestamp: string
  market_overview: string
  trade_signals: TradeSignal[]
  portfolio_risk_summary: string
  agent_agreement_level: string
  next_actions: string[]
  disclaimer: string
}

interface CycleResult {
  cycle_id: string
  cycle_type: string
  timestamp: string
  status: string
  market_session: string
  signals_generated: number
  high_confidence_signals: number
  signals_summary: Array<{ asset: string; direction: string; confidence: number; status: string }>
  risk_alerts: string[]
  cycle_duration_seconds: number
  next_cycle: string
  notes: string
}

interface Position {
  asset: string
  direction: string
  entry_price: number
  current_price: number
  pnl: number
  pnl_pct: number
  size_pct: number
  duration_days: number
  risk_rating: string
}

interface SignalPerformance {
  total_signals: number
  win_rate: number
  avg_return_pct: number
  best_signal: string
  worst_signal: string
}

interface PortfolioData {
  portfolio_score: number
  total_value: number
  total_pnl: number
  total_pnl_pct: number
  unrealized_pnl: number
  realized_pnl: number
  portfolio_health: string
  positions: Position[]
  signal_performance: SignalPerformance
  recommendations: string[]
  risk_assessment: string
  summary: string
}

interface RiskSettings {
  maxPositionSize: number
  dailyLossLimit: number
  maxDrawdown: number
  maxConcurrentPositions: number
  confidenceThreshold: number
}

// ============================================================================
// SAMPLE DATA
// ============================================================================

const SAMPLE_ANALYSIS: AnalysisCycle = {
  cycle_id: 'CYC-2026-0222-001',
  timestamp: '2026-02-22T08:30:00Z',
  market_overview: '## Market Overview\n\nGlobal equity markets are showing **mixed signals** this morning. US futures point higher after strong earnings from tech sector. European markets are flat amid ECB rate concerns. **Key data points:**\n\n- S&P 500 futures: +0.3%\n- US 10Y yield: 4.25% (-2bps)\n- DXY: 103.5 (-0.1%)\n- VIX: 15.2 (low volatility environment)\n\n### Sector Rotation\nDefensive sectors outperforming growth. Utilities and healthcare leading. Tech showing momentum reversal signs.',
  trade_signals: [
    {
      asset: 'AAPL',
      direction: 'LONG',
      entry_price: 182.50,
      stop_loss: 178.00,
      take_profit: 195.00,
      position_size_pct: 5.0,
      confidence_score: 87,
      risk_reward_ratio: 2.78,
      reasoning: 'Strong earnings beat with 12% YoY revenue growth. Technical breakout above 200-day MA with volume confirmation. Institutional accumulation detected.',
      market_research_summary: 'Apple reported Q1 earnings above consensus with services revenue hitting record $25B. iPhone demand remains strong in emerging markets.',
      technical_summary: 'Bullish engulfing pattern on daily chart. RSI at 62 with room to run. MACD crossover confirmed. Support at $178 with major resistance at $195.',
      risk_summary: 'Moderate risk. Trade war escalation could impact supply chain. Position sized conservatively at 5% of portfolio.',
    },
    {
      asset: 'EUR/USD',
      direction: 'SHORT',
      entry_price: 1.0850,
      stop_loss: 1.0920,
      take_profit: 1.0680,
      position_size_pct: 3.0,
      confidence_score: 72,
      risk_reward_ratio: 2.43,
      reasoning: 'ECB dovish pivot expected. US economic data remains strong supporting dollar. Technical breakdown below key support.',
      market_research_summary: 'ECB members signaling rate cuts as Eurozone PMI contracts for third month. US GDP growth outpacing expectations.',
      technical_summary: 'Head and shoulders pattern completing on 4H chart. Neckline break at 1.0850. Target measured at 1.0680.',
      risk_summary: 'Medium risk. NFP data on Friday could reverse momentum. Tight stop at 1.0920.',
    },
    {
      asset: 'BTC/USD',
      direction: 'LONG',
      entry_price: 52000,
      stop_loss: 49500,
      take_profit: 58000,
      position_size_pct: 2.0,
      confidence_score: 65,
      risk_reward_ratio: 2.40,
      reasoning: 'ETF inflows continue strong. Halving narrative building. On-chain metrics show accumulation by whales.',
      market_research_summary: 'Bitcoin ETF daily inflows averaging $500M. Supply on exchanges at 5-year low. Institutional adoption accelerating.',
      technical_summary: 'Ascending triangle forming on daily. Support at $49,500. Volume profile shows value area at current levels.',
      risk_summary: 'Higher risk asset. Volatile environment. Position sized at only 2% given crypto volatility.',
    },
  ],
  portfolio_risk_summary: '## Portfolio Risk Summary\n\nTotal portfolio exposure: 10% across 3 positions. **Maximum drawdown scenario:** -3.2% if all stops hit simultaneously. Correlation between positions is low (0.15), providing good diversification. Overall risk rating: **MODERATE**.',
  agent_agreement_level: 'HIGH - All three sub-agents (Market Research, Technical Analysis, Risk Management) agree on AAPL long. Mixed views on EUR/USD timing. BTC position is a consensus but with lower conviction.',
  next_actions: [
    'Monitor AAPL price action at market open for entry confirmation',
    'Wait for ECB speech at 14:00 UTC before EUR/USD entry',
    'Set alerts for BTC at $51,800 support test',
    'Review portfolio at 16:00 UTC after US market close',
  ],
  disclaimer: 'This analysis is generated by AI agents for informational purposes only. Not financial advice. Past performance does not guarantee future results. Always conduct your own research and consider your risk tolerance before trading.',
}

const SAMPLE_PORTFOLIO: PortfolioData = {
  portfolio_score: 78,
  total_value: 1250000,
  total_pnl: 45230,
  total_pnl_pct: 3.75,
  unrealized_pnl: 28500,
  realized_pnl: 16730,
  portfolio_health: 'HEALTHY',
  positions: [
    { asset: 'AAPL', direction: 'LONG', entry_price: 178.50, current_price: 185.20, pnl: 6700, pnl_pct: 3.75, size_pct: 5.0, duration_days: 12, risk_rating: 'LOW' },
    { asset: 'MSFT', direction: 'LONG', entry_price: 410.00, current_price: 422.50, pnl: 12500, pnl_pct: 3.05, size_pct: 4.0, duration_days: 8, risk_rating: 'LOW' },
    { asset: 'EUR/USD', direction: 'SHORT', entry_price: 1.0880, current_price: 1.0820, pnl: 3600, pnl_pct: 0.55, size_pct: 3.0, duration_days: 5, risk_rating: 'MEDIUM' },
    { asset: 'GOLD', direction: 'LONG', entry_price: 2040, current_price: 2055, pnl: 5700, pnl_pct: 0.74, size_pct: 3.5, duration_days: 15, risk_rating: 'LOW' },
  ],
  signal_performance: { total_signals: 47, win_rate: 68.5, avg_return_pct: 2.1, best_signal: 'NVDA LONG +12.5%', worst_signal: 'TSLA SHORT -4.2%' },
  recommendations: [
    'Consider taking partial profits on AAPL as it approaches resistance at $190',
    'MSFT position is performing well - trail stop to $415 to lock in gains',
    'EUR/USD short in profit but ECB decision this week could cause volatility',
    'Portfolio is slightly underweight in fixed income - consider adding bond allocation',
    'Overall risk exposure is within acceptable parameters',
  ],
  risk_assessment: '## Risk Assessment\n\nPortfolio beta: 0.85. Sharpe ratio: 1.42. Maximum drawdown this month: -1.8%. **Value at Risk (95%):** -$18,750 daily. All positions have defined stop losses. No single position exceeds 5% allocation limit.',
  summary: '## Portfolio Summary\n\nThe portfolio is performing well with a **+3.75% total return**. All four active positions are in profit. The diversification across equities, forex, and commodities is providing stable returns. Win rate of 68.5% across 47 historical signals demonstrates consistent strategy execution.',
}

// ============================================================================
// HELPERS
// ============================================================================

function renderMarkdown(text: string) {
  if (!text) return null
  return (
    <div className="space-y-2">
      {text.split('\n').map((line, i) => {
        if (line.startsWith('### ')) return <h4 key={i} className="font-semibold text-sm mt-3 mb-1">{line.slice(4)}</h4>
        if (line.startsWith('## ')) return <h3 key={i} className="font-semibold text-base mt-3 mb-1">{line.slice(3)}</h3>
        if (line.startsWith('# ')) return <h2 key={i} className="font-bold text-lg mt-4 mb-2">{line.slice(2)}</h2>
        if (line.startsWith('- ') || line.startsWith('* ')) return <li key={i} className="ml-4 list-disc text-sm">{formatInline(line.slice(2))}</li>
        if (/^\d+\.\s/.test(line)) return <li key={i} className="ml-4 list-decimal text-sm">{formatInline(line.replace(/^\d+\.\s/, ''))}</li>
        if (!line.trim()) return <div key={i} className="h-1" />
        return <p key={i} className="text-sm">{formatInline(line)}</p>
      })}
    </div>
  )
}

function formatInline(text: string) {
  const parts = text.split(/\*\*(.*?)\*\*/g)
  if (parts.length === 1) return text
  return parts.map((part, i) =>
    i % 2 === 1 ? <strong key={i} className="font-semibold">{part}</strong> : part
  )
}

function formatCurrency(value: number | undefined | null): string {
  if (value === undefined || value === null) return '$0.00'
  const abs = Math.abs(value)
  if (abs >= 1000000) return `${value < 0 ? '-' : ''}$${(abs / 1000000).toFixed(2)}M`
  if (abs >= 1000) return `${value < 0 ? '-' : ''}$${(abs / 1000).toFixed(1)}K`
  return `$${value.toFixed(2)}`
}

function formatPct(value: number | undefined | null): string {
  if (value === undefined || value === null) return '0.00%'
  return `${value >= 0 ? '+' : ''}${value.toFixed(2)}%`
}

function getDirectionColor(direction: string | undefined): string {
  if (!direction) return 'text-muted-foreground'
  const d = direction.toUpperCase()
  if (d === 'LONG' || d === 'BUY') return 'text-green-400'
  if (d === 'SHORT' || d === 'SELL') return 'text-red-400'
  if (d === 'HOLD') return 'text-yellow-400'
  return 'text-muted-foreground'
}

function getDirectionBg(direction: string | undefined): string {
  if (!direction) return 'bg-muted text-muted-foreground'
  const d = direction.toUpperCase()
  if (d === 'LONG' || d === 'BUY') return 'bg-green-900/50 text-green-400 border-green-800'
  if (d === 'SHORT' || d === 'SELL') return 'bg-red-900/50 text-red-400 border-red-800'
  if (d === 'HOLD') return 'bg-yellow-900/50 text-yellow-400 border-yellow-800'
  return 'bg-muted text-muted-foreground'
}

function getConfidenceColor(score: number): string {
  if (score >= 80) return 'text-primary'
  if (score >= 60) return 'text-foreground'
  return 'text-muted-foreground'
}

function getPnlColor(value: number | undefined | null): string {
  if (!value) return 'text-muted-foreground'
  return value >= 0 ? 'text-green-400' : 'text-red-400'
}

function getRiskBadgeVariant(risk: string | undefined): string {
  if (!risk) return 'bg-muted text-muted-foreground'
  const r = risk.toUpperCase()
  if (r === 'LOW') return 'bg-green-900/50 text-green-400'
  if (r === 'MEDIUM') return 'bg-yellow-900/50 text-yellow-400'
  if (r === 'HIGH') return 'bg-red-900/50 text-red-400'
  return 'bg-muted text-muted-foreground'
}

function parseAgentResponse(result: any): any {
  let data = result?.response?.result
  if (typeof data === 'string') {
    try { data = JSON.parse(data) } catch { /* use as-is */ }
  }
  return data
}

function formatTimestamp(ts: string | undefined | null): string {
  if (!ts) return '--'
  try {
    return new Date(ts).toLocaleString()
  } catch {
    return ts
  }
}

// ============================================================================
// ERROR BOUNDARY
// ============================================================================

class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean; error: string }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props)
    this.state = { hasError: false, error: '' }
  }
  static getDerivedStateFromError(error: Error) {
    return { hasError: true, error: error.message }
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-background text-foreground">
          <div className="text-center p-8 max-w-md">
            <h2 className="text-xl font-semibold mb-2">Something went wrong</h2>
            <p className="text-muted-foreground mb-4 text-sm">{this.state.error}</p>
            <button onClick={() => this.setState({ hasError: false, error: '' })} className="px-4 py-2 bg-primary text-primary-foreground text-sm">Try again</button>
          </div>
        </div>
      )
    }
    return this.props.children
  }
}

// ============================================================================
// SUB COMPONENTS
// ============================================================================

function MetricTile({ label, value, subValue, icon, trend }: { label: string; value: string; subValue?: string; icon: React.ReactNode; trend?: 'up' | 'down' | 'neutral' }) {
  return (
    <Card className="border border-border bg-card">
      <CardContent className="p-4">
        <div className="flex items-start justify-between mb-2">
          <span className="text-muted-foreground text-xs tracking-widest uppercase">{label}</span>
          <span className="text-muted-foreground">{icon}</span>
        </div>
        <div className="flex items-baseline gap-2">
          <span className={`text-2xl font-light tracking-wide ${trend === 'up' ? 'text-green-400' : trend === 'down' ? 'text-red-400' : 'text-foreground'}`}>{value}</span>
          {subValue && <span className="text-xs text-muted-foreground">{subValue}</span>}
        </div>
      </CardContent>
    </Card>
  )
}

function SignalCard({ signal, expanded, onToggle }: { signal: TradeSignal; expanded: boolean; onToggle: () => void }) {
  return (
    <Card className="border border-border bg-card mb-3">
      <CardContent className="p-4">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-3">
            <span className="text-lg font-light tracking-wider">{signal.asset ?? 'N/A'}</span>
            <Badge className={`text-xs ${getDirectionBg(signal.direction)}`}>{signal.direction ?? '--'}</Badge>
          </div>
          <div className="flex items-center gap-3">
            <span className={`text-sm font-semibold ${getConfidenceColor(signal.confidence_score ?? 0)}`}>{signal.confidence_score ?? 0}%</span>
            <button onClick={onToggle} className="text-muted-foreground hover:text-foreground transition-colors">
              {expanded ? <BiChevronUp size={20} /> : <BiChevronDown size={20} />}
            </button>
          </div>
        </div>
        <div className="mb-2">
          <Progress value={signal.confidence_score ?? 0} className="h-1.5" />
        </div>
        <div className="grid grid-cols-3 gap-4 text-xs">
          <div>
            <span className="text-muted-foreground block tracking-widest uppercase">Entry</span>
            <span className="text-foreground">{formatCurrency(signal.entry_price)}</span>
          </div>
          <div>
            <span className="text-muted-foreground block tracking-widest uppercase">Stop</span>
            <span className="text-red-400">{formatCurrency(signal.stop_loss)}</span>
          </div>
          <div>
            <span className="text-muted-foreground block tracking-widest uppercase">Target</span>
            <span className="text-green-400">{formatCurrency(signal.take_profit)}</span>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-4 text-xs mt-2">
          <div>
            <span className="text-muted-foreground block tracking-widest uppercase">Size</span>
            <span>{signal.position_size_pct ?? 0}%</span>
          </div>
          <div>
            <span className="text-muted-foreground block tracking-widest uppercase">R:R</span>
            <span>{signal.risk_reward_ratio?.toFixed(2) ?? '--'}</span>
          </div>
        </div>
        {expanded && (
          <div className="mt-4 pt-4 border-t border-border space-y-3">
            <div>
              <span className="text-xs tracking-widest uppercase text-primary block mb-1">Reasoning</span>
              <p className="text-sm text-muted-foreground">{signal.reasoning ?? ''}</p>
            </div>
            <div>
              <span className="text-xs tracking-widest uppercase text-primary block mb-1">Market Research</span>
              <p className="text-sm text-muted-foreground">{signal.market_research_summary ?? ''}</p>
            </div>
            <div>
              <span className="text-xs tracking-widest uppercase text-primary block mb-1">Technical Analysis</span>
              <p className="text-sm text-muted-foreground">{signal.technical_summary ?? ''}</p>
            </div>
            <div>
              <span className="text-xs tracking-widest uppercase text-primary block mb-1">Risk Assessment</span>
              <p className="text-sm text-muted-foreground">{signal.risk_summary ?? ''}</p>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  )
}

function AgentStatusPanel({ agents, activeAgentId }: { agents: typeof AGENTS_INFO; activeAgentId: string | null }) {
  return (
    <Card className="border border-border bg-card">
      <CardHeader className="py-3 px-4">
        <CardTitle className="text-xs tracking-widest uppercase text-muted-foreground">System Agents</CardTitle>
      </CardHeader>
      <CardContent className="px-4 pb-4 space-y-2">
        {agents.map((agent) => (
          <div key={agent.id} className="flex items-center gap-2">
            <span className={`w-2 h-2 ${activeAgentId === agent.id ? 'bg-primary animate-pulse' : 'bg-green-500'}`} />
            <div className="min-w-0 flex-1">
              <span className="text-xs font-light block truncate">{agent.name}</span>
              <span className="text-xs text-muted-foreground block truncate">{agent.purpose}</span>
            </div>
          </div>
        ))}
      </CardContent>
    </Card>
  )
}

// ============================================================================
// MAIN PAGE
// ============================================================================

export default function Page() {
  // Navigation
  const [activeScreen, setActiveScreen] = useState<'dashboard' | 'signals' | 'portfolio' | 'history' | 'settings'>('dashboard')
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false)

  // Sample data toggle
  const [showSampleData, setShowSampleData] = useState(false)

  // Agent states
  const [activeAgentId, setActiveAgentId] = useState<string | null>(null)
  const [analysisLoading, setAnalysisLoading] = useState(false)
  const [portfolioLoading, setPortfolioLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // Data states
  const [analysisCycles, setAnalysisCycles] = useState<AnalysisCycle[]>([])
  const [portfolioData, setPortfolioData] = useState<PortfolioData | null>(null)
  const [activityLog, setActivityLog] = useState<Array<{ time: string; message: string; type: 'info' | 'success' | 'error' }>>([])

  // Signals
  const [expandedSignals, setExpandedSignals] = useState<Set<string>>(new Set())
  const [signalFilter, setSignalFilter] = useState({ direction: 'ALL', minConfidence: 0 })
  const [expandedTableRow, setExpandedTableRow] = useState<string | null>(null)

  // Schedule
  const [schedules, setSchedules] = useState<Schedule[]>([])
  const [scheduleLogs, setScheduleLogs] = useState<ExecutionLog[]>([])
  const [scheduleLoading, setScheduleLoading] = useState(false)
  const [scheduleError, setScheduleError] = useState<string | null>(null)

  // Settings
  const [riskSettings, setRiskSettings] = useState<RiskSettings>({
    maxPositionSize: 5,
    dailyLossLimit: 2,
    maxDrawdown: 10,
    maxConcurrentPositions: 8,
    confidenceThreshold: 60,
  })
  const [watchlist, setWatchlist] = useState('AAPL, MSFT, GOOGL, AMZN, TSLA, EUR/USD, GBP/USD, BTC/USD, ETH/USD, GOLD')

  // Countdown timer
  const [countdown, setCountdown] = useState('')

  // Refs for mounted tracking
  const mountedRef = useRef(true)

  // Compute derived data based on sample toggle
  const currentCycles = showSampleData && analysisCycles.length === 0 ? [SAMPLE_ANALYSIS] : analysisCycles
  const currentPortfolio = showSampleData && !portfolioData ? SAMPLE_PORTFOLIO : portfolioData
  const latestCycle = currentCycles.length > 0 ? currentCycles[currentCycles.length - 1] : null
  const allSignals = currentCycles.flatMap((c) => Array.isArray(c?.trade_signals) ? c.trade_signals.map((s) => ({ ...s, cycleId: c.cycle_id, timestamp: c.timestamp })) : [])

  // Load schedules on mount
  const loadSchedules = useCallback(async () => {
    setScheduleLoading(true)
    setScheduleError(null)
    try {
      const result = await listSchedules()
      if (result.success && mountedRef.current) {
        setSchedules(result.schedules)
      } else if (!result.success && mountedRef.current) {
        setScheduleError(result.error ?? 'Failed to load schedules')
      }
    } catch {
      if (mountedRef.current) setScheduleError('Failed to load schedules')
    }
    if (mountedRef.current) setScheduleLoading(false)
  }, [])

  const loadScheduleLogs = useCallback(async () => {
    try {
      const result = await getScheduleLogs(SCHEDULE_ID, { limit: 10 })
      if (result.success && mountedRef.current) {
        setScheduleLogs(result.executions)
      }
    } catch { /* silent */ }
  }, [])

  useEffect(() => {
    mountedRef.current = true
    loadSchedules()
    loadScheduleLogs()
    return () => { mountedRef.current = false }
  }, [loadSchedules, loadScheduleLogs])

  // Countdown timer for next cycle
  useEffect(() => {
    const targetSchedule = schedules.find((s) => s.id === SCHEDULE_ID)
    if (!targetSchedule?.next_run_time) {
      setCountdown('--:--:--')
      return
    }
    const interval = setInterval(() => {
      const now = Date.now()
      const next = new Date(targetSchedule.next_run_time as string).getTime()
      const diff = next - now
      if (diff <= 0) {
        setCountdown('IMMINENT')
        return
      }
      const h = Math.floor(diff / 3600000)
      const m = Math.floor((diff % 3600000) / 60000)
      const s = Math.floor((diff % 60000) / 1000)
      setCountdown(`${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`)
    }, 1000)
    return () => clearInterval(interval)
  }, [schedules])

  // Add activity log
  const addLog = useCallback((message: string, type: 'info' | 'success' | 'error' = 'info') => {
    setActivityLog((prev) => [{ time: new Date().toLocaleTimeString(), message, type }, ...prev.slice(0, 49)])
  }, [])

  // Run analysis
  const runAnalysis = useCallback(async () => {
    setAnalysisLoading(true)
    setError(null)
    setActiveAgentId(AGENT_IDS.TRADING_COORDINATOR)
    addLog('Initiating trading analysis cycle...', 'info')

    try {
      const result = await callAIAgent('Run a complete trading analysis cycle. Analyze current market conditions, generate trade signals, and assess portfolio risk.', AGENT_IDS.TRADING_COORDINATOR)

      if (result.success) {
        const data = parseAgentResponse(result)
        if (data) {
          const cycle: AnalysisCycle = {
            cycle_id: data.cycle_id ?? `CYC-${Date.now()}`,
            timestamp: data.timestamp ?? new Date().toISOString(),
            market_overview: data.market_overview ?? '',
            trade_signals: Array.isArray(data.trade_signals) ? data.trade_signals : [],
            portfolio_risk_summary: data.portfolio_risk_summary ?? '',
            agent_agreement_level: data.agent_agreement_level ?? '',
            next_actions: Array.isArray(data.next_actions) ? data.next_actions : [],
            disclaimer: data.disclaimer ?? '',
          }
          setAnalysisCycles((prev) => [...prev, cycle])
          addLog(`Analysis complete: ${Array.isArray(data.trade_signals) ? data.trade_signals.length : 0} signals generated`, 'success')
        } else {
          addLog('Analysis returned empty data', 'error')
          setError('Analysis returned empty data')
        }
      } else {
        const errMsg = result.error ?? 'Analysis failed'
        addLog(errMsg, 'error')
        setError(errMsg)
      }
    } catch (e) {
      const errMsg = e instanceof Error ? e.message : 'Analysis failed'
      addLog(errMsg, 'error')
      setError(errMsg)
    }
    setActiveAgentId(null)
    setAnalysisLoading(false)
  }, [addLog])

  // Check portfolio
  const checkPortfolio = useCallback(async () => {
    setPortfolioLoading(true)
    setError(null)
    setActiveAgentId(AGENT_IDS.PORTFOLIO_MONITOR)
    addLog('Running portfolio health check...', 'info')

    try {
      const result = await callAIAgent('Analyze current portfolio health, check all positions, calculate P&L, and provide recommendations.', AGENT_IDS.PORTFOLIO_MONITOR)

      if (result.success) {
        const data = parseAgentResponse(result)
        if (data) {
          const pData: PortfolioData = {
            portfolio_score: data.portfolio_score ?? 0,
            total_value: data.total_value ?? 0,
            total_pnl: data.total_pnl ?? 0,
            total_pnl_pct: data.total_pnl_pct ?? 0,
            unrealized_pnl: data.unrealized_pnl ?? 0,
            realized_pnl: data.realized_pnl ?? 0,
            portfolio_health: data.portfolio_health ?? 'UNKNOWN',
            positions: Array.isArray(data.positions) ? data.positions : [],
            signal_performance: data.signal_performance ?? { total_signals: 0, win_rate: 0, avg_return_pct: 0, best_signal: '', worst_signal: '' },
            recommendations: Array.isArray(data.recommendations) ? data.recommendations : [],
            risk_assessment: data.risk_assessment ?? '',
            summary: data.summary ?? '',
          }
          setPortfolioData(pData)
          addLog(`Portfolio check complete: Score ${pData.portfolio_score}/100`, 'success')
        } else {
          addLog('Portfolio check returned empty data', 'error')
          setError('Portfolio check returned empty data')
        }
      } else {
        const errMsg = result.error ?? 'Portfolio check failed'
        addLog(errMsg, 'error')
        setError(errMsg)
      }
    } catch (e) {
      const errMsg = e instanceof Error ? e.message : 'Portfolio check failed'
      addLog(errMsg, 'error')
      setError(errMsg)
    }
    setActiveAgentId(null)
    setPortfolioLoading(false)
  }, [addLog])

  // Schedule actions
  const handleScheduleToggle = useCallback(async (schedule: Schedule) => {
    setScheduleLoading(true)
    setScheduleError(null)
    try {
      if (schedule.is_active) {
        await pauseSchedule(schedule.id)
        addLog('Trading schedule paused', 'info')
      } else {
        await resumeSchedule(schedule.id)
        addLog('Trading schedule resumed', 'success')
      }
      await loadSchedules()
    } catch {
      setScheduleError('Failed to toggle schedule')
    }
    setScheduleLoading(false)
  }, [addLog, loadSchedules])

  const handleTriggerNow = useCallback(async () => {
    setScheduleLoading(true)
    setScheduleError(null)
    try {
      const result = await triggerScheduleNow(SCHEDULE_ID)
      if (result.success) {
        addLog('Manual cycle triggered successfully', 'success')
      } else {
        setScheduleError(result.error ?? 'Failed to trigger')
        addLog('Failed to trigger manual cycle', 'error')
      }
    } catch {
      setScheduleError('Failed to trigger cycle')
    }
    setScheduleLoading(false)
    await loadScheduleLogs()
  }, [addLog, loadScheduleLogs])

  // Find the target schedule
  const targetSchedule = schedules.find((s) => s.id === SCHEDULE_ID)

  // Filter signals for the table
  const filteredSignals = allSignals.filter((s) => {
    if (signalFilter.direction !== 'ALL' && s.direction?.toUpperCase() !== signalFilter.direction) return false
    if ((s.confidence_score ?? 0) < signalFilter.minConfidence) return false
    return true
  })

  // Nav items
  const navItems = [
    { id: 'dashboard' as const, label: 'Dashboard', icon: <RiDashboardLine size={20} /> },
    { id: 'signals' as const, label: 'Trade Signals', icon: <RiSignalTowerLine size={20} /> },
    { id: 'portfolio' as const, label: 'Portfolio', icon: <RiBriefcaseLine size={20} /> },
    { id: 'history' as const, label: 'History', icon: <RiHistoryLine size={20} /> },
    { id: 'settings' as const, label: 'Settings', icon: <RiSettings3Line size={20} /> },
  ]

  return (
    <ErrorBoundary>
      <div className="min-h-screen bg-background text-foreground flex">
        {/* ==================== SIDEBAR ==================== */}
        <aside className={`${sidebarCollapsed ? 'w-16' : 'w-56'} min-h-screen border-r border-border bg-card flex flex-col transition-all duration-300 flex-shrink-0`}>
          <div className="p-4 border-b border-border">
            {!sidebarCollapsed && (
              <div>
                <h1 className="text-sm font-light tracking-[0.3em] uppercase text-primary">Autonomous</h1>
                <h2 className="text-xs font-light tracking-[0.2em] uppercase text-muted-foreground">Trading Fund</h2>
              </div>
            )}
            {sidebarCollapsed && <span className="text-primary text-lg font-light block text-center">ATF</span>}
          </div>

          <nav className="flex-1 py-4">
            {navItems.map((item) => (
              <button
                key={item.id}
                onClick={() => setActiveScreen(item.id)}
                className={`w-full flex items-center gap-3 px-4 py-3 text-sm tracking-wider transition-colors ${activeScreen === item.id ? 'text-primary bg-secondary border-r-2 border-primary' : 'text-muted-foreground hover:text-foreground hover:bg-secondary/50'}`}
              >
                {item.icon}
                {!sidebarCollapsed && <span>{item.label}</span>}
              </button>
            ))}
          </nav>

          <div className="p-3 border-t border-border">
            <button onClick={() => setSidebarCollapsed(!sidebarCollapsed)} className="w-full text-xs text-muted-foreground hover:text-foreground transition-colors text-center tracking-wider">
              {sidebarCollapsed ? '>>' : '<< Collapse'}
            </button>
          </div>
        </aside>

        {/* ==================== MAIN ==================== */}
        <div className="flex-1 flex flex-col min-h-screen overflow-hidden">
          {/* Top Header */}
          <header className="border-b border-border bg-card px-6 py-3 flex items-center justify-between flex-shrink-0">
            <div className="flex items-center gap-6">
              <div>
                <span className="text-xs tracking-[0.2em] uppercase text-muted-foreground">Fund Performance</span>
                <span className={`text-lg font-light ml-3 ${getPnlColor(currentPortfolio?.total_pnl ?? 0)}`}>
                  {currentPortfolio ? formatPct(currentPortfolio.total_pnl_pct) : '--'}
                </span>
              </div>
              <Separator orientation="vertical" className="h-8" />
              <div className="flex items-center gap-2">
                <span className={`w-2 h-2 ${targetSchedule?.is_active ? 'bg-green-500' : 'bg-yellow-500'}`} />
                <span className="text-xs tracking-wider text-muted-foreground">
                  {targetSchedule?.is_active ? 'SYSTEM ACTIVE' : 'SYSTEM PAUSED'}
                </span>
              </div>
            </div>
            <div className="flex items-center gap-4">
              <div className="flex items-center gap-2">
                <Label className="text-xs tracking-wider text-muted-foreground">Sample Data</Label>
                <Switch checked={showSampleData} onCheckedChange={setShowSampleData} />
              </div>
            </div>
          </header>

          {/* Error Banner */}
          {error && (
            <div className="bg-destructive/10 border-b border-destructive/30 px-6 py-2 flex items-center gap-2">
              <FiAlertTriangle className="text-destructive" size={14} />
              <span className="text-sm text-destructive">{error}</span>
              <button onClick={() => setError(null)} className="ml-auto text-destructive text-xs hover:underline">Dismiss</button>
            </div>
          )}

          {/* Content Area */}
          <ScrollArea className="flex-1">
            <div className="p-6">

              {/* ==================== DASHBOARD ==================== */}
              {activeScreen === 'dashboard' && (
                <div className="space-y-6">
                  {/* Metric Tiles */}
                  <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-5 gap-4">
                    <MetricTile
                      label="Total P&L"
                      value={currentPortfolio ? formatCurrency(currentPortfolio.total_pnl) : '--'}
                      subValue={currentPortfolio ? formatPct(currentPortfolio.total_pnl_pct) : undefined}
                      icon={<HiTrendingUp size={18} />}
                      trend={currentPortfolio && currentPortfolio.total_pnl >= 0 ? 'up' : currentPortfolio ? 'down' : 'neutral'}
                    />
                    <MetricTile
                      label="Portfolio Value"
                      value={currentPortfolio ? formatCurrency(currentPortfolio.total_value) : '--'}
                      icon={<RiBriefcaseLine size={18} />}
                    />
                    <MetricTile
                      label="Win Rate"
                      value={currentPortfolio?.signal_performance ? `${currentPortfolio.signal_performance.win_rate.toFixed(1)}%` : '--'}
                      subValue={currentPortfolio?.signal_performance ? `${currentPortfolio.signal_performance.total_signals} signals` : undefined}
                      icon={<BiTargetLock size={18} />}
                    />
                    <MetricTile
                      label="Active Positions"
                      value={currentPortfolio?.positions ? `${currentPortfolio.positions.length}` : '0'}
                      icon={<FiActivity size={18} />}
                    />
                    <MetricTile
                      label="Next Cycle"
                      value={countdown || '--:--:--'}
                      subValue={targetSchedule?.cron_expression ? cronToHuman(targetSchedule.cron_expression) : undefined}
                      icon={<AiOutlineClockCircle size={18} />}
                    />
                  </div>

                  {/* CTA Buttons */}
                  <div className="flex gap-3">
                    <Button onClick={runAnalysis} disabled={analysisLoading} className="bg-primary text-primary-foreground hover:bg-primary/90 tracking-wider text-xs uppercase px-6">
                      {analysisLoading ? <><AiOutlineLoading3Quarters className="animate-spin mr-2" size={14} /> Analyzing...</> : <><FiZap className="mr-2" size={14} /> Run Analysis</>}
                    </Button>
                    <Button onClick={checkPortfolio} disabled={portfolioLoading} variant="outline" className="tracking-wider text-xs uppercase px-6 border-border">
                      {portfolioLoading ? <><AiOutlineLoading3Quarters className="animate-spin mr-2" size={14} /> Checking...</> : <><BiShield className="mr-2" size={14} /> Check Portfolio</>}
                    </Button>
                    <Button onClick={handleTriggerNow} disabled={scheduleLoading} variant="outline" className="tracking-wider text-xs uppercase px-6 border-border">
                      <BiPlay className="mr-2" size={14} /> Trigger Cycle
                    </Button>
                  </div>

                  {/* Two Column Layout */}
                  <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                    {/* Left: Trade Signals */}
                    <div className="lg:col-span-2">
                      <Card className="border border-border bg-card">
                        <CardHeader className="py-3 px-4 flex flex-row items-center justify-between">
                          <CardTitle className="text-xs tracking-widest uppercase text-muted-foreground">Latest Trade Signals</CardTitle>
                          {latestCycle && <Badge variant="outline" className="text-xs">{latestCycle.cycle_id}</Badge>}
                        </CardHeader>
                        <CardContent className="px-4 pb-4">
                          {!latestCycle ? (
                            <div className="text-center py-12">
                              <RiSignalTowerLine className="mx-auto mb-3 text-muted-foreground" size={32} />
                              <p className="text-sm text-muted-foreground mb-1">No signals yet</p>
                              <p className="text-xs text-muted-foreground">Run your first analysis cycle to generate trade signals</p>
                            </div>
                          ) : (
                            <ScrollArea className="max-h-[500px]">
                              {Array.isArray(latestCycle.trade_signals) && latestCycle.trade_signals.map((signal, idx) => (
                                <SignalCard
                                  key={`${signal.asset}-${idx}`}
                                  signal={signal}
                                  expanded={expandedSignals.has(`${signal.asset}-${idx}`)}
                                  onToggle={() => {
                                    setExpandedSignals((prev) => {
                                      const next = new Set(prev)
                                      const key = `${signal.asset}-${idx}`
                                      if (next.has(key)) next.delete(key)
                                      else next.add(key)
                                      return next
                                    })
                                  }}
                                />
                              ))}
                            </ScrollArea>
                          )}
                        </CardContent>
                      </Card>

                      {/* Market Overview from latest cycle */}
                      {latestCycle?.market_overview && (
                        <Card className="border border-border bg-card mt-4">
                          <CardHeader className="py-3 px-4">
                            <CardTitle className="text-xs tracking-widest uppercase text-muted-foreground">Market Overview</CardTitle>
                          </CardHeader>
                          <CardContent className="px-4 pb-4">
                            {renderMarkdown(latestCycle.market_overview)}
                          </CardContent>
                        </Card>
                      )}
                    </div>

                    {/* Right: Activity + Status */}
                    <div className="space-y-4">
                      {/* Schedule Status */}
                      <Card className="border border-border bg-card">
                        <CardHeader className="py-3 px-4">
                          <CardTitle className="text-xs tracking-widest uppercase text-muted-foreground">Schedule Control</CardTitle>
                        </CardHeader>
                        <CardContent className="px-4 pb-4">
                          {targetSchedule ? (
                            <div className="space-y-3">
                              <div className="flex items-center justify-between">
                                <span className="text-xs text-muted-foreground">Status</span>
                                <Badge className={targetSchedule.is_active ? 'bg-green-900/50 text-green-400' : 'bg-yellow-900/50 text-yellow-400'}>{targetSchedule.is_active ? 'ACTIVE' : 'PAUSED'}</Badge>
                              </div>
                              <div className="flex items-center justify-between">
                                <span className="text-xs text-muted-foreground">Schedule</span>
                                <span className="text-xs">{cronToHuman(targetSchedule.cron_expression)}</span>
                              </div>
                              <div className="flex items-center justify-between">
                                <span className="text-xs text-muted-foreground">Timezone</span>
                                <span className="text-xs">{targetSchedule.timezone ?? 'America/New_York'}</span>
                              </div>
                              {targetSchedule.next_run_time && (
                                <div className="flex items-center justify-between">
                                  <span className="text-xs text-muted-foreground">Next Run</span>
                                  <span className="text-xs">{formatTimestamp(targetSchedule.next_run_time)}</span>
                                </div>
                              )}
                              <div className="flex gap-2 pt-2">
                                <Button size="sm" variant="outline" onClick={() => handleScheduleToggle(targetSchedule)} disabled={scheduleLoading} className="flex-1 text-xs tracking-wider">
                                  {targetSchedule.is_active ? <><BiPause className="mr-1" size={14} /> Pause</> : <><BiPlay className="mr-1" size={14} /> Resume</>}
                                </Button>
                              </div>
                            </div>
                          ) : (
                            <div className="text-center py-4">
                              <span className="text-xs text-muted-foreground">Loading schedule...</span>
                            </div>
                          )}
                        </CardContent>
                      </Card>

                      {/* Agent Status */}
                      <AgentStatusPanel agents={AGENTS_INFO} activeAgentId={activeAgentId} />

                      {/* Activity Log */}
                      <Card className="border border-border bg-card">
                        <CardHeader className="py-3 px-4">
                          <CardTitle className="text-xs tracking-widest uppercase text-muted-foreground">Activity Log</CardTitle>
                        </CardHeader>
                        <CardContent className="px-4 pb-4">
                          {activityLog.length === 0 && !showSampleData ? (
                            <p className="text-xs text-muted-foreground text-center py-4">No activity yet</p>
                          ) : (
                            <ScrollArea className="max-h-[250px]">
                              <div className="space-y-2">
                                {(showSampleData && activityLog.length === 0 ? [
                                  { time: '08:30:15', message: 'Daily cycle completed: 3 signals generated', type: 'success' as const },
                                  { time: '08:30:00', message: 'Initiating morning trading cycle...', type: 'info' as const },
                                  { time: '08:00:00', message: 'System startup complete', type: 'info' as const },
                                ] : activityLog).map((log, idx) => (
                                  <div key={idx} className="flex items-start gap-2 text-xs">
                                    <span className="text-muted-foreground whitespace-nowrap font-mono">{log.time}</span>
                                    <span className={`w-1.5 h-1.5 mt-1.5 flex-shrink-0 ${log.type === 'success' ? 'bg-green-500' : log.type === 'error' ? 'bg-red-500' : 'bg-muted-foreground'}`} />
                                    <span className="text-muted-foreground">{log.message}</span>
                                  </div>
                                ))}
                              </div>
                            </ScrollArea>
                          )}
                        </CardContent>
                      </Card>

                      {/* Agent Agreement & Next Actions */}
                      {latestCycle?.agent_agreement_level && (
                        <Card className="border border-border bg-card">
                          <CardHeader className="py-3 px-4">
                            <CardTitle className="text-xs tracking-widest uppercase text-muted-foreground">Agent Consensus</CardTitle>
                          </CardHeader>
                          <CardContent className="px-4 pb-4 space-y-3">
                            <div>
                              <span className="text-xs text-muted-foreground block mb-1">Agreement Level</span>
                              <p className="text-sm">{latestCycle.agent_agreement_level}</p>
                            </div>
                            {Array.isArray(latestCycle.next_actions) && latestCycle.next_actions.length > 0 && (
                              <div>
                                <span className="text-xs text-muted-foreground block mb-1">Next Actions</span>
                                <ul className="space-y-1">
                                  {latestCycle.next_actions.map((action, idx) => (
                                    <li key={idx} className="text-xs text-muted-foreground flex items-start gap-2">
                                      <span className="text-primary mt-0.5">-</span>
                                      <span>{action}</span>
                                    </li>
                                  ))}
                                </ul>
                              </div>
                            )}
                          </CardContent>
                        </Card>
                      )}
                    </div>
                  </div>

                  {/* Disclaimer */}
                  {latestCycle?.disclaimer && (
                    <div className="mt-4 p-3 border border-border bg-secondary/30">
                      <p className="text-xs text-muted-foreground italic">{latestCycle.disclaimer}</p>
                    </div>
                  )}
                </div>
              )}

              {/* ==================== TRADE SIGNALS ==================== */}
              {activeScreen === 'signals' && (
                <div className="space-y-6">
                  <div className="flex items-center justify-between">
                    <h2 className="text-lg font-light tracking-[0.2em] uppercase">Trade Signals</h2>
                    <Button onClick={runAnalysis} disabled={analysisLoading} className="bg-primary text-primary-foreground text-xs tracking-wider uppercase">
                      {analysisLoading ? <><AiOutlineLoading3Quarters className="animate-spin mr-2" size={14} /> Analyzing...</> : <><FiZap className="mr-2" size={14} /> New Analysis</>}
                    </Button>
                  </div>

                  {/* Filter Bar */}
                  <Card className="border border-border bg-card">
                    <CardContent className="p-4">
                      <div className="flex flex-wrap items-end gap-6">
                        <div>
                          <Label className="text-xs tracking-wider uppercase text-muted-foreground mb-1 block">Direction</Label>
                          <div className="flex gap-1">
                            {['ALL', 'LONG', 'SHORT', 'HOLD'].map((d) => (
                              <Button
                                key={d}
                                size="sm"
                                variant={signalFilter.direction === d ? 'default' : 'outline'}
                                onClick={() => setSignalFilter((prev) => ({ ...prev, direction: d }))}
                                className={`text-xs tracking-wider ${signalFilter.direction === d ? 'bg-primary text-primary-foreground' : 'border-border'}`}
                              >
                                {d}
                              </Button>
                            ))}
                          </div>
                        </div>
                        <div className="flex-1 min-w-[200px]">
                          <Label className="text-xs tracking-wider uppercase text-muted-foreground mb-1 block">Min Confidence: {signalFilter.minConfidence}%</Label>
                          <Slider
                            value={[signalFilter.minConfidence]}
                            onValueChange={(v) => setSignalFilter((prev) => ({ ...prev, minConfidence: v[0] }))}
                            max={100}
                            step={5}
                            className="w-full"
                          />
                        </div>
                        <div>
                          <span className="text-xs text-muted-foreground">{filteredSignals.length} signal{filteredSignals.length !== 1 ? 's' : ''}</span>
                        </div>
                      </div>
                    </CardContent>
                  </Card>

                  {/* Signals Table */}
                  {filteredSignals.length === 0 ? (
                    <Card className="border border-border bg-card">
                      <CardContent className="py-16 text-center">
                        <RiSignalTowerLine className="mx-auto mb-3 text-muted-foreground" size={40} />
                        <p className="text-sm text-muted-foreground mb-1">No signals match your criteria</p>
                        <p className="text-xs text-muted-foreground">Run an analysis or adjust your filters</p>
                      </CardContent>
                    </Card>
                  ) : (
                    <Card className="border border-border bg-card overflow-hidden">
                      <Table>
                        <TableHeader>
                          <TableRow className="border-border hover:bg-transparent">
                            <TableHead className="text-xs tracking-widest uppercase text-muted-foreground">Asset</TableHead>
                            <TableHead className="text-xs tracking-widest uppercase text-muted-foreground">Direction</TableHead>
                            <TableHead className="text-xs tracking-widest uppercase text-muted-foreground">Entry</TableHead>
                            <TableHead className="text-xs tracking-widest uppercase text-muted-foreground">Stop</TableHead>
                            <TableHead className="text-xs tracking-widest uppercase text-muted-foreground">Target</TableHead>
                            <TableHead className="text-xs tracking-widest uppercase text-muted-foreground">Size</TableHead>
                            <TableHead className="text-xs tracking-widest uppercase text-muted-foreground">Confidence</TableHead>
                            <TableHead className="text-xs tracking-widest uppercase text-muted-foreground">R:R</TableHead>
                            <TableHead className="text-xs tracking-widest uppercase text-muted-foreground w-8"></TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {filteredSignals.map((signal, idx) => {
                            const rowKey = `${signal.asset}-${idx}`
                            const isExpanded = expandedTableRow === rowKey
                            return (
                              <React.Fragment key={rowKey}>
                                <TableRow className="border-border hover:bg-secondary/30 cursor-pointer" onClick={() => setExpandedTableRow(isExpanded ? null : rowKey)}>
                                  <TableCell className="font-light tracking-wider">{signal.asset ?? '--'}</TableCell>
                                  <TableCell><Badge className={`text-xs ${getDirectionBg(signal.direction)}`}>{signal.direction ?? '--'}</Badge></TableCell>
                                  <TableCell className="text-xs">{formatCurrency(signal.entry_price)}</TableCell>
                                  <TableCell className="text-xs text-red-400">{formatCurrency(signal.stop_loss)}</TableCell>
                                  <TableCell className="text-xs text-green-400">{formatCurrency(signal.take_profit)}</TableCell>
                                  <TableCell className="text-xs">{signal.position_size_pct ?? 0}%</TableCell>
                                  <TableCell>
                                    <div className="flex items-center gap-2">
                                      <Progress value={signal.confidence_score ?? 0} className="h-1 w-16" />
                                      <span className={`text-xs font-semibold ${getConfidenceColor(signal.confidence_score ?? 0)}`}>{signal.confidence_score ?? 0}%</span>
                                    </div>
                                  </TableCell>
                                  <TableCell className="text-xs">{signal.risk_reward_ratio?.toFixed(2) ?? '--'}</TableCell>
                                  <TableCell>{isExpanded ? <BiChevronUp size={16} /> : <BiChevronDown size={16} />}</TableCell>
                                </TableRow>
                                {isExpanded && (
                                  <TableRow className="border-border bg-secondary/20">
                                    <TableCell colSpan={9} className="p-4">
                                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                        <div>
                                          <span className="text-xs tracking-widest uppercase text-primary block mb-1">Reasoning</span>
                                          <p className="text-sm text-muted-foreground">{signal.reasoning ?? ''}</p>
                                        </div>
                                        <div>
                                          <span className="text-xs tracking-widest uppercase text-primary block mb-1">Market Research</span>
                                          <p className="text-sm text-muted-foreground">{signal.market_research_summary ?? ''}</p>
                                        </div>
                                        <div>
                                          <span className="text-xs tracking-widest uppercase text-primary block mb-1">Technical Analysis</span>
                                          <p className="text-sm text-muted-foreground">{signal.technical_summary ?? ''}</p>
                                        </div>
                                        <div>
                                          <span className="text-xs tracking-widest uppercase text-primary block mb-1">Risk Assessment</span>
                                          <p className="text-sm text-muted-foreground">{signal.risk_summary ?? ''}</p>
                                        </div>
                                      </div>
                                    </TableCell>
                                  </TableRow>
                                )}
                              </React.Fragment>
                            )
                          })}
                        </TableBody>
                      </Table>
                    </Card>
                  )}
                </div>
              )}

              {/* ==================== PORTFOLIO ==================== */}
              {activeScreen === 'portfolio' && (
                <div className="space-y-6">
                  <div className="flex items-center justify-between">
                    <h2 className="text-lg font-light tracking-[0.2em] uppercase">Portfolio</h2>
                    <Button onClick={checkPortfolio} disabled={portfolioLoading} className="bg-primary text-primary-foreground text-xs tracking-wider uppercase">
                      {portfolioLoading ? <><AiOutlineLoading3Quarters className="animate-spin mr-2" size={14} /> Checking...</> : <><BiShield className="mr-2" size={14} /> Check Portfolio</>}
                    </Button>
                  </div>

                  {!currentPortfolio ? (
                    <Card className="border border-border bg-card">
                      <CardContent className="py-16 text-center">
                        <RiBriefcaseLine className="mx-auto mb-3 text-muted-foreground" size={40} />
                        <p className="text-sm text-muted-foreground mb-1">No portfolio data yet</p>
                        <p className="text-xs text-muted-foreground mb-4">Run a portfolio health check to see your positions and performance</p>
                        <Button onClick={checkPortfolio} disabled={portfolioLoading} className="bg-primary text-primary-foreground text-xs tracking-wider uppercase">
                          <BiShield className="mr-2" size={14} /> Run Portfolio Check
                        </Button>
                      </CardContent>
                    </Card>
                  ) : (
                    <>
                      {/* Summary Tiles */}
                      <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-4">
                        <MetricTile
                          label="Total Value"
                          value={formatCurrency(currentPortfolio.total_value)}
                          icon={<RiBriefcaseLine size={16} />}
                        />
                        <MetricTile
                          label="Total P&L"
                          value={formatCurrency(currentPortfolio.total_pnl)}
                          subValue={formatPct(currentPortfolio.total_pnl_pct)}
                          icon={currentPortfolio.total_pnl >= 0 ? <HiTrendingUp size={16} /> : <HiTrendingDown size={16} />}
                          trend={currentPortfolio.total_pnl >= 0 ? 'up' : 'down'}
                        />
                        <MetricTile
                          label="Unrealized P&L"
                          value={formatCurrency(currentPortfolio.unrealized_pnl)}
                          icon={<FiActivity size={16} />}
                          trend={currentPortfolio.unrealized_pnl >= 0 ? 'up' : 'down'}
                        />
                        <MetricTile
                          label="Realized P&L"
                          value={formatCurrency(currentPortfolio.realized_pnl)}
                          icon={<AiOutlineCheckCircle size={16} />}
                          trend={currentPortfolio.realized_pnl >= 0 ? 'up' : 'down'}
                        />
                        <MetricTile
                          label="Portfolio Score"
                          value={`${currentPortfolio.portfolio_score}`}
                          subValue="/100"
                          icon={<BiTargetLock size={16} />}
                        />
                        <MetricTile
                          label="Health"
                          value={currentPortfolio.portfolio_health}
                          icon={<BiShield size={16} />}
                        />
                      </div>

                      {/* Signal Performance */}
                      {currentPortfolio.signal_performance && (
                        <Card className="border border-border bg-card">
                          <CardHeader className="py-3 px-4">
                            <CardTitle className="text-xs tracking-widest uppercase text-muted-foreground">Signal Performance</CardTitle>
                          </CardHeader>
                          <CardContent className="px-4 pb-4">
                            <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
                              <div>
                                <span className="text-xs text-muted-foreground block tracking-widest uppercase">Total Signals</span>
                                <span className="text-xl font-light">{currentPortfolio.signal_performance.total_signals}</span>
                              </div>
                              <div>
                                <span className="text-xs text-muted-foreground block tracking-widest uppercase">Win Rate</span>
                                <span className="text-xl font-light text-primary">{currentPortfolio.signal_performance.win_rate?.toFixed(1) ?? 0}%</span>
                              </div>
                              <div>
                                <span className="text-xs text-muted-foreground block tracking-widest uppercase">Avg Return</span>
                                <span className={`text-xl font-light ${getPnlColor(currentPortfolio.signal_performance.avg_return_pct)}`}>{formatPct(currentPortfolio.signal_performance.avg_return_pct)}</span>
                              </div>
                              <div>
                                <span className="text-xs text-muted-foreground block tracking-widest uppercase">Best Signal</span>
                                <span className="text-sm text-green-400">{currentPortfolio.signal_performance.best_signal ?? '--'}</span>
                              </div>
                              <div>
                                <span className="text-xs text-muted-foreground block tracking-widest uppercase">Worst Signal</span>
                                <span className="text-sm text-red-400">{currentPortfolio.signal_performance.worst_signal ?? '--'}</span>
                              </div>
                            </div>
                          </CardContent>
                        </Card>
                      )}

                      {/* Positions Table */}
                      <Card className="border border-border bg-card overflow-hidden">
                        <CardHeader className="py-3 px-4">
                          <CardTitle className="text-xs tracking-widest uppercase text-muted-foreground">Active Positions</CardTitle>
                        </CardHeader>
                        {Array.isArray(currentPortfolio.positions) && currentPortfolio.positions.length > 0 ? (
                          <Table>
                            <TableHeader>
                              <TableRow className="border-border hover:bg-transparent">
                                <TableHead className="text-xs tracking-widest uppercase text-muted-foreground">Asset</TableHead>
                                <TableHead className="text-xs tracking-widest uppercase text-muted-foreground">Direction</TableHead>
                                <TableHead className="text-xs tracking-widest uppercase text-muted-foreground">Entry</TableHead>
                                <TableHead className="text-xs tracking-widest uppercase text-muted-foreground">Current</TableHead>
                                <TableHead className="text-xs tracking-widest uppercase text-muted-foreground">P&L</TableHead>
                                <TableHead className="text-xs tracking-widest uppercase text-muted-foreground">P&L %</TableHead>
                                <TableHead className="text-xs tracking-widest uppercase text-muted-foreground">Size</TableHead>
                                <TableHead className="text-xs tracking-widest uppercase text-muted-foreground">Duration</TableHead>
                                <TableHead className="text-xs tracking-widest uppercase text-muted-foreground">Risk</TableHead>
                              </TableRow>
                            </TableHeader>
                            <TableBody>
                              {currentPortfolio.positions.map((pos, idx) => (
                                <TableRow key={`${pos.asset}-${idx}`} className="border-border hover:bg-secondary/30">
                                  <TableCell className="font-light tracking-wider">{pos.asset ?? '--'}</TableCell>
                                  <TableCell><Badge className={`text-xs ${getDirectionBg(pos.direction)}`}>{pos.direction ?? '--'}</Badge></TableCell>
                                  <TableCell className="text-xs">{formatCurrency(pos.entry_price)}</TableCell>
                                  <TableCell className="text-xs">{formatCurrency(pos.current_price)}</TableCell>
                                  <TableCell className={`text-xs ${getPnlColor(pos.pnl)}`}>{formatCurrency(pos.pnl)}</TableCell>
                                  <TableCell className={`text-xs ${getPnlColor(pos.pnl_pct)}`}>{formatPct(pos.pnl_pct)}</TableCell>
                                  <TableCell className="text-xs">{pos.size_pct ?? 0}%</TableCell>
                                  <TableCell className="text-xs">{pos.duration_days ?? 0}d</TableCell>
                                  <TableCell><Badge className={`text-xs ${getRiskBadgeVariant(pos.risk_rating)}`}>{pos.risk_rating ?? '--'}</Badge></TableCell>
                                </TableRow>
                              ))}
                            </TableBody>
                          </Table>
                        ) : (
                          <CardContent className="py-8 text-center">
                            <p className="text-sm text-muted-foreground">No active positions</p>
                          </CardContent>
                        )}
                      </Card>

                      {/* Recommendations & Risk Assessment */}
                      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                        {Array.isArray(currentPortfolio.recommendations) && currentPortfolio.recommendations.length > 0 && (
                          <Card className="border border-border bg-card">
                            <CardHeader className="py-3 px-4">
                              <CardTitle className="text-xs tracking-widest uppercase text-muted-foreground">Recommendations</CardTitle>
                            </CardHeader>
                            <CardContent className="px-4 pb-4">
                              <ul className="space-y-2">
                                {currentPortfolio.recommendations.map((rec, idx) => (
                                  <li key={idx} className="flex items-start gap-2 text-sm text-muted-foreground">
                                    <span className="text-primary mt-0.5 flex-shrink-0">-</span>
                                    <span>{rec}</span>
                                  </li>
                                ))}
                              </ul>
                            </CardContent>
                          </Card>
                        )}

                        {currentPortfolio.risk_assessment && (
                          <Card className="border border-border bg-card">
                            <CardHeader className="py-3 px-4">
                              <CardTitle className="text-xs tracking-widest uppercase text-muted-foreground">Risk Assessment</CardTitle>
                            </CardHeader>
                            <CardContent className="px-4 pb-4">
                              {renderMarkdown(currentPortfolio.risk_assessment)}
                            </CardContent>
                          </Card>
                        )}
                      </div>

                      {/* Summary */}
                      {currentPortfolio.summary && (
                        <Card className="border border-border bg-card">
                          <CardHeader className="py-3 px-4">
                            <CardTitle className="text-xs tracking-widest uppercase text-muted-foreground">Portfolio Summary</CardTitle>
                          </CardHeader>
                          <CardContent className="px-4 pb-4">
                            {renderMarkdown(currentPortfolio.summary)}
                          </CardContent>
                        </Card>
                      )}
                    </>
                  )}
                </div>
              )}

              {/* ==================== ANALYSIS HISTORY ==================== */}
              {activeScreen === 'history' && (
                <div className="space-y-6">
                  <div className="flex items-center justify-between">
                    <h2 className="text-lg font-light tracking-[0.2em] uppercase">Analysis History</h2>
                    <span className="text-xs text-muted-foreground">{currentCycles.length} cycle{currentCycles.length !== 1 ? 's' : ''}</span>
                  </div>

                  {currentCycles.length === 0 ? (
                    <Card className="border border-border bg-card">
                      <CardContent className="py-16 text-center">
                        <RiHistoryLine className="mx-auto mb-3 text-muted-foreground" size={40} />
                        <p className="text-sm text-muted-foreground mb-1">No analysis history</p>
                        <p className="text-xs text-muted-foreground mb-4">Complete your first analysis cycle to build history</p>
                        <Button onClick={runAnalysis} disabled={analysisLoading} className="bg-primary text-primary-foreground text-xs tracking-wider uppercase">
                          <FiZap className="mr-2" size={14} /> Run Analysis
                        </Button>
                      </CardContent>
                    </Card>
                  ) : (
                    <div className="space-y-4">
                      {[...currentCycles].reverse().map((cycle, idx) => (
                        <CycleCard key={cycle.cycle_id ?? idx} cycle={cycle} />
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* ==================== SETTINGS ==================== */}
              {activeScreen === 'settings' && (
                <div className="space-y-6">
                  <h2 className="text-lg font-light tracking-[0.2em] uppercase">Settings</h2>

                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                    {/* Risk Parameters */}
                    <Card className="border border-border bg-card">
                      <CardHeader className="py-3 px-4">
                        <CardTitle className="text-xs tracking-widest uppercase text-muted-foreground">Risk Parameters</CardTitle>
                      </CardHeader>
                      <CardContent className="px-4 pb-4 space-y-5">
                        <div>
                          <div className="flex items-center justify-between mb-2">
                            <Label className="text-xs tracking-wider text-muted-foreground">Max Position Size</Label>
                            <span className="text-sm text-primary">{riskSettings.maxPositionSize}%</span>
                          </div>
                          <Slider
                            value={[riskSettings.maxPositionSize]}
                            onValueChange={(v) => setRiskSettings((prev) => ({ ...prev, maxPositionSize: v[0] }))}
                            max={25}
                            step={0.5}
                          />
                        </div>
                        <div>
                          <div className="flex items-center justify-between mb-2">
                            <Label className="text-xs tracking-wider text-muted-foreground">Daily Loss Limit</Label>
                            <span className="text-sm text-primary">{riskSettings.dailyLossLimit}%</span>
                          </div>
                          <Slider
                            value={[riskSettings.dailyLossLimit]}
                            onValueChange={(v) => setRiskSettings((prev) => ({ ...prev, dailyLossLimit: v[0] }))}
                            max={10}
                            step={0.5}
                          />
                        </div>
                        <div>
                          <div className="flex items-center justify-between mb-2">
                            <Label className="text-xs tracking-wider text-muted-foreground">Max Drawdown</Label>
                            <span className="text-sm text-primary">{riskSettings.maxDrawdown}%</span>
                          </div>
                          <Slider
                            value={[riskSettings.maxDrawdown]}
                            onValueChange={(v) => setRiskSettings((prev) => ({ ...prev, maxDrawdown: v[0] }))}
                            max={30}
                            step={1}
                          />
                        </div>
                        <div>
                          <div className="flex items-center justify-between mb-2">
                            <Label className="text-xs tracking-wider text-muted-foreground">Max Concurrent Positions</Label>
                            <span className="text-sm text-primary">{riskSettings.maxConcurrentPositions}</span>
                          </div>
                          <Slider
                            value={[riskSettings.maxConcurrentPositions]}
                            onValueChange={(v) => setRiskSettings((prev) => ({ ...prev, maxConcurrentPositions: v[0] }))}
                            max={20}
                            step={1}
                          />
                        </div>
                        <div>
                          <div className="flex items-center justify-between mb-2">
                            <Label className="text-xs tracking-wider text-muted-foreground">Confidence Threshold</Label>
                            <span className="text-sm text-primary">{riskSettings.confidenceThreshold}%</span>
                          </div>
                          <Slider
                            value={[riskSettings.confidenceThreshold]}
                            onValueChange={(v) => setRiskSettings((prev) => ({ ...prev, confidenceThreshold: v[0] }))}
                            max={100}
                            step={5}
                          />
                        </div>
                      </CardContent>
                    </Card>

                    {/* Watchlist */}
                    <Card className="border border-border bg-card">
                      <CardHeader className="py-3 px-4">
                        <CardTitle className="text-xs tracking-widest uppercase text-muted-foreground">Watchlist</CardTitle>
                      </CardHeader>
                      <CardContent className="px-4 pb-4 space-y-3">
                        <p className="text-xs text-muted-foreground">Comma-separated list of instruments to monitor</p>
                        <Input
                          value={watchlist}
                          onChange={(e) => setWatchlist(e.target.value)}
                          className="bg-secondary/50 border-border text-sm"
                        />
                        <div className="flex flex-wrap gap-1">
                          {watchlist.split(',').map((item) => item.trim()).filter(Boolean).map((item, idx) => (
                            <Badge key={idx} variant="outline" className="text-xs border-border">{item}</Badge>
                          ))}
                        </div>
                      </CardContent>
                    </Card>

                    {/* Schedule Management */}
                    <Card className="border border-border bg-card lg:col-span-2">
                      <CardHeader className="py-3 px-4">
                        <CardTitle className="text-xs tracking-widest uppercase text-muted-foreground">Schedule Management</CardTitle>
                      </CardHeader>
                      <CardContent className="px-4 pb-4">
                        {scheduleError && (
                          <div className="mb-4 p-3 bg-destructive/10 border border-destructive/30 flex items-center gap-2">
                            <AiOutlineWarning className="text-destructive" size={14} />
                            <span className="text-sm text-destructive">{scheduleError}</span>
                          </div>
                        )}

                        <Tabs defaultValue="status">
                          <TabsList className="bg-secondary/50 border border-border mb-4">
                            <TabsTrigger value="status" className="text-xs tracking-wider">Status</TabsTrigger>
                            <TabsTrigger value="logs" className="text-xs tracking-wider">Execution Logs</TabsTrigger>
                          </TabsList>

                          <TabsContent value="status">
                            {targetSchedule ? (
                              <div className="space-y-4">
                                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                                  <div>
                                    <span className="text-xs text-muted-foreground block tracking-widest uppercase">Status</span>
                                    <Badge className={`mt-1 ${targetSchedule.is_active ? 'bg-green-900/50 text-green-400' : 'bg-yellow-900/50 text-yellow-400'}`}>
                                      {targetSchedule.is_active ? 'ACTIVE' : 'PAUSED'}
                                    </Badge>
                                  </div>
                                  <div>
                                    <span className="text-xs text-muted-foreground block tracking-widest uppercase">Schedule</span>
                                    <span className="text-sm mt-1 block">{cronToHuman(targetSchedule.cron_expression)}</span>
                                  </div>
                                  <div>
                                    <span className="text-xs text-muted-foreground block tracking-widest uppercase">Timezone</span>
                                    <span className="text-sm mt-1 block">{targetSchedule.timezone ?? 'America/New_York'}</span>
                                  </div>
                                  <div>
                                    <span className="text-xs text-muted-foreground block tracking-widest uppercase">Next Run</span>
                                    <span className="text-sm mt-1 block">{targetSchedule.next_run_time ? formatTimestamp(targetSchedule.next_run_time) : '--'}</span>
                                  </div>
                                </div>
                                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                                  <div>
                                    <span className="text-xs text-muted-foreground block tracking-widest uppercase">Last Run</span>
                                    <span className="text-sm mt-1 block">{targetSchedule.last_run_at ? formatTimestamp(targetSchedule.last_run_at) : 'Never'}</span>
                                  </div>
                                  <div>
                                    <span className="text-xs text-muted-foreground block tracking-widest uppercase">Last Result</span>
                                    <span className="text-sm mt-1 block">{targetSchedule.last_run_success === true ? 'Success' : targetSchedule.last_run_success === false ? 'Failed' : '--'}</span>
                                  </div>
                                  <div>
                                    <span className="text-xs text-muted-foreground block tracking-widest uppercase">Cron Expression</span>
                                    <span className="text-sm mt-1 block font-mono">{targetSchedule.cron_expression}</span>
                                  </div>
                                  <div>
                                    <span className="text-xs text-muted-foreground block tracking-widest uppercase">Schedule ID</span>
                                    <span className="text-xs mt-1 block font-mono text-muted-foreground">{targetSchedule.id}</span>
                                  </div>
                                </div>
                                <Separator className="border-border" />
                                <div className="flex gap-3">
                                  <Button
                                    onClick={() => handleScheduleToggle(targetSchedule)}
                                    disabled={scheduleLoading}
                                    variant="outline"
                                    className="text-xs tracking-wider border-border"
                                  >
                                    {scheduleLoading ? (
                                      <AiOutlineLoading3Quarters className="animate-spin mr-2" size={14} />
                                    ) : targetSchedule.is_active ? (
                                      <BiPause className="mr-2" size={14} />
                                    ) : (
                                      <BiPlay className="mr-2" size={14} />
                                    )}
                                    {targetSchedule.is_active ? 'Pause Schedule' : 'Resume Schedule'}
                                  </Button>
                                  <Button
                                    onClick={handleTriggerNow}
                                    disabled={scheduleLoading}
                                    className="bg-primary text-primary-foreground text-xs tracking-wider"
                                  >
                                    <FiZap className="mr-2" size={14} /> Run Now
                                  </Button>
                                  <Button
                                    onClick={async () => { await loadSchedules(); await loadScheduleLogs(); }}
                                    disabled={scheduleLoading}
                                    variant="outline"
                                    className="text-xs tracking-wider border-border"
                                  >
                                    <BiRefresh className="mr-2" size={14} /> Refresh
                                  </Button>
                                </div>
                              </div>
                            ) : (
                              <div className="py-8 text-center">
                                {scheduleLoading ? (
                                  <div className="flex items-center justify-center gap-2">
                                    <AiOutlineLoading3Quarters className="animate-spin" size={16} />
                                    <span className="text-sm text-muted-foreground">Loading schedule...</span>
                                  </div>
                                ) : (
                                  <span className="text-sm text-muted-foreground">Schedule not found. It may not have been created yet.</span>
                                )}
                              </div>
                            )}
                          </TabsContent>

                          <TabsContent value="logs">
                            <div className="flex items-center justify-between mb-3">
                              <span className="text-xs text-muted-foreground">Recent execution logs</span>
                              <Button onClick={loadScheduleLogs} variant="outline" size="sm" className="text-xs border-border">
                                <BiRefresh className="mr-1" size={14} /> Refresh
                              </Button>
                            </div>
                            {scheduleLogs.length === 0 ? (
                              <div className="py-8 text-center">
                                <span className="text-sm text-muted-foreground">No execution logs found</span>
                              </div>
                            ) : (
                              <Table>
                                <TableHeader>
                                  <TableRow className="border-border hover:bg-transparent">
                                    <TableHead className="text-xs tracking-widest uppercase text-muted-foreground">Time</TableHead>
                                    <TableHead className="text-xs tracking-widest uppercase text-muted-foreground">Status</TableHead>
                                    <TableHead className="text-xs tracking-widest uppercase text-muted-foreground">Attempt</TableHead>
                                    <TableHead className="text-xs tracking-widest uppercase text-muted-foreground">Response</TableHead>
                                    <TableHead className="text-xs tracking-widest uppercase text-muted-foreground">Error</TableHead>
                                  </TableRow>
                                </TableHeader>
                                <TableBody>
                                  {scheduleLogs.map((log) => (
                                    <TableRow key={log.id} className="border-border hover:bg-secondary/30">
                                      <TableCell className="text-xs">{formatTimestamp(log.executed_at)}</TableCell>
                                      <TableCell>
                                        <Badge className={`text-xs ${log.success ? 'bg-green-900/50 text-green-400' : 'bg-red-900/50 text-red-400'}`}>
                                          {log.success ? 'SUCCESS' : 'FAILED'}
                                        </Badge>
                                      </TableCell>
                                      <TableCell className="text-xs">{log.attempt}/{log.max_attempts}</TableCell>
                                      <TableCell className="text-xs max-w-[200px] truncate">{log.response_output ?? '--'}</TableCell>
                                      <TableCell className="text-xs text-red-400 max-w-[200px] truncate">{log.error_message ?? '--'}</TableCell>
                                    </TableRow>
                                  ))}
                                </TableBody>
                              </Table>
                            )}
                          </TabsContent>
                        </Tabs>
                      </CardContent>
                    </Card>
                  </div>

                  {/* Agent Info */}
                  <AgentStatusPanel agents={AGENTS_INFO} activeAgentId={activeAgentId} />
                </div>
              )}

            </div>
          </ScrollArea>
        </div>
      </div>
    </ErrorBoundary>
  )
}

// ============================================================================
// CYCLE CARD (for history screen)
// ============================================================================

function CycleCard({ cycle }: { cycle: AnalysisCycle }) {
  const [expanded, setExpanded] = useState(false)
  const signalCount = Array.isArray(cycle.trade_signals) ? cycle.trade_signals.length : 0
  const highConfCount = Array.isArray(cycle.trade_signals) ? cycle.trade_signals.filter((s) => (s.confidence_score ?? 0) >= 80).length : 0

  return (
    <Card className="border border-border bg-card">
      <CardContent className="p-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <div className="w-10 h-10 border border-primary/30 flex items-center justify-center">
              <RiHistoryLine className="text-primary" size={18} />
            </div>
            <div>
              <span className="text-sm font-light tracking-wider block">{cycle.cycle_id ?? 'Unknown Cycle'}</span>
              <span className="text-xs text-muted-foreground">{formatTimestamp(cycle.timestamp)}</span>
            </div>
          </div>
          <div className="flex items-center gap-4">
            <div className="text-right">
              <span className="text-xs text-muted-foreground block tracking-widest uppercase">Signals</span>
              <span className="text-sm">{signalCount} total, {highConfCount} high-conf</span>
            </div>
            {cycle.agent_agreement_level && (
              <Badge variant="outline" className="text-xs border-border">{cycle.agent_agreement_level.split(' ')[0] ?? 'N/A'}</Badge>
            )}
            <button onClick={() => setExpanded(!expanded)} className="text-muted-foreground hover:text-foreground transition-colors">
              {expanded ? <BiChevronUp size={20} /> : <BiChevronDown size={20} />}
            </button>
          </div>
        </div>

        {expanded && (
          <div className="mt-4 pt-4 border-t border-border space-y-4">
            {cycle.market_overview && (
              <div>
                <span className="text-xs tracking-widest uppercase text-primary block mb-2">Market Overview</span>
                {renderMarkdown(cycle.market_overview)}
              </div>
            )}

            {Array.isArray(cycle.trade_signals) && cycle.trade_signals.length > 0 && (
              <div>
                <span className="text-xs tracking-widest uppercase text-primary block mb-2">Trade Signals</span>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {cycle.trade_signals.map((signal, idx) => (
                    <div key={idx} className="border border-border p-3">
                      <div className="flex items-center justify-between mb-2">
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-light tracking-wider">{signal.asset ?? '--'}</span>
                          <Badge className={`text-xs ${getDirectionBg(signal.direction)}`}>{signal.direction ?? '--'}</Badge>
                        </div>
                        <span className={`text-sm font-semibold ${getConfidenceColor(signal.confidence_score ?? 0)}`}>{signal.confidence_score ?? 0}%</span>
                      </div>
                      <div className="grid grid-cols-3 gap-2 text-xs">
                        <div><span className="text-muted-foreground">Entry:</span> {formatCurrency(signal.entry_price)}</div>
                        <div><span className="text-muted-foreground">Stop:</span> <span className="text-red-400">{formatCurrency(signal.stop_loss)}</span></div>
                        <div><span className="text-muted-foreground">Target:</span> <span className="text-green-400">{formatCurrency(signal.take_profit)}</span></div>
                      </div>
                      <p className="text-xs text-muted-foreground mt-2">{signal.reasoning ?? ''}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {cycle.portfolio_risk_summary && (
              <div>
                <span className="text-xs tracking-widest uppercase text-primary block mb-2">Risk Summary</span>
                {renderMarkdown(cycle.portfolio_risk_summary)}
              </div>
            )}

            {cycle.agent_agreement_level && (
              <div>
                <span className="text-xs tracking-widest uppercase text-primary block mb-1">Agent Agreement</span>
                <p className="text-sm text-muted-foreground">{cycle.agent_agreement_level}</p>
              </div>
            )}

            {Array.isArray(cycle.next_actions) && cycle.next_actions.length > 0 && (
              <div>
                <span className="text-xs tracking-widest uppercase text-primary block mb-1">Next Actions</span>
                <ul className="space-y-1">
                  {cycle.next_actions.map((action, idx) => (
                    <li key={idx} className="text-xs text-muted-foreground flex items-start gap-2">
                      <span className="text-primary mt-0.5">-</span>
                      <span>{action}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {cycle.disclaimer && (
              <div className="p-3 bg-secondary/30 border border-border">
                <p className="text-xs text-muted-foreground italic">{cycle.disclaimer}</p>
              </div>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  )
}
