import { useState } from 'react';
import {
  PLAYER_TOKENS,
  type AIDifficulty,
  type GameOptions,
  type PlayerSetupConfig,
} from '../types/game';

interface SetupScreenProps {
  hasSavedGame: boolean;
  onStart: (players: PlayerSetupConfig[], options: GameOptions) => void;
  onResume: () => void;
  onClearSave: () => void;
}

const DEFAULT_BOT_NAMES = ['Minh Bot', 'Lan Bot', 'Hùng Bot'];

export function SetupScreen({
  hasSavedGame,
  onStart,
  onResume,
  onClearSave,
}: SetupScreenProps) {
  const [playerName, setPlayerName] = useState('Bạn');
  const [humanTokenIdx, setHumanTokenIdx] = useState(0);
  const [botCount, setBotCount] = useState(3);
  const [botDifficulties, setBotDifficulties] = useState<AIDifficulty[]>([
    'medium',
    'hard',
    'easy',
  ]);
  const [options, setOptions] = useState<GameOptions>({
    freeParkingJackpot: true,
    quickStart: false,
  });

  const handleStart = () => {
    const humanToken = PLAYER_TOKENS[humanTokenIdx];
    const remainingTokens = PLAYER_TOKENS.filter((t) => t.id !== humanToken.id);

    const configs: PlayerSetupConfig[] = [
      {
        name: playerName.trim() || 'Bạn',
        isAI: false,
        aiDifficulty: 'medium',
        token: humanToken,
      },
    ];

    for (let i = 0; i < botCount; i++) {
      configs.push({
        name: DEFAULT_BOT_NAMES[i],
        isAI: true,
        aiDifficulty: botDifficulties[i],
        token: remainingTokens[i],
      });
    }
    onStart(configs, options);
  };

  return (
    <div className="setup-screen">
      <div className="setup-card">
        <div className="setup-header">
          <div className="setup-logo">🏛️</div>
          <h1>Cờ Tỷ Phú Việt Nam</h1>
          <p>Bản đầy đủ 40 ô Bắc – Trung – Nam · Đấu giá · Giao dịch · Bot AI 3 cấp độ</p>
        </div>

        <div className="setup-grid">
          <div className="setup-player-row">
            <span style={{ fontSize: 13, fontWeight: 800 }}>Bạn</span>
            <input
              className="setup-input"
              value={playerName}
              onChange={(e) => setPlayerName(e.target.value)}
              placeholder="Tên của bạn"
              maxLength={18}
            />
            <div className="token-picker">
              {PLAYER_TOKENS.map((t, i) => (
                <button
                  key={t.id}
                  type="button"
                  title={t.label}
                  className={`token-btn ${humanTokenIdx === i ? 'selected' : ''}`}
                  onClick={() => setHumanTokenIdx(i)}
                >
                  {t.emoji}
                </button>
              ))}
            </div>
          </div>

          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              padding: '4px 2px',
            }}
          >
            <span style={{ fontSize: 13, fontWeight: 700 }}>Số lượng Bot AI</span>
            <div style={{ display: 'flex', gap: 6 }}>
              {[1, 2, 3].map((n) => (
                <button
                  key={n}
                  type="button"
                  className={`btn btn-sm ${botCount === n ? 'btn-primary' : 'btn-light'}`}
                  onClick={() => setBotCount(n)}
                >
                  {n} Bot
                </button>
              ))}
            </div>
          </div>

          {Array.from({ length: botCount }).map((_, i) => {
            const token = PLAYER_TOKENS.filter((_, idx) => idx !== humanTokenIdx)[i];
            return (
              <div key={i} className="setup-player-row">
                <span style={{ fontSize: 18 }}>{token.emoji}</span>
                <span style={{ fontWeight: 700, fontSize: 13 }}>{DEFAULT_BOT_NAMES[i]}</span>
                <select
                  className="setup-input"
                  style={{ width: 130 }}
                  value={botDifficulties[i]}
                  onChange={(e) => {
                    const next = [...botDifficulties];
                    next[i] = e.target.value as AIDifficulty;
                    setBotDifficulties(next);
                  }}
                >
                  <option value="easy">Dễ</option>
                  <option value="medium">Trung bình</option>
                  <option value="hard">Khó</option>
                </select>
                <span
                  className="badge"
                  style={{ background: token.color, color: '#fff', padding: '3px 8px' }}
                >
                  AI
                </span>
              </div>
            );
          })}
        </div>

        <div className="setup-options">
          <label className="checkbox-label">
            <input
              type="checkbox"
              checked={options.freeParkingJackpot}
              onChange={(e) =>
                setOptions((o) => ({ ...o, freeParkingJackpot: e.target.checked }))
              }
            />
            Bãi Đỗ Xe Miễn Phí thu tiền thuế (Jackpot)
          </label>
          <label className="checkbox-label">
            <input
              type="checkbox"
              checked={options.quickStart}
              onChange={(e) => setOptions((o) => ({ ...o, quickStart: e.target.checked }))}
            />
            Chơi nhanh (chia sẵn 2 đất ngẫu nhiên)
          </label>
        </div>

        <div className="modal-actions">
          <button type="button" className="btn btn-primary" onClick={handleStart}>
            🎲 Bắt đầu ván mới
          </button>
          {hasSavedGame && (
            <>
              <button type="button" className="btn btn-emerald" onClick={onResume}>
                Tiếp tục ván cũ
              </button>
              <button type="button" className="btn btn-light" onClick={onClearSave}>
                Xóa bản lưu
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
