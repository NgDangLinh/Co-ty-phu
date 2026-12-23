import { BOARD_TILES, isOwnableTile } from '../data/board';
import {
  canBuildHouse,
  canMortgage,
  canSellHouse,
  canUnmortgage,
  getUnmortgageCost,
} from '../engine/rules';
import { GROUP_COLORS, GROUP_LABELS, type GameState } from '../types/game';
import { formatMoney, formatMoneyFull } from '../utils/format';

interface TileDetailModalProps {
  tileIndex: number;
  state: GameState;
  humanPlayerId: string;
  onBuild: (tileIndex: number) => void;
  onSell: (tileIndex: number) => void;
  onMortgage: (tileIndex: number) => void;
  onUnmortgage: (tileIndex: number) => void;
  onClose: () => void;
}

export function TileDetailModal({
  tileIndex,
  state,
  humanPlayerId,
  onBuild,
  onSell,
  onMortgage,
  onUnmortgage,
  onClose,
}: TileDetailModalProps) {
  const tile = BOARD_TILES[tileIndex];
  const prop = state.properties[tileIndex];
  const owner = prop?.ownerId ? state.players.find((p) => p.id === prop.ownerId) : undefined;
  const isMine = owner?.id === humanPlayerId;

  const buildCheck = isMine ? canBuildHouse(state, humanPlayerId, tileIndex) : { ok: false };
  const sellCheck = isMine ? canSellHouse(state, humanPlayerId, tileIndex) : { ok: false };
  const mortCheck = isMine ? canMortgage(state, humanPlayerId, tileIndex) : { ok: false };
  const unmortCheck = isMine ? canUnmortgage(state, humanPlayerId, tileIndex) : { ok: false };

  const bannerColor =
    tile.type === 'property'
      ? GROUP_COLORS[tile.color]
      : tile.type === 'railroad'
      ? '#334155'
      : tile.type === 'utility'
      ? '#0284c7'
      : '#2f5446';

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="deed-banner" style={{ background: bannerColor }}>
          <div style={{ fontSize: 11, opacity: 0.9, textTransform: 'uppercase', fontWeight: 700 }}>
            {tile.type === 'property'
              ? `Nhóm ${GROUP_LABELS[tile.color]}`
              : tile.type === 'railroad'
              ? 'Ga Tàu / Cảng'
              : tile.type === 'utility'
              ? 'Công ty Tiện ích'
              : 'Ô đặc biệt'}
          </div>
          <h3>{tile.name}</h3>
        </div>

        {isOwnableTile(tile) ? (
          <>
            <table className="deed-table">
              <tbody>
                <tr>
                  <td>Giá mua</td>
                  <td>
                    {formatMoney(tile.price)}{' '}
                    <span style={{ fontSize: 11, color: '#6b7280', fontWeight: 500 }}>
                      ({formatMoneyFull(tile.price)})
                    </span>
                  </td>
                </tr>
                <tr>
                  <td>Chủ sở hữu</td>
                  <td>
                    {owner ? (
                      <span style={{ color: owner.token.color }}>
                        {owner.token.emoji} {owner.name}
                      </span>
                    ) : (
                      'Chưa có chủ'
                    )}
                  </td>
                </tr>
                <tr>
                  <td>Giá trị thế chấp</td>
                  <td>{formatMoney(tile.mortgage)}</td>
                </tr>
                <tr>
                  <td>Chi phí chuộc lại (+10%)</td>
                  <td>{formatMoney(getUnmortgageCost(tileIndex))}</td>
                </tr>
              </tbody>
            </table>

            {tile.type === 'property' && (
              <table className="deed-table">
                <tbody>
                  <tr className={prop?.houses === 0 && !prop?.mortgaged ? 'highlight' : ''}>
                    <td>Thuê đất trống (đủ bộ ×2)</td>
                    <td>
                      {formatMoney(tile.rent[0])} / {formatMoney(tile.rent[0] * 2)}
                    </td>
                  </tr>
                  <tr className={prop?.houses === 1 ? 'highlight' : ''}>
                    <td>1 nhà</td>
                    <td>{formatMoney(tile.rent[1])}</td>
                  </tr>
                  <tr className={prop?.houses === 2 ? 'highlight' : ''}>
                    <td>2 nhà</td>
                    <td>{formatMoney(tile.rent[2])}</td>
                  </tr>
                  <tr className={prop?.houses === 3 ? 'highlight' : ''}>
                    <td>3 nhà</td>
                    <td>{formatMoney(tile.rent[3])}</td>
                  </tr>
                  <tr className={prop?.houses === 4 ? 'highlight' : ''}>
                    <td>4 nhà</td>
                    <td>{formatMoney(tile.rent[4])}</td>
                  </tr>
                  <tr className={prop?.houses === 5 ? 'highlight' : ''}>
                    <td>Khách sạn</td>
                    <td>{formatMoney(tile.rent[5])}</td>
                  </tr>
                  <tr>
                    <td>Giá xây mỗi nhà / khách sạn</td>
                    <td>{formatMoney(tile.houseCost)}</td>
                  </tr>
                </tbody>
              </table>
            )}

            {tile.type === 'railroad' && (
              <table className="deed-table">
                <tbody>
                  {[1, 2, 3, 4].map((cnt) => (
                    <tr key={cnt}>
                      <td>Sở hữu {cnt} ga/cảng</td>
                      <td>{formatMoney(tile.rent[cnt - 1])}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}

            {tile.type === 'utility' && (
              <table className="deed-table">
                <tbody>
                  <tr>
                    <td>Sở hữu 1 công ty</td>
                    <td>4× tổng xúc xắc (×100K)</td>
                  </tr>
                  <tr>
                    <td>Sở hữu cả 2 công ty</td>
                    <td>10× tổng xúc xắc (×100K)</td>
                  </tr>
                </tbody>
              </table>
            )}

            {isMine && (
              <>
                <div className="modal-actions">
                  {tile.type === 'property' && (
                    <>
                      <button
                        type="button"
                        className="btn btn-emerald btn-sm"
                        disabled={!buildCheck.ok}
                        onClick={() => onBuild(tileIndex)}
                        title={buildCheck.reason}
                      >
                        + Xây nhà ({formatMoney(tile.houseCost)})
                      </button>
                      <button
                        type="button"
                        className="btn btn-primary btn-sm"
                        disabled={!sellCheck.ok}
                        onClick={() => onSell(tileIndex)}
                        title={sellCheck.reason}
                      >
                        - Bán nhà (+{formatMoney(Math.floor(tile.houseCost / 2))})
                      </button>
                    </>
                  )}
                  {prop?.mortgaged ? (
                    <button
                      type="button"
                      className="btn btn-blue btn-sm"
                      disabled={!unmortCheck.ok}
                      onClick={() => onUnmortgage(tileIndex)}
                    >
                      Chuộc lại (-{formatMoney(getUnmortgageCost(tileIndex))})
                    </button>
                  ) : (
                    <button
                      type="button"
                      className="btn btn-danger btn-sm"
                      disabled={!mortCheck.ok}
                      onClick={() => onMortgage(tileIndex)}
                    >
                      Thế chấp (+{formatMoney(tile.mortgage)})
                    </button>
                  )}
                </div>
                {tile.type === 'property' && !buildCheck.ok && buildCheck.reason && (
                  <p className="hint-text">ℹ️ {buildCheck.reason}</p>
                )}
              </>
            )}
          </>
        ) : (
          <p style={{ fontSize: 13, lineHeight: 1.5, color: '#374151' }}>
            {tile.type === 'go' && 'Mỗi lần đi qua hoặc dừng tại đây, bạn nhận lương 20Tr từ Ngân hàng.'}
            {tile.type === 'jail' && 'Bạn chỉ ghé thăm nếu không bị bắt vào Tù. Trong Tù có thể tung số đôi, nộp phạt 5Tr hoặc dùng thẻ Thoát Tù.'}
            {tile.type === 'freeParking' &&
              (state.options.freeParkingJackpot
                ? `Quỹ tiền thuế hiện tại là ${formatMoney(state.freeParkingPool)}. Người dừng vào sẽ nhận trọn!`
                : 'Khu vực nghỉ ngơi miễn phí, không thu/chi phí.')}
            {tile.type === 'goToJail' && 'Đi thẳng vào Tù, không đi qua ô Bắt Đầu và không nhận 20Tr.'}
            {tile.type === 'tax' && `Nộp khoản thuế ${formatMoney(tile.amount)} cho Ngân hàng.`}
            {tile.type === 'chance' && 'Rút 1 thẻ Cơ Hội ngẫu nhiên.'}
            {tile.type === 'community' && 'Rút 1 thẻ Khí Vận ngẫu nhiên.'}
          </p>
        )}

        <div className="modal-actions">
          <button type="button" className="btn btn-light" onClick={onClose}>
            Đóng
          </button>
        </div>
      </div>
    </div>
  );
}
