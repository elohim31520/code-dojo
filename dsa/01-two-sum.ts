// 執行：node dsa/01-two-sum.ts
// 題目 1｜Two Sum（雜湊表）　難度 ★☆☆
//
// 給一個整數陣列 nums 和 target，回傳「兩個不同位置」的 index [i, j]（i < j），
// 使得 nums[i] + nums[j] === target。
//   - 保證恰好有一組解
//   - 同一個位置的元素不能用兩次
//   - 要求：時間 O(n)。先想暴力解是 O(?)，再想怎麼用空間換時間
import { eq, summary, test } from './_test.ts'

// ---------- 你的實作 ----------
export function twoSum(nums: number[], target: number): [number, number] {
  const seem = new Map<number, number>()
  for (let i = 0; i < nums.length; i++) {
    const j = seem.get(target - nums[i])
    if (j !== undefined) return [j, i]
    seem.set(nums[i], i)
  }
  throw new Error('找不到兩數和')
}

// ---------- 測試（不要改） ----------
test('基本', () => eq(twoSum([2, 7, 11, 15], 9), [0, 1]))
test('3 不能用兩次', () => eq(twoSum([3, 2, 4], 6), [1, 2]))
test('重複的值', () => eq(twoSum([3, 3], 6), [0, 1]))
test('含 0', () => eq(twoSum([0, 4, 3, 0], 0), [0, 3]))
test('負數', () => eq(twoSum([-1, -2, -3, -4, -5], -8), [2, 4]))
test('大量資料（O(n²) 暴力解會超過 1 秒）', () => {
  const nums = Array.from({ length: 100_000 }, (_, i) => i)
  const start = performance.now()
  eq(twoSum(nums, 99_998 + 99_999), [99_998, 99_999])
  const ms = Math.round(performance.now() - start)
  if (ms > 1000) throw new Error(`花了 ${ms}ms，太慢了，O(n) 的解法只要幾毫秒`)
})

summary()
