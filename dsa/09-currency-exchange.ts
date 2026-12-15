// 執行：node dsa/09-currency-exchange.ts
// 題目 9｜匯率換算（Graph・最短路徑）　難度 ★★★
// 答案沒有放在檔案裡 —— 寫完（或卡住）再叫我批改 / 提示。
//
// 情境：投資組合裡有各種幣別的資產，但匯率 API 只給「某幾組」匯率，
// 沒有直接匯率時要靠中間幣別轉手（例如 EUR → USD → TWD）。
//
// rates 的每一項 [a, b, r] 代表「1 a 可以換 r b」，反過來 1 b 可以換 1 / r a。
//
// 寫 exchange(rates, from, to)，回傳 { rate, path }：
//   rate = 1 單位 from 可以換到多少 to
//   path = 依序經過的幣別（含頭尾）
//
// 每做完一步就可以跑一次看分數：
//
//   第 1 步（直接換）
//     有直接匯率（正向或反向）→ 回傳結果
//     from 和 to 相同 → { rate: 1, path: [from] }，不管表裡有沒有這個幣別
//
//   第 2 步（轉手）
//     沒有直接匯率 → 找一條走得通的路，rate 是路上每一段相乘
//     走不到、或沒看過的幣別 → null
//
//   第 3 步（換最少次）
//     每換一次要收手續費，所以有多條路時，取「換最少次」的那條
//     （不同路算出來的匯率可能不一樣；同樣次數的路有兩條以上時，任一條都可以）
//
// 要求：時間 O(幣別數 + 匯率筆數)。
// 如果跑了卻一直不結束（按 Ctrl+C），多半是在環裡面打轉。
//
// 提示：先想清楚什麼是「節點」、什麼是「邊」。哪一種走訪天生就是「由近到遠」？
import { eq, summary, test } from './_test.ts'

export type Rate = [from: string, to: string, rate: number]

export interface Exchange {
  rate: number
  path: string[]
}

// ---------- 你的實作 ----------
export function exchange(rates: Rate[], from: string, to: string): Exchange | null {
  throw new Error('TODO')
}

// ---------- 測試（不要改） ----------
/** 路徑要完全一樣；匯率是浮點數，容許極小誤差 */
function expectExchange(rates: Rate[], from: string, to: string, rate: number, path: string[]): void {
  const result = exchange(rates, from, to)
  if (!result) throw new Error(`${from} → ${to} 應該換得到，卻回傳 ${result}`)
  eq(result.path, path)
  if (!(Math.abs(result.rate - rate) <= rate * 1e-9)) {
    throw new Error(`匯率應該是 ${rate}，實際 ${result.rate}`)
  }
}

const table: Rate[] = [
  ['USD', 'TWD', 32],
  ['EUR', 'USD', 1.1],
  ['USD', 'JPY', 150],
  ['BTC', 'ETH', 20], // 這兩個幣別跟上面不相通
]

test('第 1 步：正向匯率', () => expectExchange(table, 'USD', 'TWD', 32, ['USD', 'TWD']))

test('第 1 步：反向匯率', () => expectExchange(table, 'TWD', 'USD', 1 / 32, ['TWD', 'USD']))

test('第 1 步：同一個幣別', () => {
  expectExchange(table, 'USD', 'USD', 1, ['USD'])
  expectExchange(table, 'XXX', 'XXX', 1, ['XXX'])
})

test('第 2 步：轉一手', () =>
  expectExchange(table, 'EUR', 'TWD', 1.1 * 32, ['EUR', 'USD', 'TWD']))

test('第 2 步：路上有正向也有反向', () =>
  expectExchange(table, 'JPY', 'EUR', 1 / 150 / 1.1, ['JPY', 'USD', 'EUR']))

test('第 2 步：兩邊不相通 → null', () => eq(exchange(table, 'USD', 'BTC'), null))

test('第 2 步：沒看過的幣別 → null', () => {
  eq(exchange(table, 'USD', 'XXX'), null)
  eq(exchange(table, 'XXX', 'USD'), null)
  eq(exchange([], 'USD', 'TWD'), null)
})

test('第 2 步：匯率表裡有環，找不到時也要停得下來', () =>
  eq(
    exchange(
      [
        ['A', 'B', 2],
        ['B', 'C', 2],
        ['C', 'A', 2],
        ['D', 'E', 2],
      ],
      'A',
      'E',
    ),
    null,
  ))

test('第 3 步：兩條路，取換最少次的那條', () => {
  const rates: Rate[] = [
    ['USD', 'EUR', 0.9],
    ['EUR', 'GBP', 0.8],
    ['GBP', 'TWD', 40], // 走這邊要換 3 次
    ['USD', 'JPY', 150],
    ['JPY', 'TWD', 0.21], // 走這邊只要 2 次
  ]
  expectExchange(rates, 'USD', 'TWD', 150 * 0.21, ['USD', 'JPY', 'TWD'])
  // 匯率表的順序倒過來，答案不能變
  expectExchange(rates.toReversed(), 'USD', 'TWD', 150 * 0.21, ['USD', 'JPY', 'TWD'])
})

test('第 3 步：路很多的大圖，也要很快算完', () => {
  // 一串 18 個菱形：N0 → (L0 或 R0) → N1 → (L1 或 R1) → N2 …
  const rates: Rate[] = []
  for (let i = 0; i < 18; i++) {
    rates.push(
      [`N${i}`, `L${i}`, 1],
      [`N${i}`, `R${i}`, 1],
      [`L${i}`, `N${i + 1}`, 1],
      [`R${i}`, `N${i + 1}`, 1],
    )
  }
  const start = performance.now()
  const result = exchange(rates, 'N0', 'N18')
  const ms = performance.now() - start
  eq(result?.path.length, 37)
  if (ms > 100) throw new Error(`花了 ${ms.toFixed(0)}ms —— 同一個幣別是不是被重複走了很多次？`)
})

summary()
