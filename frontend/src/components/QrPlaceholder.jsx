// A drawn QR-style pattern. Placeholder until each host gets a real, scannable code.
function buildCells() {
  const N = 21;
  const finder = (r, c, r0, c0) => {
    const y = r - r0;
    const x = c - c0;
    if (y < 0 || x < 0 || y > 6 || x > 6) return null;
    const edge = y === 0 || y === 6 || x === 0 || x === 6;
    const core = y >= 2 && y <= 4 && x >= 2 && x <= 4;
    return edge || core;
  };
  const cells = [];
  for (let r = 0; r < N; r++) {
    for (let c = 0; c < N; c++) {
      let on = finder(r, c, 0, 0) ?? finder(r, c, 0, 14) ?? finder(r, c, 14, 0);
      if (on === null) {
        const nearFinder = (r < 8 && c < 8) || (r < 8 && c > 12) || (r > 12 && c < 8);
        on = nearFinder ? false : (r * 7 + c * 13 + r * c) % 5 < 2;
      }
      cells.push(on);
    }
  }
  return cells;
}

const CELLS = buildCells();

export default function QrPlaceholder() {
  return (
    <div className="qr-grid" role="img" aria-label="Payment QR code">
      {CELLS.map((on, i) => (
        <div key={i} style={{ background: on ? "#1F1F1F" : "transparent" }} />
      ))}
    </div>
  );
}