import { useEffect, useRef, useState } from 'react';
import { BOARD_TILES } from '../data/board';
import { calculateNetWorth, getPlayerProperties } from '../engine/rules';
import { GROUP_COLORS, type GameState } from '../types/game';
import { formatMoney } from '../utils/format';

interface PlayerPanelProps {
  state: GameState;
  onTileClick: (tileIndex: number) => void;
}

const DIFF_LABEL = {
  easy: 'Dễ',
  medium: 'TB',
  hard: 'Khó',
};

export function PlayerPanel({ state, onTileClick }: PlayerPanelProps) {
  const prevMoneyRef = useRef<Record<string, number>>({});
  const [flashMap, setFlashMap] = useState<Record<string, 'up' | 'down' | ''>>({});

  useEffect(() => {
    const nextFlash: Record<string, 'up' | 'down' | ''> = {};
    let changed = false;
    for (const p of state.players) {
      const prev = prevMoneyRef.current[p.id];
      if (prev !== undefined && prev !== p.money) {
        nextFlash[p.id] = p.money > prev ? 'up' : 'down';
        changed = true;
      }
      prevMoneyRef.current[p.id] = p.money;
    }
    if (!changed) return;
    setFlashMap((cur) => ({ ...cur, ...nextFlash }));
    const timer = window.setTimeout(() => setFlashMap({}), 750);
    return () => window.clearTimeout(timer);
  }, [state.players]);

  return (
    <div className="bt-corner-grid">
      {state.players.map((p, idx) => {
        const isCurrent = idx === state.currentPlayerIndex && state.phase !== 'GAME_OVER';
        const owned = getPlayerProperties(state, p.id);
        const netWorth = calculateNetWorth(state, p.id);
        const flash = flashMap[p.id];

        return (
          <div
            key={p.id}
            className={`bt-corner-card corner-${idx} ${isCurrent ? 'active' : ''} ${
              p.bankrupt ? 'bankrupt' : ''
            }`}
          >
            <div className="bt-corner-head" style={{ background: p.token.color }}>
              <div className="bt-corner-avatar">{p.token.emoji}</div>
              <div style={{ minWidth: 0, flex: 1 }}>
                <div className="bt-corner-name">{p.name}</div>
                <div style={{ display: 'flex', gap: 4, marginTop: 2, flexWrap: 'wrap' }}>
                  {p.isAI && (
                    <span
                      className="badge"
                      style={{ background: 'rgba(255,255,255,0.28)', color: '#fff', fontSize: 9 }}
                    >
                      AI {DIFF_LABEL[p.aiDifficulty]}
                    </span>
                  )}
                  {p.inJail && !p.bankrupt && (
                    <span className="badge" style={{ background: '#991b1b', color: '#fff', fontSize: 9 }}>
                      TRONG TÙ
                    </span>
                  )}
                  {p.jailFreeCards > 0 && (
                    <span className="badge" style={{ background: '#15803d', color: '#fff', fontSize: 9 }}>
                      🎫×{p.jailFreeCards}
                    </span>
                  )}
                </div>
              </div>
            </div>

            <div className="bt-corner-body">
              <div className="bt-coin-row">
                <div
                  className={`bt-coin-pill ${
                    flash === 'up' ? 'money-flash-up' : flash === 'down' ? 'money-flash-down' : ''
                  }`}
                >
                  <span>🪙</span>
                  <span>{p.bankrupt ? 'PHÁ SẢN' : formatMoney(p.money)}</span>
                </div>
                {isCurrent && <span className="bt-turn-tag">LƯỢT</span>}
              </div>

              {!p.bankrupt && (
                <>
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      fontSize: 11,
                      color: '#526f82',
                      fontWeight: 600,
                      marginTop: 4,
                    }}
                  >
                    <span>TS: {formatMoney(netWorth)}</span>
                    <span>{owned.length} đất</span>
                  </div>

                  {owned.length > 0 && (
                    <div className="player-props-dots" style={{ marginTop: 5 }}>
                      {owned.map((tileIdx) => {
                        const tile = BOARD_TILES[tileIdx];
                        const color =
                          tile.type === 'property'
                            ? GROUP_COLORS[tile.color]
                            : tile.type === 'railroad'
                            ? '#334155'
                            : '#0284c7';
                        return (
                          <span
                            key={tileIdx}
                            className="prop-mini-dot"
                            style={{
                              background: color,
                              opacity: state.properties[tileIdx]?.mortgaged ? 0.35 : 1,
                              borderColor: 'rgba(22,50,69,0.28)',
                            }}
                            title={tile.name}
                            onClick={() => onTileClick(tileIdx)}
                          />
                        );
                      })}
                    </div>
                  )}
                </>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
