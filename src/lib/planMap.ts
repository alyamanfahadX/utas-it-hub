/**
 * Lays the study plan out like a wiring diagram. Semesters are columns, and every
 * prerequisite is a wire from one course to the next. Wires only run in the gaps between
 * courses, and each course has a lane of its own there, so two of them never share a line.
 */
export type PlanNode = { code: string; pre: string[] };
export type Rows = Map<string, number>;
export type Geometry = { col: number; gapX: number; row: number; gapY: number; width: number; rtl: boolean };
export type Wire = { from: string; to: string; d: string };

const ROWS = 6;

/** Picks a row for each course so that its wires stay short and cross as little as possible. */
export function placeRows(columns: PlanNode[][], stages: number[]): Rows {
  const rows: Rows = new Map();
  const size = Math.max(ROWS, ...columns.map((c) => c.length));
  const colOf = new Map(columns.flatMap((c, i) => c.map((n) => [n.code, i] as const)));
  const links = columns.flat().flatMap((n) => n.pre.filter((p) => colOf.has(p)).map((p) => [p, n.code] as const));

  const settle = (col: number) => {
    const nodes = columns[col];
    // Courses already placed that each one here is wired to.
    const near = nodes.map((n) => links.flatMap(([a, b]) => {
      const other = a === n.code ? b : b === n.code ? a : null;
      const row = other === null ? undefined : rows.get(other);
      return row === undefined || colOf.get(other!) === col ? [] : [{ row, col: colOf.get(other!)! }];
    }));
    let best = Infinity, pick: number[] = [];
    const taken = Array<boolean>(size).fill(false), now: number[] = [];
    const visit = (i: number, cost: number) => {
      if (cost >= best) return;
      if (i === nodes.length) { best = cost; pick = [...now]; return; }
      for (let r = 0; r < size; r++) {
        if (taken[r]) continue;
        let add = r * 0.12;
        for (const o of near[i]) {
          const far = Math.abs(o.row - r);
          add += far && 1 + far * 0.6;
          for (let j = 0; j < i; j++) for (const p of near[j]) if (p.col === o.col && (p.row - o.row) * (now[j] - r) < 0) add += 0.8;
        }
        taken[r] = true; now.push(r);
        visit(i + 1, cost + add);
        taken[r] = false; now.pop();
      }
    };
    visit(0, 0);
    nodes.forEach((n, i) => rows.set(n.code, pick[i]));
  };

  // One stage at a time, so a new major in years 3 and 4 leaves years 1 and 2 where they are.
  stages.forEach((from, s) => {
    const cols = columns.map((_, i) => i).slice(from, stages[s + 1] ?? columns.length);
    for (const c of [...cols, ...cols.slice(0, -1).reverse(), ...cols.slice(1)]) settle(c);
  });
  return rows;
}

type Run = { from: number; to: number };
/** Gives every source its own lane, and shares a lane between runs that never meet. */
function lanes(runs: Map<string, Run>) {
  const ends: number[] = [], lane = new Map<string, number>();
  for (const [code, run] of [...runs].sort((a, b) => a[1].from - b[1].from)) {
    let i = ends.findIndex((end) => end < run.from);
    if (i < 0) i = ends.length;
    ends[i] = run.to;
    lane.set(code, i);
  }
  return { lane, count: ends.length };
}

export function drawWires(columns: PlanNode[][], rows: Rows, g: Geometry): Wire[] {
  const spot = new Map(columns.flatMap((c, col) => c.map((n) => [n.code, { col, row: rows.get(n.code)! }] as const)));
  const busy = new Set([...spot.values()].map((s) => `${s.col}:${s.row}`));
  const size = Math.max(...rows.values()) + 1;
  const free = (row: number, from: number, to: number) => { for (let c = from; c <= to; c++) if (busy.has(`${c}:${row}`)) return false; return true; };

  // Runs are measured in rows (down a gutter) or in columns (along a channel between two rows).
  const gutters = columns.map(() => new Map<string, Run>());
  const channels = Array.from({ length: size + 1 }, () => new Map<string, Run>());
  const claim = (m: Map<string, Run>, code: string, a: number, b: number) => {
    const r = m.get(code), from = Math.min(a, b), to = Math.max(a, b);
    m.set(code, r ? { from: Math.min(r.from, from), to: Math.max(r.to, to) } : { from, to });
  };

  const links = columns.flat().flatMap((n) => n.pre.filter((p) => spot.has(p)).map((p) => {
    const a = spot.get(p)!, b = spot.get(n.code)!;
    const link = { from: p, to: n.code, a, b, bend: -1, channel: -1 };
    if (a.col === b.col) { link.bend = a.col; claim(gutters[a.col], p, a.row + 0.5, b.row + 0.5); return link; }
    if (a.row === b.row && free(a.row, a.col + 1, b.col - 1)) return link;
    for (let c = a.col; c < b.col && link.bend < 0; c++) if (free(a.row, a.col + 1, c) && free(b.row, c + 1, b.col - 1)) link.bend = c;
    if (link.bend >= 0) { claim(gutters[link.bend], p, a.row + 0.5, b.row + 0.5); return link; }
    let best = Infinity;
    for (let k = 1; k <= size; k++) {
      const cost = Math.abs(k - a.row - 0.5) + Math.abs(k - b.row - 0.5) + (channels[k].has(p) ? -0.3 : 0) + channels[k].size * 0.05;
      if (cost < best) { best = cost; link.channel = k; }
    }
    claim(gutters[a.col], p, a.row + 0.5, link.channel);
    claim(gutters[b.col - 1], p, link.channel, b.row + 0.5);
    claim(channels[link.channel], p, a.col, b.col - 1);
    return link;
  }));

  const down = gutters.map(lanes), along = channels.map(lanes);
  const spread = (i: number, n: number, room: number) => (i - (n - 1) / 2) * Math.min(5, (room - 8) / Math.max(1, n - 1));
  const start = (c: number) => c * (g.col + g.gapX), top = (r: number) => r * (g.row + g.gapY);
  const gutterX = (c: number, code: string) => start(c) + g.col + g.gapX / 2 + spread(down[c].lane.get(code)!, down[c].count, g.gapX);
  const channelY = (k: number, code: string) => top(k) - g.gapY / 2 + spread(along[k].lane.get(code)!, along[k].count, g.gapY + 4);
  const straight = (l: (typeof links)[number]) => l.bend < 0 && l.channel < 0;
  // Where one course's wire leaves and its neighbour's arrives on the same row, keep the two apart.
  const leaves = new Set(links.filter((l) => !straight(l)).map((l) => `${l.a.col}:${l.a.row}`));
  const arrives = new Set(links.filter((l) => !straight(l) && l.a.col !== l.b.col).map((l) => `${l.b.col}:${l.b.row}`));
  const outY = (s: { col: number; row: number }) => top(s.row) + g.row / 2 + (arrives.has(`${s.col + 1}:${s.row}`) ? 7 : 0);
  const inY = (s: { col: number; row: number }) => top(s.row) + g.row / 2 - (leaves.has(`${s.col - 1}:${s.row}`) ? 7 : 0);

  return links.map((l) => {
    const x1 = start(l.a.col) + g.col, x2 = l.a.col === l.b.col ? x1 : start(l.b.col);
    const mid = top(l.a.row) + g.row / 2;
    let points: [number, number][];
    if (straight(l)) points = [[x1, mid], [x2, mid]];
    else {
      const y1 = outY(l.a), y2 = inY(l.b);
      if (l.bend >= 0) { const x = gutterX(l.bend, l.from); points = [[x1, y1], [x, y1], [x, y2], [x2, y2]]; }
      else {
        const xa = gutterX(l.a.col, l.from), xb = gutterX(l.b.col - 1, l.from), y = channelY(l.channel, l.from);
        points = [[x1, y1], [xa, y1], [xa, y], [xb, y], [xb, y2], [x2, y2]];
      }
    }
    return { from: l.from, to: l.to, d: rounded(points.map(([x, y]) => [g.rtl ? g.width - x : x, y])) };
  });
}

/** A path through the points with its corners rounded off. */
function rounded(p: [number, number][]) {
  const n = (v: number) => Math.round(v * 10) / 10;
  let d = `M${n(p[0][0])} ${n(p[0][1])}`;
  for (let i = 1; i < p.length - 1; i++) {
    const [[x0, y0], [x, y], [x2, y2]] = [p[i - 1], p[i], p[i + 1]];
    const a = Math.hypot(x - x0, y - y0), b = Math.hypot(x2 - x, y2 - y), r = Math.min(6, a / 2, b / 2);
    if (r < 0.5) { d += `L${n(x)} ${n(y)}`; continue; }
    d += `L${n(x - ((x - x0) / a) * r)} ${n(y - ((y - y0) / a) * r)}Q${n(x)} ${n(y)} ${n(x + ((x2 - x) / b) * r)} ${n(y + ((y2 - y) / b) * r)}`;
  }
  return `${d}L${n(p.at(-1)![0])} ${n(p.at(-1)![1])}`;
}
