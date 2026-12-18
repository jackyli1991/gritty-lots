/** 二维坐标点 */
export interface RoutePoint {
  x: number;
  y: number;
}

/** 障碍矩形（节点包围盒） */
export interface RouteRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

// 连线与节点之间保持的安全间距，同时作为连线进出节点的水平引导长度
const CLEARANCE = 16;
// 每次拐弯的额外代价，用于减少不必要的折线
const BEND_COST = 120;
// 拐角圆角半径
const CORNER_RADIUS = 8;

/**
 * 计算绕开所有节点的正交连线路径
 * 以节点包围盒外扩 CLEARANCE 作为障碍，在障碍边界构成的可见网格上寻路，拐角处做圆角处理
 * @param source 起点坐标（source handle）
 * @param target 终点坐标（target handle）
 * @param obstacles 需要避开的节点包围盒
 * @returns SVG path 的 d 属性
 */
export function computeAvoidingPath(
  source: RoutePoint,
  target: RoutePoint,
  obstacles: RouteRect[]
): string {
  // 起点 / 终点先水平引出 CLEARANCE，保证连线垂直于节点边框进出，不会压住节点
  const start: RoutePoint = { x: source.x + CLEARANCE, y: source.y };
  const end: RoutePoint = { x: target.x - CLEARANCE, y: target.y };

  const rects: RouteRect[] = obstacles
    .filter((rect) => rect.width > 0 && rect.height > 0)
    .map((rect) => ({
      x: rect.x - CLEARANCE,
      y: rect.y - CLEARANCE,
      width: rect.width + CLEARANCE * 2,
      height: rect.height + CLEARANCE * 2,
    }));

  const xs = toSortedUnique([
    start.x,
    end.x,
    ...rects.flatMap((rect) => [rect.x, rect.x + rect.width]),
  ]);
  const ys = toSortedUnique([
    start.y,
    end.y,
    ...rects.flatMap((rect) => [rect.y, rect.y + rect.height]),
  ]);

  const startCol = xs.indexOf(start.x);
  const startRow = ys.indexOf(start.y);
  const endCol = xs.indexOf(end.x);
  const endRow = ys.indexOf(end.y);

  const points = findRoute({
    xs,
    ys,
    rects,
    startCol,
    startRow,
    endCol,
    endRow,
  });

  // 寻路失败时退化为简单的三段折线，保证连线始终可见
  const route = points ?? [start, { x: start.x, y: end.y }, end];

  return toRoundedPath(simplifyPoints([source, ...route, target]));
}

/** 可见网格寻路参数 */
interface FindRouteOptions {
  xs: number[];
  ys: number[];
  rects: RouteRect[];
  startCol: number;
  startRow: number;
  endCol: number;
  endRow: number;
}

/**
 * 在障碍边界构成的网格上做最小代价寻路
 * 状态由网格点与进入方向组成，转弯会追加额外代价
 * @returns 网格折线拐点，无法连通时返回 null
 */
function findRoute(options: FindRouteOptions): RoutePoint[] | null {
  const { xs, ys, rects, startCol, startRow, endCol, endRow } = options;
  if (startCol < 0 || startRow < 0 || endCol < 0 || endRow < 0) return null;

  const cols = xs.length;
  const rows = ys.length;
  const xIndex = new Map(xs.map((value, index) => [value, index]));
  const yIndex = new Map(ys.map((value, index) => [value, index]));

  // hBlocked[row][col]：横向线段 (col, row) → (col + 1, row) 是否穿过障碍
  const hBlocked = Array.from({ length: rows }, () => new Uint8Array(Math.max(cols - 1, 0)));
  // vBlocked[col][row]：纵向线段 (col, row) → (col, row + 1) 是否穿过障碍
  const vBlocked = Array.from({ length: cols }, () => new Uint8Array(Math.max(rows - 1, 0)));

  for (const rect of rects) {
    const left = xIndex.get(rect.x);
    const right = xIndex.get(rect.x + rect.width);
    const top = yIndex.get(rect.y);
    const bottom = yIndex.get(rect.y + rect.height);
    if (left === undefined || right === undefined || top === undefined || bottom === undefined) {
      continue;
    }
    // 只有矩形内部的网格线被遮挡，贴着矩形边界的网格线仍可通行
    for (let row = top + 1; row < bottom; row += 1) hBlocked[row].fill(1, left, right);
    for (let col = left + 1; col < right; col += 1) vBlocked[col].fill(1, top, bottom);
  }

  // 状态：网格点索引 * 2 + 方向（0 水平，1 垂直）
  const stateCount = cols * rows * 2;
  const distances = new Float64Array(stateCount).fill(Number.POSITIVE_INFINITY);
  const previous = new Int32Array(stateCount).fill(-1);
  const heap = new MinHeap();

  for (const direction of [0, 1]) {
    const state = toState(startCol, startRow, direction);
    distances[state] = 0;
    heap.push(state, 0);
  }

  let goalState = -1;
  while (heap.size) {
    const { id, cost } = heap.pop();
    if (cost > distances[id]) continue;
    const col = Math.floor(id / 2) % cols;
    const row = Math.floor(Math.floor(id / 2) / cols);
    const direction = id % 2;

    if (col === endCol && row === endRow) {
      goalState = id;
      break;
    }

    // 横向移动
    for (const nextCol of [col - 1, col + 1]) {
      if (nextCol < 0 || nextCol >= cols) continue;
      if (hBlocked[row][Math.min(col, nextCol)]) continue;
      const next = toState(nextCol, row, 0);
      const nextCost = cost + Math.abs(xs[nextCol] - xs[col]) + (direction === 1 ? BEND_COST : 0);
      if (nextCost >= distances[next]) continue;
      distances[next] = nextCost;
      previous[next] = id;
      heap.push(next, nextCost);
    }

    // 纵向移动
    for (const nextRow of [row - 1, row + 1]) {
      if (nextRow < 0 || nextRow >= rows) continue;
      if (vBlocked[col][Math.min(row, nextRow)]) continue;
      const next = toState(col, nextRow, 1);
      const nextCost = cost + Math.abs(ys[nextRow] - ys[row]) + (direction === 0 ? BEND_COST : 0);
      if (nextCost >= distances[next]) continue;
      distances[next] = nextCost;
      previous[next] = id;
      heap.push(next, nextCost);
    }
  }

  if (goalState < 0) return null;

  const points: RoutePoint[] = [];
  for (let cursor = goalState; cursor !== -1; cursor = previous[cursor]) {
    const col = Math.floor(cursor / 2) % cols;
    const row = Math.floor(Math.floor(cursor / 2) / cols);
    points.push({ x: xs[col], y: ys[row] });
  }
  return points.toReversed();

  /** 网格点 + 方向 → 状态索引 */
  function toState(col: number, row: number, direction: number): number {
    return (row * cols + col) * 2 + direction;
  }
}

/** 折线转 SVG path，拐角处以二次贝塞尔做圆角 */
function toRoundedPath(points: RoutePoint[]): string {
  if (points.length < 2) return '';

  let path = `M ${points[0].x} ${points[0].y}`;
  for (let index = 1; index < points.length - 1; index += 1) {
    const previousPoint = points[index - 1];
    const currentPoint = points[index];
    const nextPoint = points[index + 1];
    const inLength = Math.hypot(currentPoint.x - previousPoint.x, currentPoint.y - previousPoint.y);
    const outLength = Math.hypot(nextPoint.x - currentPoint.x, nextPoint.y - currentPoint.y);
    const radius = Math.min(CORNER_RADIUS, inLength / 2, outLength / 2);
    if (!radius) {
      path += ` L ${currentPoint.x} ${currentPoint.y}`;
      continue;
    }
    const enterX = currentPoint.x - ((currentPoint.x - previousPoint.x) / inLength) * radius;
    const enterY = currentPoint.y - ((currentPoint.y - previousPoint.y) / inLength) * radius;
    const exitX = currentPoint.x + ((nextPoint.x - currentPoint.x) / outLength) * radius;
    const exitY = currentPoint.y + ((nextPoint.y - currentPoint.y) / outLength) * radius;
    path += ` L ${enterX} ${enterY} Q ${currentPoint.x} ${currentPoint.y} ${exitX} ${exitY}`;
  }

  const lastPoint = points[points.length - 1];
  return `${path} L ${lastPoint.x} ${lastPoint.y}`;
}

/** 去掉重复点与共线的中间点，避免生成多余的圆角指令 */
function simplifyPoints(points: RoutePoint[]): RoutePoint[] {
  const result: RoutePoint[] = [];
  for (const point of points) {
    const last = result.at(-1);
    if (!last) {
      result.push(point);
      continue;
    }
    if (last.x === point.x && last.y === point.y) continue;

    const previous = result.at(-2);
    if (previous) {
      const sameColumn = previous.x === last.x && last.x === point.x;
      const sameRow = previous.y === last.y && last.y === point.y;
      if (sameColumn || sameRow) result.pop();
    }
    result.push(point);
  }
  return result;
}

/** 去重并升序排列 */
function toSortedUnique(values: number[]): number[] {
  return [...new Set(values)].toSorted((a, b) => a - b);
}

/** 简易二叉最小堆，用于寻路的优先队列 */
class MinHeap {
  private heapIds: number[] = [];
  private heapCosts: number[] = [];

  get size(): number {
    return this.heapIds.length;
  }

  push(id: number, cost: number): void {
    this.heapIds.push(id);
    this.heapCosts.push(cost);
    let current = this.heapIds.length - 1;
    while (current > 0) {
      const parent = Math.floor((current - 1) / 2);
      if (this.heapCosts[parent] <= this.heapCosts[current]) break;
      this.swap(current, parent);
      current = parent;
    }
  }

  pop(): { id: number; cost: number } {
    const id = this.heapIds[0];
    const cost = this.heapCosts[0];
    const lastId = this.heapIds.pop() as number;
    const lastCost = this.heapCosts.pop() as number;

    if (this.heapIds.length) {
      this.heapIds[0] = lastId;
      this.heapCosts[0] = lastCost;
      let current = 0;
      while (true) {
        const left = current * 2 + 1;
        const right = left + 1;
        let smallest = current;
        if (left < this.heapIds.length && this.heapCosts[left] < this.heapCosts[smallest]) {
          smallest = left;
        }
        if (right < this.heapIds.length && this.heapCosts[right] < this.heapCosts[smallest]) {
          smallest = right;
        }
        if (smallest === current) break;
        this.swap(current, smallest);
        current = smallest;
      }
    }

    return { id, cost };
  }

  private swap(first: number, second: number): void {
    [this.heapIds[first], this.heapIds[second]] = [this.heapIds[second], this.heapIds[first]];
    [this.heapCosts[first], this.heapCosts[second]] = [
      this.heapCosts[second],
      this.heapCosts[first],
    ];
  }
}
