import { HALF, PITCH, clearPath, type City } from './city';
import { dist, type V3 } from './math';
import { crossesBoard, type Board } from './tour';

interface Node { p: V3; /** Shortest clear trip from here to the goal. */ cost: number }

const lines: number[] = [];
for (let i = -HALF - 1; i <= HALF; i++) lines.push((i + 0.5) * PITCH);
// Billboards stand on both sides of the boulevard, so north-south traffic there keeps to the middle.
const avenues = lines.filter((x) => Math.abs(x) > PITCH);
avenues.splice(avenues.length / 2, 0, 0);

/** Height of the street-level map, under every bridge. */
const LOW = 20;

/** The last street map worked out, kept while the goal stays the same. */
let memo: { city: City; boards: Board[]; key: string; nodes: Node[] } | null = null;

/** Every street crossing, with its shortest clear trip to the goal (Dijkstra from the goal outward). */
function street(city: City, boards: Board[], goal: V3): Node[] {
  const key = `${goal.x.toFixed(1)},${goal.y.toFixed(1)},${goal.z.toFixed(1)}`;
  if (memo && memo.city === city && memo.boards === boards && memo.key === key) return memo.nodes;
  // More room than the car asks for in flight: a line that only just fits from the crossing itself
  // is lost a few metres to the side, and the car would fly to and fro between two crossings.
  const clear = (a: V3, b: V3) => clearPath(city, a, b, 8) && !crossesBoard(boards, a, b);
  const nodes: Node[] = [];
  // A high goal also gets a map of the street below: under a roof the only way up is to drive out first
  const levels = goal.y > LOW * 2 ? [goal.y, LOW] : [goal.y];
  for (const y of levels) for (const x of avenues) for (const z of lines) nodes.push({ p: { x, y, z }, cost: Infinity });
  for (const n of nodes) { const d = dist(n.p, goal); if (d < 260 && clear(n.p, goal)) n.cost = d; }
  const H = lines.length, F = avenues.length * H, done = new Set<number>();
  for (;;) {
    let at = -1;
    nodes.forEach((n, i) => { if (!done.has(i) && n.cost < Infinity && (at < 0 || n.cost < nodes[at].cost)) at = i; });
    if (at < 0) break;
    done.add(at);
    const row = at % H, col = Math.floor((at % F) / H), links = [at - F, at + F];
    if (col > 0) links.push(at - H);
    if (col < avenues.length - 1) links.push(at + H);
    if (row > 0) links.push(at - 1);
    if (row < H - 1) links.push(at + 1);
    for (const i of links) {
      if (i < 0 || i >= nodes.length || done.has(i)) continue;
      // A small charge per crossing: fewer, longer legs are smoother
      const cost = nodes[at].cost + dist(nodes[at].p, nodes[i].p) + 4;
      if (cost < nodes[i].cost && clear(nodes[at].p, nodes[i].p)) nodes[i].cost = cost;
    }
  }
  memo = { city, boards, key, nodes };
  return nodes;
}

/** Next point to fly toward: the goal when the way is clear, otherwise the best crossing in reach. */
export function nextWaypoint(city: City, boards: Board[], from: V3, goal: V3): V3 {
  const clear = (a: V3, b: V3) => clearPath(city, a, b, 5) && !crossesBoard(boards, a, b);
  if (clear(from, goal)) return goal;
  const open = street(city, boards, goal)
    .map((n) => ({ p: n.p, reach: dist(n.p, from), cost: n.cost }))
    .filter((n) => n.reach > 14 && n.cost < Infinity)
    .sort((a, b) => a.cost + a.reach - b.cost - b.reach || b.reach - a.reach);
  for (const n of open) if (clear(from, n.p)) return n.p;
  // Leaning on a wall: accept a tighter line, or the wide check would never let go of it.
  for (const n of open) if (clearPath(city, from, n.p, 1.5) && !crossesBoard(boards, from, n.p)) return n.p;
  // Boxed in: climb.
  return { x: from.x, y: from.y + 60, z: from.z };
}
