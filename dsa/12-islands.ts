// 執行：node dsa/12-islands.ts
// 題目 12｜數島嶼（Graph・格子）　難度 ★★
// 答案沒有放在檔案裡 —— 寫完（或卡住）再叫我批改 / 提示。
//
// 地圖是一個字串陣列，'#' 是陸地、'.' 是海。
// 上下左右相連的陸地算同一座島（斜角不算）。
//
//              欄 01234
//   第 0 列      '##..#'
//   第 1 列      '#...#'
//   第 2 列      '..#..'
//
//   這張圖有 3 座島：左上（3 格）、右邊（2 格）、中下（1 格）
//
// 格子用 [列, 欄] 表示，grid[列][欄] 就是那一格。上圖的 grid[0][1] 是 '#'。
//
// 跟上一題（朋友圈）的差別只有一個：沒有人給你 pairs。
// 「誰跟誰相連」要自己從座標算：
//
//                 [r-1, c]
//        [r, c-1]  [r, c]  [r, c+1]
//                 [r+1, c]
//
// 三個函式，一步接一步。每做完一步就可以跑一次看分數：
//
//   第 1 步  neighbors(grid, r, c)：回傳 [r, c] 上下左右的「陸地」格子（順序不拘）
//     超出地圖的不算、海不算
//     neighbors(grid, 0, 0) → [[1, 0], [0, 1]]
//
//   第 2 步  islandOf(grid, r, c)：回傳 [r, c] 那座島的所有格子（含自己，順序不拘）
//     islandOf(grid, 0, 1) → [[0, 1], [0, 0], [1, 0]]
//     起點是海 → []
//
//   第 3 步  countIslands(grid)：總共有幾座島
//     上面的例子 → 3
//
// 想法：
//   第 1 步  把四個方向的座標列出來跑迴圈，每一個先確認沒超出地圖、再看是不是 '#'。
//   第 2 步  跟 11 的 circleOf 同一套（queue + seen），「他的朋友們」改成呼叫 neighbors。
//   第 3 步  跟 11 的 countCircles 同一套，「名單」改成地圖上的每一格陸地。
//
// 會用到的語法：
//   grid.length       有幾列
//   grid[0].length    有幾欄
//   for (let r = 0; r < grid.length; r++) { ... }     裡面再包一層跑欄
//
//   ⚠ Set 遇到陣列，比的是「是不是同一個陣列」，不是比內容：
//       const seen = new Set()
//       seen.add([0, 1])
//       seen.has([0, 1])          // false
//     所以座標要先變成字串再記：
//       seen.add(`${r},${c}`)
//       seen.has(`${r},${c}`)     // true
//
// 如果跑了卻一直不結束（按 Ctrl+C），多半是走過的格子沒記到，在原地繞圈。
import { eq, summary, test } from './_test.ts'

export type Cell = [row: number, col: number]

// ---------- 你的實作 ----------
export function neighbors(grid: string[], r: number, c: number): Cell[] {
  let directions = [[-1, 0], [0, -1], [1, 0], [0, 1]]
  const coordinate: Cell[] = []
  for (const [dr, dc] of directions) {
    const [nr, nc] = [r + dr, c + dc]
    if (nr < 0 || nc < 0 || nr >= grid.length || nc >= grid[0].length) continue
    if (grid[nr][nc] === '#'){
      coordinate.push([nr, nc])
    }
  }
  return coordinate
}

export function islandOf(grid: string[], r: number, c: number): Cell[] {
  if (grid[r][c] !== '#') return []
  const queue: Cell[] = [[r, c]]
  const seen= new Set<string>([])
  const res: Cell[] = []
  while (queue.length) {
    const [nr, nc] = queue.shift()!
    seen.add(`${nr},${nc}`)
    res.push([nr, nc])
    const islands = neighbors(grid, nr, nc)
    for (const island of islands) {
      const key = `${island[0]},${island[1]}`
      if (seen.has(key)) continue
      seen.add(key) 
      queue.push(island)
    }
  }

  return Array.from(res)
}

export function countIslands(grid: string[]): number {
  const seen = new Set<string>([])
  let count = 0
  for (let r = 0; r < grid.length; r++) {
    for (let c = 0; c < grid[0].length; c++) {
      if (seen.has(`${r},${c}`)) continue
      const islands = islandOf(grid, r, c)
      if(islands.length) count+=1
      for (const island of islands) {
        seen.add(`${island[0]},${island[1]}`)
      }
    }
  }
  return count
}

// ---------- 測試（不要改） ----------
const grid = [
  '##..#',
  '#...#',
  '..#..',
]

const block = [
  '###',
  '###',
  '###',
]

const snake = [
  '###',
  '..#',
  '###',
  '#..',
  '###',
]

/** 格子轉成字串再排序，比對時就不在意順序 */
const sorted = (cells: Cell[]) => cells.map(([r, c]) => `${r},${c}`).sort()

test('第 1 步：角落，只算地圖內的陸地', () =>
  eq(sorted(neighbors(grid, 0, 0)), ['0,1', '1,0']))

test('第 1 步：四周都是海 → []', () => eq(neighbors(grid, 2, 2), []))

test('第 1 步：中間有四個鄰居（斜角不算）', () =>
  eq(sorted(neighbors(block, 1, 1)), ['0,1', '1,0', '1,2', '2,1']))

test('第 1 步：右下角不會跑出地圖', () => eq(sorted(neighbors(block, 2, 2)), ['1,2', '2,1']))

test('第 2 步：從島上任何一格出發，都拿到整座島', () => {
  eq(sorted(islandOf(grid, 0, 1)), ['0,0', '0,1', '1,0'])
  eq(sorted(islandOf(grid, 1, 0)), ['0,0', '0,1', '1,0'])
  eq(sorted(islandOf(grid, 1, 4)), ['0,4', '1,4'])
})

test('第 2 步：只有一格的島', () => eq(islandOf(grid, 2, 2), [[2, 2]]))

test('第 2 步：起點是海 → []', () => eq(islandOf(grid, 0, 2), []))

test('第 2 步：一大塊陸地，每一格只算一次', () => eq(islandOf(block, 0, 0).length, 9))

test('第 2 步：彎來彎去的島，往上往左也要走到', () => eq(islandOf(snake, 4, 2).length, 11))

test('第 3 步：例子裡有 3 座島', () => eq(countIslands(grid), 3))

test('第 3 步：斜角不相連', () =>
  eq(
    countIslands([
      '#.#',
      '.#.',
      '#.#',
    ]),
    5,
  ))

test('第 3 步：整張圖連成一座', () => {
  eq(countIslands(block), 1)
  eq(countIslands(snake), 1)
})

test('第 3 步：沒有陸地 → 0', () => {
  eq(countIslands(['...', '...']), 0)
  eq(countIslands([]), 0)
})

summary()
