// 執行：node dsa/08-course-schedule.ts
// 題目 8｜相依順序（Graph・拓樸排序）　難度 ★★★
//
// 有 n 門課（編號 0 ~ n-1）。prerequisites 的每一項 [a, b] 代表「要先修 b 才能修 a」。
// 回傳一個可行的修課順序（所有課都要出現一次）；如果有「循環相依」排不出來，回傳 []。
//
// 就像 npm 套件要依相依關係決定安裝順序、build 工具要決定打包順序。
// 合法順序可能有很多種，測試只檢查你給的順序是不是合法，不要求特定答案。
// 做法二選一：Kahn（BFS + 入度）、DFS 三色標記（未訪問 / 訪問中 / 完成）。
// 要求：時間 O(n + 邊數)。
import { eq, summary, test } from './_test.ts'

// ---------- 你的實作 ----------
export function findOrder(n: number, prerequisites: Array<[number, number]>): number[] {
  throw new Error('TODO')
}

// ---------- 測試（不要改） ----------
/** 是不是「恰好包含每門課一次，且每個前置課都排在它前面」 */
function isValidOrder(n: number, pre: Array<[number, number]>, order: number[]): boolean {
  if (order.length !== n) return false
  if (!order.every((c) => Number.isInteger(c) && c >= 0 && c < n)) return false
  const pos = new Map(order.map((c, i) => [c, i]))
  if (pos.size !== n) return false
  return pre.every(([course, req]) => pos.get(req)! < pos.get(course)!)
}

function expectValid(n: number, pre: Array<[number, number]>): void {
  const order = findOrder(n, pre)
  if (!isValidOrder(n, pre, order)) {
    throw new Error(`不是合法的修課順序：${JSON.stringify(order.slice(0, 20))}`)
  }
}

test('單一課程', () => eq(findOrder(1, []), [0]))
test('一個前置條件', () => expectValid(2, [[1, 0]]))
test('菱形相依', () =>
  expectValid(4, [
    [1, 0],
    [2, 0],
    [3, 1],
    [3, 2],
  ]))
test('沒有任何相依：每門課都要出現', () => expectValid(5, []))
test('順序跟編號相反', () =>
  expectValid(3, [
    [0, 1],
    [1, 2],
  ]))
test('有環 → []', () =>
  eq(
    findOrder(2, [
      [1, 0],
      [0, 1],
    ]),
    [],
  ))
test('自己依賴自己 → []', () => eq(findOrder(1, [[0, 0]]), []))
test('環藏在另一個連通區塊 → []', () =>
  eq(
    findOrder(4, [
      [1, 0],
      [2, 3],
      [3, 2],
    ]),
    [],
  ))
test('大圖：長鏈（遞迴 DFS 會 stack overflow）', () => {
  const n = 100_000
  const pre: Array<[number, number]> = Array.from({ length: n - 1 }, (_, i) => [i + 1, i])
  eq(findOrder(n, pre), Array.from({ length: n }, (_, i) => i)) // 長鏈只有唯一解
})

summary()
