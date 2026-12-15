// 執行：node dsa/10-exchange-steps.ts
// 題目 10｜最少換幾次（Graph・BFS）　難度 ★★
// 答案沒有放在檔案裡 —— 寫完（或卡住）再叫我批改 / 提示。
//
// pairs 列出「哪兩種幣別可以直接互換」，兩個方向都可以。例如：
//
//   [['USD', 'TWD'], ['USD', 'EUR'], ['EUR', 'GBP']]
//
//   畫成圖：   TWD ── USD ── EUR ── GBP
//
// 寫 minExchanges(pairs, from, to)：回傳從 from 換到 to「最少要換幾次」。
// 上面的例子，TWD → GBP 要換 3 次。
//
// 每做完一步就可以跑一次看分數：
//
//   第 1 步（直接換）
//     from 和 to 相同 → 0
//     pairs 裡有這一組（正反都算）→ 1
//     其他先回 -1
//
//   第 2 步（轉手）
//     要經過別的幣別 → 回傳總共換幾次
//     怎麼換都到不了 → -1
//
//   第 3 步（最少次）
//     有很多條路時，取次數最少的那條
//
// 想法：
//   1) 先把 pairs 整理成「每個幣別 → 可以直接換到哪些」
//   2) 從 from 出發，一圈一圈往外找：先看換 1 次到得了的，再看換 2 次的……
//   3) 走過的幣別要記起來，不然會一直繞圈（跑不完就按 Ctrl+C）
//
// 會用到的語法：
//   const map = new Map<string, string[]>()   map.set(k, v)、map.get(k) ?? []
//   const seen = new Set<string>()            seen.add(x)、seen.has(x)
//   const queue = [x]                         queue.push(y) 排到後面、queue.shift() 拿最前面
import { eq, summary, test } from './_test.ts'

export type Pair = [string, string]

// ---------- 你的實作 ----------
export function minExchanges(pairs: Pair[], from: string, to: string): number {
  
  const map = new Map<string, string[]>()
  for (const [a, b] of pairs) {
    if (!map.has(a)) map.set(a, [])
    if (!map.has(b)) map.set(b, [])
    map.get(a)!.push(b)
    map.get(b)!.push(a)
  }

  const seen = new Set([[from]])
  const queue: [string, number][] = [[from, 0]]

  while (queue.length > 0){
    const [cur, count] = queue.shift()!
    if (cur === to) return count

    for (const next of map.get(cur) ?? []) {
      if(seen.has(next)) continue
      seen.add(next)
      queue.push([next, count + 1])
    }
  }
  return -1
}

// ---------- 測試（不要改） ----------
const pairs: Pair[] = [
  ['USD', 'TWD'],
  ['USD', 'EUR'],
  ['EUR', 'GBP'],
  ['BTC', 'ETH'], // 這兩個幣別跟上面不相通
]

test('第 1 步：同一個幣別 → 0', () => eq(minExchanges(pairs, 'USD', 'USD'), 0))

test('第 1 步：直接換（正反都算）→ 1', () => {
  eq(minExchanges(pairs, 'USD', 'TWD'), 1)
  eq(minExchanges(pairs, 'TWD', 'USD'), 1)
})

test('第 2 步：換 2 次', () => eq(minExchanges(pairs, 'TWD', 'EUR'), 2))

test('第 2 步：換 3 次', () => eq(minExchanges(pairs, 'TWD', 'GBP'), 3))

test('第 2 步：到不了 → -1', () => {
  eq(minExchanges(pairs, 'USD', 'BTC'), -1)
  eq(minExchanges(pairs, 'USD', 'XXX'), -1)
})

test('第 2 步：繞成一圈也要停得下來', () =>
  eq(
    minExchanges(
      [
        ['A', 'B'],
        ['B', 'C'],
        ['C', 'A'],
        ['D', 'E'],
      ],
      'A',
      'E',
    ),
    -1,
  ))

test('第 3 步：兩條路，取次數少的', () => {
  const two: Pair[] = [
    ['A', 'B'],
    ['B', 'C'],
    ['C', 'Z'], // 走這邊 3 次
    ['A', 'D'],
    ['D', 'Z'], // 走這邊 2 次
  ]
  eq(minExchanges(two, 'A', 'Z'), 2)
  // 順序倒過來，答案不能變
  eq(minExchanges(two.toReversed(), 'A', 'Z'), 2)
})

summary()
