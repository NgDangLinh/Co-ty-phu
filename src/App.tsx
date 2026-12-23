import { useEffect, useReducer, useRef, useState } from 'react';
import {
  decideAuctionBid,
  decideBuildOrUnmortgage,
  decideBuyOrAuction,
  decideDebtLiquidation,
  decideJailAction,
  evaluateTradeOffer,
} from './ai/botEngine';
import { ActionBar } from './components/ActionBar';
import { AuctionModal } from './components/AuctionModal';
import { Board } from './components/Board';
import { CardModal } from './components/CardModal';
import { DebtModal } from './components/DebtModal';
import { EffectsOverlay, type FloatingPopup } from './components/EffectsOverlay';
import { GameLog } from './components/GameLog';
import { GameOverModal } from './components/GameOverModal';
import { MyPropertiesModal } from './components/MyPropertiesModal';
import { PlayerPanel } from './components/PlayerPanel';
import { SetupScreen } from './components/SetupScreen';
import { TileDetailModal } from './components/TileDetailModal';
import { TradeModal } from './components/TradeModal';
import { createInitialGameState, gameReducer } from './engine/reducer';
import { getCurrentPlayer } from './engine/rules';
import type { GameOptions, PlayerSetupConfig } from './types/game';
import { sound } from './utils/sound';
import { clearSavedGame, loadSavedGame, saveGameState } from './utils/storage';

type GameSpeed = 'normal' | 'fast';

export function App() {
  const [state, dispatch] = useReducer(gameReducer, undefined, createInitialGameState);
  const [hasSavedGame, setHasSavedGame] = useState<boolean>(() => !!loadSavedGame());
  const [selectedTile, setSelectedTile] = useState<number | null>(null);
  const [showTrade, setShowTrade] = useState(false);
  const [showMyProps, setShowMyProps] = useState(false);
  const [showLog, setShowLog] = useState(false);
  const [viewMode, setViewMode] = useState<'3d' | '2d'>('2d');
  const [muted, setMuted] = useState(() => sound.isMuted());
  const [speed, setSpeed] = useState<GameSpeed>('normal');
  const [fxEnabled, setFxEnabled] = useState<boolean>(true);
  const [diceRolling, setDiceRolling] = useState(false);
  const [popups, setPopups] = useState<FloatingPopup[]>([]);
  const [confettiTrigger, setConfettiTrigger] = useState(0);
  const [coinBurstTrigger, setCoinBurstTrigger] = useState(0);
  const [jailFlashTrigger, setJailFlashTrigger] = useState(0);
  const lastSoundIdRef = useRef<number>(0);

  const humanPlayer = state.players.find((p) => !p.isAI) ?? state.players[0];
  const humanPlayerId = humanPlayer?.id ?? 'p_1';
  const stepDelay = speed === 'fast' ? 65 : 145;
  const aiDelay = speed === 'fast' ? 220 : 620;

  // Save game progress automatically
  useEffect(() => {
    if (state.phase !== 'SETUP' && state.phase !== 'GAME_OVER') {
      saveGameState(state);
      setHasSavedGame(true);
    } else if (state.phase === 'GAME_OVER') {
      clearSavedGame();
      setHasSavedGame(false);
    }
  }, [state]);

  // Trigger sound effects based on latest log toast
  useEffect(() => {
    const toast = state.lastToast;
    if (!toast || toast.id === lastSoundIdRef.current) return;
    lastSoundIdRef.current = toast.id;

    switch (toast.kind) {
      case 'buy':
        sound.buy();
        break;
      case 'rent':
        sound.rent();
        setCoinBurstTrigger((n) => n + 1);
        break;
      case 'money':
        sound.money();
        setCoinBurstTrigger((n) => n + 1);
        break;
      case 'card':
        sound.card();
        break;
      case 'jail':
        sound.jail();
        if (toast.text.toLowerCase().includes('vào tù')) {
          setJailFlashTrigger((n) => n + 1);
        }
        break;
      case 'build':
        sound.build();
        if (toast.text.toLowerCase().includes('khách sạn')) {
          setConfettiTrigger((n) => n + 1);
        }
        break;
      case 'auction':
        sound.auction();
        break;
      case 'system':
        if (state.phase === 'GAME_OVER') {
          sound.win();
          setConfettiTrigger((n) => n + 1);
        }
        break;
      default:
        break;
    }

    if (
      fxEnabled &&
      (toast.kind === 'buy' ||
        toast.kind === 'money' ||
        toast.kind === 'rent' ||
        toast.kind === 'build' ||
        toast.kind === 'bankrupt')
    ) {
      if (toast.text.toLowerCase().includes('bãi đỗ xe')) {
        setConfettiTrigger((n) => n + 1);
      }
      const nextPopup: FloatingPopup = {
        id: toast.id,
        text: toast.text.length > 48 ? `${toast.text.slice(0, 45)}...` : toast.text,
        kind: toast.kind,
      };
      setPopups((prev) => [...prev.slice(-2), nextPopup]);
      window.setTimeout(() => {
        setPopups((prev) => prev.filter((p) => p.id !== nextPopup.id));
      }, 1600);
    }
  }, [state.lastToast, state.phase, fxEnabled]);

  // Step-by-step animated token movement
  useEffect(() => {
    if (state.phase !== 'MOVING') return;
    const timer = window.setTimeout(() => {
      if (state.pendingSteps > 0) {
        sound.step();
        dispatch({ type: 'STEP_MOVE' });
      } else {
        dispatch({ type: 'FINISH_MOVE' });
      }
    }, stepDelay);
    return () => window.clearTimeout(timer);
  }, [state.phase, state.pendingSteps, stepDelay]);

  // AI responds to human trade offers
  useEffect(() => {
    const offer = state.pendingTrade;
    if (!offer) return;
    const recipient = state.players.find((p) => p.id === offer.toPlayerId);
    if (!recipient || !recipient.isAI) return;

    const timer = window.setTimeout(() => {
      const accept = evaluateTradeOffer(state, offer);
      dispatch({ type: accept ? 'ACCEPT_TRADE' : 'REJECT_TRADE' });
    }, aiDelay);
    return () => window.clearTimeout(timer);
  }, [state, aiDelay]);

  // AI turns during Auction phase
  useEffect(() => {
    if (state.phase !== 'AUCTION' || !state.auction) return;
    const bidderId = state.auction.activeParticipantIds[state.auction.currentBidderIndex];
    const bidder = state.players.find((p) => p.id === bidderId);
    if (!bidder || !bidder.isAI) return;

    const timer = window.setTimeout(() => {
      dispatch(decideAuctionBid(state, bidder));
    }, aiDelay);
    return () => window.clearTimeout(timer);
  }, [state, aiDelay]);

  // AI controller for main game phases
  useEffect(() => {
    if (
      state.phase === 'SETUP' ||
      state.phase === 'MOVING' ||
      state.phase === 'AUCTION' ||
      state.phase === 'GAME_OVER' ||
      state.pendingTrade
    ) {
      return;
    }

    const activePlayer =
      state.phase === 'DEBT' && state.debt
        ? state.players.find((p) => p.id === state.debt!.debtorId)
        : state.phase === 'CARD' && state.pendingCard
        ? state.players.find((p) => p.id === state.pendingCard!.playerId)
        : getCurrentPlayer(state);

    if (!activePlayer || !activePlayer.isAI) return;

    const timer = window.setTimeout(() => {
      if (state.phase === 'ROLL') {
        if (activePlayer.inJail) {
          const jailAction = decideJailAction(state, activePlayer);
          if (jailAction.type === 'ROLL_DICE') {
            triggerRoll();
          } else {
            dispatch(jailAction);
          }
          return;
        }
        // Build houses or unmortgage before rolling when advantageous
        const buildAction = decideBuildOrUnmortgage(state, activePlayer);
        if (buildAction) {
          dispatch(buildAction);
          return;
        }
        triggerRoll();
        return;
      }

      if (state.phase === 'RESOLVE_TILE') {
        dispatch(decideBuyOrAuction(state, activePlayer));
        return;
      }

      if (state.phase === 'CARD') {
        dispatch({ type: 'ACK_CARD' });
        return;
      }

      if (state.phase === 'DEBT') {
        dispatch(decideDebtLiquidation(state, activePlayer));
        return;
      }

      if (state.phase === 'END_TURN') {
        const buildAction = decideBuildOrUnmortgage(state, activePlayer);
        if (buildAction) {
          dispatch(buildAction);
          return;
        }
        dispatch({ type: 'END_TURN' });
      }
    }, aiDelay);

    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state, aiDelay]);

  const triggerRoll = () => {
    sound.dice();
    setDiceRolling(true);
    dispatch({ type: 'ROLL_DICE' });
    window.setTimeout(() => setDiceRolling(false), 420);
  };

  const handleStart = (players: PlayerSetupConfig[], options: GameOptions) => {
    clearSavedGame();
    dispatch({ type: 'START_GAME', players, options });
  };

  const handleResume = () => {
    const saved = loadSavedGame();
    if (saved) dispatch({ type: 'LOAD_GAME', state: saved });
  };

  const handleClearSave = () => {
    clearSavedGame();
    setHasSavedGame(false);
  };

  const handleToggleMute = () => {
    setMuted(sound.toggleMute());
  };

  const handleResetToSetup = () => {
    if (window.confirm('Bạn có chắc muốn thoát về màn hình chính?')) {
      dispatch({ type: 'RESET_GAME' });
      setHasSavedGame(!!loadSavedGame());
    }
  };

  if (state.phase === 'SETUP') {
    return (
      <>
        <div className="bt-sky-backdrop" aria-hidden="true">
          <div className="bt-cloud c1" />
          <div className="bt-cloud c2" />
          <div className="bt-cloud c3" />
        </div>
        <SetupScreen
          hasSavedGame={hasSavedGame}
          onStart={handleStart}
          onResume={handleResume}
          onClearSave={handleClearSave}
        />
      </>
    );
  }

  const cardPlayer = state.pendingCard
    ? state.players.find((p) => p.id === state.pendingCard!.playerId)
    : undefined;

  return (
    <div className={`app-shell ${fxEnabled ? 'fx-enabled' : ''}`}>
      <div className="bt-sky-backdrop" aria-hidden="true">
        {fxEnabled && (
          <>
            <div className="bt-cloud c1" />
            <div className="bt-cloud c2" />
            <div className="bt-cloud c3" />
          </>
        )}
      </div>

      <EffectsOverlay
        enabled={fxEnabled}
        popups={popups}
        confettiTrigger={confettiTrigger}
        coinBurstTrigger={coinBurstTrigger}
        jailFlashTrigger={jailFlashTrigger}
      />

      <header className="app-header">
        <div className="brand">
          <div className="brand-badge">🏛️</div>
          <div>
            <h1>Cờ Tỷ Phú Việt Nam</h1>
            <div className="brand-sub">Vòng {state.turnNumber} · Phong cách Business Tour</div>
          </div>
        </div>

        <div className="header-controls">
          <button
            type="button"
            className={`header-pill ${viewMode === '3d' ? 'active' : ''}`}
            onClick={() => setViewMode((m) => (m === '3d' ? '2d' : '3d'))}
          >
            📐 Góc nhìn: {viewMode === '3d' ? '3D' : '2D'}
          </button>
          <button
            type="button"
            className={`header-pill ${showLog ? 'active' : ''}`}
            onClick={() => setShowLog((v) => !v)}
          >
            📜 Nhật ký
          </button>
          <button
            type="button"
            className={`header-pill ${fxEnabled ? 'active' : ''}`}
            onClick={() => setFxEnabled((v) => !v)}
          >
            ✨ FX: {fxEnabled ? 'Bật' : 'Tắt'}
          </button>
          <button
            type="button"
            className={`header-pill ${speed === 'fast' ? 'active' : ''}`}
            onClick={() => setSpeed((s) => (s === 'normal' ? 'fast' : 'normal'))}
          >
            ⚡ {speed === 'fast' ? 'Nhanh' : 'Thường'}
          </button>
          <button type="button" className="header-pill" onClick={handleToggleMute}>
            {muted ? '🔇' : '🔊'}
          </button>
          <button type="button" className="header-pill" onClick={handleResetToSetup}>
            ↩️ Ván mới
          </button>
        </div>
      </header>

      <main className="bt-stage">
        <PlayerPanel state={state} onTileClick={setSelectedTile} />

        <div className="bt-board-perspective">
          <div className={`bt-board-3d ${viewMode === '3d' ? 'mode-3d' : 'mode-2d'}`}>
            <Board state={state} diceRolling={diceRolling} onTileClick={setSelectedTile} />
          </div>
        </div>

        <ActionBar
          state={state}
          onRoll={triggerRoll}
          onPayJailBail={() => dispatch({ type: 'PAY_JAIL_BAIL' })}
          onUseJailCard={() => dispatch({ type: 'USE_JAIL_CARD' })}
          onBuy={() => dispatch({ type: 'BUY_PROPERTY' })}
          onDecline={() => dispatch({ type: 'DECLINE_PROPERTY' })}
          onEndTurn={() => dispatch({ type: 'END_TURN' })}
          onOpenTrade={() => setShowTrade(true)}
          onOpenMyProps={() => setShowMyProps(true)}
        />
      </main>

      {showLog && (
        <div className="bt-log-drawer">
          <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: 4 }}>
            <button
              type="button"
              className="btn btn-light btn-sm"
              onClick={() => setShowLog(false)}
            >
              Đóng ✕
            </button>
          </div>
          <GameLog logs={state.logs} />
        </div>
      )}

      {selectedTile !== null && (
        <TileDetailModal
          tileIndex={selectedTile}
          state={state}
          humanPlayerId={humanPlayerId}
          onBuild={(idx) => dispatch({ type: 'BUILD_HOUSE', tileIndex: idx, playerId: humanPlayerId })}
          onSell={(idx) => dispatch({ type: 'SELL_HOUSE', tileIndex: idx, playerId: humanPlayerId })}
          onMortgage={(idx) =>
            dispatch({ type: 'MORTGAGE_PROPERTY', tileIndex: idx, playerId: humanPlayerId })
          }
          onUnmortgage={(idx) =>
            dispatch({ type: 'UNMORTGAGE_PROPERTY', tileIndex: idx, playerId: humanPlayerId })
          }
          onClose={() => setSelectedTile(null)}
        />
      )}

      {showMyProps && (
        <MyPropertiesModal
          state={state}
          humanPlayerId={humanPlayerId}
          onBuild={(idx) => dispatch({ type: 'BUILD_HOUSE', tileIndex: idx, playerId: humanPlayerId })}
          onSell={(idx) => dispatch({ type: 'SELL_HOUSE', tileIndex: idx, playerId: humanPlayerId })}
          onMortgage={(idx) =>
            dispatch({ type: 'MORTGAGE_PROPERTY', tileIndex: idx, playerId: humanPlayerId })
          }
          onUnmortgage={(idx) =>
            dispatch({ type: 'UNMORTGAGE_PROPERTY', tileIndex: idx, playerId: humanPlayerId })
          }
          onInspect={(idx) => {
            setShowMyProps(false);
            setSelectedTile(idx);
          }}
          onClose={() => setShowMyProps(false)}
        />
      )}

      {showTrade && (
        <TradeModal
          state={state}
          humanPlayerId={humanPlayerId}
          onPropose={(offer) => dispatch({ type: 'PROPOSE_TRADE', offer })}
          onClose={() => setShowTrade(false)}
        />
      )}

      {state.phase === 'CARD' && state.pendingCard && cardPlayer && (
        <CardModal
          pending={state.pendingCard}
          playerName={cardPlayer.name}
          isHuman={!cardPlayer.isAI}
          onAck={() => dispatch({ type: 'ACK_CARD' })}
        />
      )}

      {state.phase === 'AUCTION' && state.auction && (
        <AuctionModal
          state={state}
          humanPlayerId={humanPlayerId}
          onBid={(playerId, amount) => dispatch({ type: 'AUCTION_BID', playerId, amount })}
          onPass={(playerId) => dispatch({ type: 'AUCTION_PASS', playerId })}
        />
      )}

      {state.phase === 'DEBT' && (
        <DebtModal
          state={state}
          humanPlayerId={humanPlayerId}
          onSellHouse={(idx) =>
            dispatch({ type: 'SELL_HOUSE', tileIndex: idx, playerId: humanPlayerId })
          }
          onMortgage={(idx) =>
            dispatch({ type: 'MORTGAGE_PROPERTY', tileIndex: idx, playerId: humanPlayerId })
          }
          onPayDebt={() => dispatch({ type: 'PAY_DEBT' })}
          onBankrupt={() => dispatch({ type: 'DECLARE_BANKRUPTCY' })}
        />
      )}

      {state.phase === 'GAME_OVER' && (
        <GameOverModal
          state={state}
          onRestart={() => dispatch({ type: 'RESET_GAME' })}
        />
      )}
    </div>
  );
}

export default App;
