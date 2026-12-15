// 執行：node dsa/04-binary-search.ts
// 題目 4｜二分搜尋的邊界　難度 ★★☆
//
// nums 由小到大排序，可能有重複值。
// A. lowerBound：回傳「第一個 nums[i] >= target 的 index」，都沒有就回傳 nums.length。
// B. searchRange：回傳 target 出現的 [第一個 index, 最後一個 index]，沒出現回傳 [-1, -1]。
//    提示：B 可以靠 A 組出來。
// 要求：O(log n)。測試會偷偷數你讀了幾次陣列元素，線性掃描會被抓到。
import { eq, summary, test } from './_test.ts'

// ---------- 你的實作 ----------
export function lowerBound(nums: number[], target: number): number {
  throw new Error('TODO')
}

export function searchRange(nums: number[], target: number): [number, number] {
  throw new Error('TODO')
}

// ---------- 測試（不要改） ----------
test('A 有重複，回傳最左邊', () => eq(lowerBound([1, 2, 2, 2, 3], 2), 1))
test('A target 比全部都小', () => eq(lowerBound([1, 2, 3], 0), 0))
test('A target 比全部都大', () => eq(lowerBound([1, 2, 3], 4), 3))
test('A target 是最後一個', () => eq(lowerBound([1, 2, 3], 3), 2))
test('A target 不存在，落在中間', () => eq(lowerBound([1, 3, 5, 7], 4), 2))
test('A 空陣列', () => eq(lowerBound([], 1), 0))
test('A 單一元素：剛好', () => eq(lowerBound([5], 5), 0))
test('A 單一元素：比它大', () => eq(lowerBound([5], 6), 1))
test('A 全部重複', () => eq(lowerBound([2, 2, 2, 2], 2), 0))
test('A 要是 O(log n)', () => {
  let reads = 0
  const big = Array.from({ length: 1_000_000 }, (_, i) => i * 2)
  const counted = new Proxy(big, {
    get(target, prop, receiver) {
      if (typeof prop === 'string' && /^\d+$/.test(prop)) reads++
      return Reflect.get(target, prop, receiver)
    },
  })
  eq(lowerBound(counted, 999_999), 500_000)
  if (reads > 40) throw new Error(`讀了 ${reads} 次陣列元素，二分搜尋大約只要 20 次`)
})

test('B 基本', () => eq(searchRange([5, 7, 7, 8, 8, 10], 8), [3, 4]))
test('B 不存在（落在中間）', () => eq(searchRange([5, 7, 7, 8, 8, 10], 6), [-1, -1]))
test('B 空陣列', () => eq(searchRange([], 0), [-1, -1]))
test('B 單一元素', () => eq(searchRange([1], 1), [0, 0]))
test('B 全部都是 target', () => eq(searchRange([2, 2], 2), [0, 1]))
test('B target 比全部都大（index 越界）', () => eq(searchRange([1, 2, 3], 4), [-1, -1]))
test('B target 比全部都小', () => eq(searchRange([1, 2, 3], 0), [-1, -1]))

summary()
