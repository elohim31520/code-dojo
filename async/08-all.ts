// 執行：node async/08-all.ts
// 一題實作題，分三步（很常見的面試題）。答案沒有放在檔案裡 —— 寫完（或卡住）再叫我批改 / 提示。
//
// 規則：
//   - 只改「作答區」，「測試」區不要動
//   - 不能用 Promise.all / allSettled / race / any（這題就是要自己做一個 all）
//   - 不能裝套件，純 TS / Node 內建

import assert from 'node:assert/strict'

const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms))

// ================================================================
// 題目：waitAll —— 全部到齊才往下走
// ================================================================
// 情境：投資組合頁要打三支 API（持股、股價、匯率），三個都回來才能算總資產。
//
// 用起來像這樣：
//
//   const [holdings, prices, rate] = await waitAll([getHoldings(), getPrices(), getRate()])
//
// 要寫的是 waitAll(items)，回傳一個 promise。
// 每做完一步就可以跑一次看分數：
//
//   第 1 步（到齊）
//     全部成功 → resolve 一個陣列
//     陣列順序 = 傳進來的順序，不是誰先回來
//
//   第 2 步（一個壞就整個壞）
//     任何一個失敗 → 「馬上」reject 那個錯誤，不用等其他還在跑的
//     之後才失敗的，也不能變成沒人接的 rejection
//
//   第 3 步（邊界）
//     傳空陣列 → resolve []
//     陣列裡可以直接放一般值（不是 promise），原樣放進結果
//
// 會用到的語法：
//   new Promise((resolve, reject) => { ... })
//   resolve(值) = 這個 promise 成功；reject(錯誤) = 失敗；兩個都只有第一次呼叫算數
//
// 提示：每個回來的時間不一定，想想結果要放哪一格、怎麼知道全部到齊了。

export function waitAll<T>(items: (T | Promise<T>)[]): Promise<T[]> {
  if (!items.length) return Promise.resolve([])
  let count = 0
  const res: T[] = []
  return new Promise((resolve, reject) => {
    items.forEach((item, index) => { // index 是原本第幾個
      Promise.resolve(item).then((value) => {
        res[index] = value
        count++
        if(count === items.length) resolve(res)
      }, reject)
    })
  })
}

// ================================================================
// 測試（不要改）
// ================================================================

// 收集沒人接的錯誤，最後一項測試統一檢查
const leaked: unknown[] = []
process.on('unhandledRejection', (e) => void leaked.push(e))

let passed = 0
let total = 0
async function check(name: string, fn: () => Promise<void> | void) {
  total++
  try {
    await fn()
    passed++
    console.log(`✅ ${name}`)
  } catch (e) {
    console.log(`❌ ${name}\n   ${(e as Error).message}`)
  }
}

// ms 毫秒後成功 / 失敗
const ok = <T>(value: T, ms: number): Promise<T> => sleep(ms).then(() => value)
const fail = (err: Error, ms: number): Promise<never> =>
  sleep(ms).then(() => {
    throw err
  })

// 看 promise 的結局；ms 毫秒還沒結果就當作卡住（pending）
type Outcome =
  | { status: 'fulfilled'; value: unknown }
  | { status: 'rejected'; reason: unknown }
  | { status: 'pending' }
function outcome(p: Promise<unknown>, ms = 200): Promise<Outcome> {
  return new Promise<Outcome>((done) => {
    p.then(
      (value) => done({ status: 'fulfilled', value }),
      (reason) => done({ status: 'rejected', reason }),
    )
    setTimeout(() => done({ status: 'pending' }), ms)
  })
}

async function valueOf(p: Promise<unknown>): Promise<unknown> {
  const r = await outcome(p)
  if (r.status === 'pending') assert.fail('promise 一直卡在 pending')
  if (r.status === 'rejected') throw r.reason
  return r.value
}

await check('第 1 步：全部成功 → 結果照傳入順序（最後一個最先回來）', async () => {
  const p = waitAll([ok('持股', 20), ok('股價', 30), ok('匯率', 5)])
  assert.deepEqual(await valueOf(p), ['持股', '股價', '匯率'])
})

await check('第 1 步：只有一個也行', async () => {
  assert.deepEqual(await valueOf(waitAll([ok(1, 5)])), [1])
})

await check('第 2 步：任一失敗 → reject 同一個錯誤', async () => {
  const err = new Error('股價 API 掛了')
  const r = await outcome(waitAll([ok('a', 5), fail(err, 10)]))
  assert.equal(r.status, 'rejected', `應該要 reject，實際 ${r.status}`)
  assert.equal((r as { reason: unknown }).reason, err)
})

await check('第 2 步：馬上 reject，不等慢的', async () => {
  const err = new Error('fast fail')
  const r = await outcome(waitAll([ok('slow', 80), fail(err, 10)]), 50)
  assert.notEqual(r.status, 'pending', '10ms 就失敗了，50ms 後還沒 reject —— 是不是在等慢的那個？')
  assert.equal(r.status, 'rejected')
  assert.equal((r as { reason: unknown }).reason, err)
  await sleep(60) // 讓慢的跑完
})

await check('第 2 步：兩個先後失敗 → 回報先失敗的，後面那個不能沒人接', async () => {
  const before = leaked.length
  const first = new Error('first')
  const r = await outcome(waitAll([fail(new Error('second'), 20), fail(first, 5)]))
  assert.equal(r.status, 'rejected')
  assert.equal((r as { reason: unknown }).reason, first, '要回報「先失敗」的那個')
  await sleep(30)
  assert.equal(leaked.length, before, '後面失敗的那個沒人接')
})

await check('第 3 步：空陣列 → []', async () => {
  assert.deepEqual(await valueOf(waitAll([])), [])
})

await check('第 3 步：陣列裡混一般值（包含 0、undefined）', async () => {
  const p = waitAll<unknown>([0, ok(undefined, 5), 'x'])
  assert.deepEqual(await valueOf(p), [0, undefined, 'x'])
})

await check('整份跑完沒有任何沒人接的 rejection', async () => {
  await sleep(100) // 等所有計時器跑完
  assert.ok(passed > 0, '前面還沒有任何一項通過')
  assert.equal(
    leaked.length,
    0,
    `有 ${leaked.length} 個 rejection 沒人接：${leaked.map((e) => (e as Error)?.message).join(', ')}`,
  )
})

console.log(`\n${passed}/${total} 通過`)
