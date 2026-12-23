import type { GameLogEntry } from '../types/game';

interface GameLogProps {
  logs: GameLogEntry[];
}

export function GameLog({ logs }: GameLogProps) {
  return (
    <div className="panel">
      <div className="panel-title">
        <span>Nhật ký trận đấu</span>
        <span>{logs.length} sự kiện</span>
      </div>
      <div className="log-list">
        {logs.length === 0 ? (
          <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
            Chưa có diễn biến nào.
          </div>
        ) : (
          logs.map((entry) => (
            <div key={entry.id} className={`log-item ${entry.kind}`}>
              <span className="log-turn">[V{entry.turn}]</span>
              {entry.text}
            </div>
          ))
        )}
      </div>
    </div>
  );
}
