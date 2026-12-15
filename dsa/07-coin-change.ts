// 執行：node dsa/07-coin-change.ts
// 題目 7｜硬幣問題（動態規劃）　難度 ★★★
//
// 每種面額的硬幣數量不限。
// A. coinChange：湊出 amount 最少需要幾枚硬幣？湊不出來回傳 -1。
//    陷阱：貪心（先拿最大面額）是錯的，例如 coins=[1,3,4], amount=6，最佳是 3+3。
// B. coinChangeWays：湊出 amount 有幾種「組合」？（3+1+1 和 1+3+1 算同一種）
//    提示：迴圈的內外層順序決定你算的是「組合」還是「排列」。
// 要求：時間 O(amount × coins.length)。沒有記憶化的遞迴會超時。
import { eq, summary, test } from './_test.ts'

// ---------- 你的實作 ----------
export function coinChange(coins: number[], amount: number): number {
  throw new Error('TODO')
}

export function coinChangeWays(coins: number[], amount: number): number {
  throw new Error('TODO')
}

// ---------- 測試（不要改） ----------
test('A 基本', () => eq(coinChange([1, 2, 5], 11), 3))
test('A 湊不出來', () => eq(coinChange([2], 3), -1))
test('A 金額 0', () => eq(coinChange([1], 0), 0))
test('A 面額剛好', () => eq(coinChange([1], 1), 1))
test('A 貪心會錯', () => eq(coinChange([1, 3, 4], 6), 2))
test('A 面額沒排序', () => eq(coinChange([2, 5, 10, 1], 27), 4))
test('A 比較刁鑽', () => eq(coinChange([186, 419, 83, 408], 6249), 20))
test('A 大金額（沒記憶化會超時）', () => eq(coinChange([1, 2, 5], 10_000), 2000))

test('B 基本', () => eq(coinChangeWays([1, 2, 5], 5), 4)) // 5 / 2+2+1 / 2+1+1+1 / 1×5
test('B 湊不出來', () => eq(coinChangeWays([2], 3), 0))
test('B 剛好一種', () => eq(coinChangeWays([10], 10), 1))
test('B 金額 0 有 1 種（什麼都不拿）', () => eq(coinChangeWays([7], 0), 1))
test('B 組合不是排列', () => eq(coinChangeWays([1, 2], 4), 3)) // 2+2 / 2+1+1 / 1×4
test('B 大一點', () => eq(coinChangeWays([1, 2, 5, 10], 100), 2156))

summary()
