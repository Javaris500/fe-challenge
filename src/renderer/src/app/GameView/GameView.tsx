import { useEffect, useRef, useState } from 'react'
import type { ReactElement } from 'react'
import { LINE_PRICES } from '@shared/game'
import { AutoSpinControl, describeAutoStop, type AutoSpin } from '../../features/auto-spin'
import { PlayerGate, type PlayerGateController, type PlayersData } from '../../features/player'
import {
  CoinCounter,
  GameOverPanel,
  LinesControl,
  PaytableDrawer,
  PaytableStrip,
  ReelSet,
  ResultBanner,
  SpinButton,
  SymbolTile,
  isJackpot,
  selectBalanceHistory,
  useSpinSound,
  type SlotGame
} from '../../features/slot-machine'
import {
  Leaderboard,
  RunLog,
  StatsPanel,
  type LeaderboardData,
  type PlayerStatsData
} from '../../features/stats'
import { cx, formatPercent, signed } from '../../shared/lib/format'
import { Button, IconButton, useFocusTrap } from '../../shared/ui'
import { AppShell } from '../AppShell/AppShell'
import styles from './GameView.module.css'

export interface GameViewProps {
  game: SlotGame
  autoSpin: AutoSpin
  gate: PlayerGateController
  players: PlayersData
  leaderboard: LeaderboardData
  playerStats: PlayerStatsData
  reducedMotion: boolean
  /** Preview only: open this overlay on mount */
  initialOverlay?: 'paytable' | 'leaderboard' | null
}

/** Let the last result sink in before Game Over appears */
const GAME_OVER_REVEAL_MS = 1400
const RECENT_COUNT = 3

/** The game screen. It only holds view state: open overlay, rail, sound. */
export function GameView({
  game,
  autoSpin,
  gate,
  players,
  leaderboard,
  playerStats,
  reducedMotion,
  initialOverlay = null
}: GameViewProps): ReactElement {
  const { state, summary } = game
  const { auto } = autoSpin

  const [paytableOpen, setPaytableOpen] = useState(initialOverlay === 'paytable')
  const [leaderboardOpen, setLeaderboardOpen] = useState(initialOverlay === 'leaderboard')
  const [railCollapsed, setRailCollapsed] = useState(false)
  const [sheet, setSheet] = useState<'log' | 'stats' | null>(null)
  const [soundOn, setSoundOn] = useState(true)
  const [gameOverOpen, setGameOverOpen] = useState(false)
  const [clearedThrough, setClearedThrough] = useState(0)
  const [noteAtSpin, setNoteAtSpin] = useState<number | null>(null)

  const railRef = useRef<HTMLElement>(null)
  useFocusTrap(railRef, sheet !== null, () => setSheet(null))
  const sound = useSpinSound(state.phase, state.lastResult, soundOn)

  const isOver = state.phase === 'gameOver'
  const hadResult = state.lastResult !== null
  const reloadLeaderboard = leaderboard.reload
  useEffect(() => {
    if (!isOver) {
      setGameOverOpen(false)
      return
    }
    reloadLeaderboard()
    const timer = setTimeout(() => setGameOverOpen(true), hadResult ? GAME_OVER_REVEAL_MS : 0)
    return (): void => clearTimeout(timer)
  }, [isOver, hadResult, reloadLeaderboard])

  // Show the auto-spin stop reason only beside the spin it ended on
  const totalSpinsRef = useRef(state.totalSpins)
  totalSpinsRef.current = state.totalSpins
  useEffect(() => {
    setNoteAtSpin(autoSpin.stopReason ? totalSpinsRef.current : null)
  }, [autoSpin.stopReason])
  const autoNote =
    autoSpin.stopReason && noteAtSpin === state.totalSpins
      ? describeAutoStop(autoSpin.stopReason, auto)
      : null

  const autoActive = auto.status === 'running' || auto.status === 'stopping'
  const locked = state.phase === 'spinning' || autoActive
  const won = state.lastResult?.outcome === 'win'
  const bet = LINE_PRICES[state.lines]
  const linesNote = state.linesReducedFrom
    ? `Down to ${state.lines} ${state.lines === 1 ? 'line' : 'lines'} to fit your coins.`
    : null
  const note = [autoNote, linesNote].filter(Boolean).join(' ') || null
  // After a step-down, keep showing the spin at the lines it was played with
  const shownLines = state.linesReducedFrom ?? state.lines
  const playerName = game.player?.name ?? ''

  // Clear log only hides rows; nothing is deleted
  const cutoff = clearedThrough <= state.totalSpins ? clearedThrough : 0
  const logEntries = state.runLog.filter((entry) => entry.spinNumber > cutoff)
  const recent = logEntries.slice(0, RECENT_COUNT)

  const openLeaderboard = (): void => {
    setSheet(null)
    reloadLeaderboard()
    setLeaderboardOpen(true)
  }

  const closeSheet = (
    <IconButton
      className={styles.phoneOnly}
      label="Close"
      onClick={() => setSheet(null)}
      data-autofocus
    >
      ×
    </IconButton>
  )

  return (
    <>
      <AppShell
        playerName={playerName}
        soundOn={soundOn}
        saveStatus={game.saveStatus}
        locked={locked}
        onSwitchPlayer={game.switchPlayer}
        onOpenPaytable={() => setPaytableOpen(true)}
        onToggleSound={() => setSoundOn((on) => !on)}
        onRestart={game.restart}
        onRetrySave={game.retrySaves}
      >
        <main className={styles.main}>
          <div className={styles.stage}>
            <CoinCounter
              credits={state.credits}
              sessionNet={summary.sessionNet}
              elapsedMs={summary.elapsedMs}
              celebrate={won}
              reducedMotion={reducedMotion}
            />

            <div className={styles.tray}>
              <ReelSet
                phase={state.phase}
                grid={state.grid}
                rows={shownLines > 1 ? 3 : 1}
                reducedMotion={reducedMotion}
                lineWins={state.lastResult?.lineWins}
                ahead={won}
                jackpot={state.lastResult !== null && isJackpot(state.lastResult)}
                onReelStopped={sound.onReelStopped}
                onAllStopped={game.settleSpin}
              />
              <ResultBanner
                phase={state.phase}
                result={state.lastResult}
                bet={bet}
                lines={state.lines}
                note={note}
              />
            </div>

            <div className={cx(styles.phoneOnly, styles.tabs)}>
              <Button className={styles.tab} onClick={() => setSheet('log')}>
                <span>Spin log</span>
                <span className={styles.tabMeta}>{logEntries.length}</span>
              </Button>
              <Button className={styles.tab} onClick={() => setSheet('stats')}>
                <span>Stats</span>
                <span className={styles.tabMeta}>
                  {summary.totalSpins > 0 ? formatPercent(summary.winRate) : '—'}
                </span>
              </Button>
            </div>

            <div className={cx(styles.phoneOnly, styles.recent)} aria-label="Last results">
              <span className={styles.recentLabel}>LAST</span>
              {recent.length === 0 && <span className={styles.recentEmpty}>No spins yet</span>}
              {recent.map((entry) => (
                <span key={entry.spinNumber} className={styles.recentChip}>
                  <span className={styles.recentTiles}>
                    {entry.reels.map((symbol, i) => (
                      <SymbolTile key={i} symbol={symbol} size="bar" />
                    ))}
                  </span>
                  <span
                    className={cx(styles.recentNet, entry.outcome === 'win' && styles.recentWin)}
                  >
                    {signed(entry.net)}
                  </span>
                </span>
              ))}
            </div>

            <div className={styles.controls}>
              <SpinButton
                phase={state.phase}
                bet={bet}
                canSpin={game.canSpin}
                autoActive={autoActive}
                onSpin={game.spin}
              />
              <LinesControl
                lines={state.lines}
                credits={state.credits}
                enabled={!locked && state.phase !== 'gameOver'}
                onChange={game.setLines}
              />
              <AutoSpinControl
                auto={auto}
                credits={state.credits}
                bet={bet}
                canOpen={game.canSpin}
                onOpen={autoSpin.openSetup}
                onCancel={autoSpin.cancelSetup}
                onStart={autoSpin.start}
                onStop={autoSpin.stop}
              />
            </div>

            <div className={styles.strip}>
              <PaytableStrip lastResult={state.lastResult} />
            </div>
          </div>
        </main>

        {sheet !== null && <div className={styles.sheetScrim} onClick={() => setSheet(null)} />}

        <aside
          ref={railRef}
          className={styles.rail}
          data-collapsed={railCollapsed}
          data-sheet={sheet ?? 'none'}
          aria-label="Spin log and stats"
        >
          {railCollapsed ? (
            <button
              type="button"
              className={styles.expand}
              onClick={() => setRailCollapsed(false)}
              aria-label="Show spin log and stats"
              aria-expanded={false}
            >
              <span className={styles.expandIcon} aria-hidden="true">
                ‹
              </span>
              <span className={styles.expandCount}>{logEntries.length}</span>
              <span className={styles.expandLabel}>SPIN LOG · STATS</span>
            </button>
          ) : (
            <>
              <div className={styles.railLog}>
                <RunLog
                  entries={logEntries}
                  onClear={() => setClearedThrough(state.totalSpins)}
                  actions={
                    <>
                      <IconButton
                        className={styles.desktopOnly}
                        bordered
                        label="Hide spin log and stats"
                        aria-expanded={true}
                        onClick={() => setRailCollapsed(true)}
                      >
                        ›
                      </IconButton>
                      {closeSheet}
                    </>
                  }
                />
              </div>
              <div className={styles.railStats}>
                <StatsPanel
                  summary={summary}
                  allTime={playerStats}
                  onOpenLeaderboard={openLeaderboard}
                  actions={closeSheet}
                />
              </div>
            </>
          )}
        </aside>
      </AppShell>

      <PaytableDrawer
        open={paytableOpen}
        lastResult={state.lastResult}
        onClose={() => setPaytableOpen(false)}
      />

      <GameOverPanel
        open={gameOverOpen && isOver}
        summary={summary}
        history={selectBalanceHistory(state)}
        leaderboard={leaderboard.entries}
        onRestart={game.restart}
        onOpenLeaderboard={openLeaderboard}
      />

      <Leaderboard
        open={leaderboardOpen}
        status={leaderboard.status}
        entries={leaderboard.entries}
        playerName={game.player?.name ?? null}
        onClose={() => setLeaderboardOpen(false)}
        onRetry={reloadLeaderboard}
      />

      {state.phase === 'setup' && (
        <PlayerGate
          step={gate.step}
          players={players.players}
          playersStatus={players.status}
          playerName={game.player?.name ?? null}
          resumable={game.resumable}
          onSubmit={gate.submit}
          onStart={game.startSession}
          onResume={game.resumeSession}
          onBack={gate.back}
        />
      )}
    </>
  )
}
