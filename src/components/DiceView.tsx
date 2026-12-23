interface DiceViewProps {
  dice: [number, number];
  rolling?: boolean;
  showDoublesBadge?: boolean;
}

const PIP_MAP: Record<number, number[]> = {
  1: [4],
  2: [0, 8],
  3: [0, 4, 8],
  4: [0, 2, 6, 8],
  5: [0, 2, 4, 6, 8],
  6: [0, 2, 3, 5, 6, 8],
};

/** Exact cube rotation to bring face N to the front */
const FACE_ROTATION: Record<number, string> = {
  1: 'rotateX(0deg) rotateY(0deg)',
  2: 'rotateX(-90deg) rotateY(0deg)',
  3: 'rotateX(0deg) rotateY(-90deg)',
  4: 'rotateX(0deg) rotateY(90deg)',
  5: 'rotateX(90deg) rotateY(0deg)',
  6: 'rotateX(0deg) rotateY(180deg)',
};

function DieFace({ value }: { value: number }) {
  const pips = PIP_MAP[value] ?? [4];
  const isRed = value === 1 || value === 4;
  return (
    <div className={`die-3d-face face-${value}`}>
      {Array.from({ length: 9 }).map((_, idx) => (
        <div key={idx} style={{ display: 'grid', placeItems: 'center' }}>
          {pips.includes(idx) && <span className={`die-pip ${isRed ? 'red' : ''}`} />}
        </div>
      ))}
    </div>
  );
}

function CubeDie({
  value,
  rolling,
  doubles,
}: {
  value: number;
  rolling?: boolean;
  doubles?: boolean;
}) {
  return (
    <div className={`die-3d-stage ${doubles ? 'doubles' : ''}`}>
      <div
        className={`die-3d-cube ${rolling ? 'rolling' : ''}`}
        style={{ transform: FACE_ROTATION[value] ?? FACE_ROTATION[1] }}
      >
        {[1, 2, 3, 4, 5, 6].map((face) => (
          <DieFace key={face} value={face} />
        ))}
      </div>
    </div>
  );
}

export function DiceView({ dice, rolling, showDoublesBadge }: DiceViewProps) {
  const isDoubles = dice[0] === dice[1] && !!showDoublesBadge;

  return (
    <div className="dice-scene-wrap">
      <div className="dice-3d-row" aria-label={`Xúc xắc ${dice[0]} và ${dice[1]}`}>
        <CubeDie value={dice[0]} rolling={rolling} doubles={isDoubles} />
        <CubeDie value={dice[1]} rolling={rolling} doubles={isDoubles} />
      </div>
      {isDoubles && !rolling && <span className="doubles-badge">✨ SỐ ĐÔI!</span>}
    </div>
  );
}
