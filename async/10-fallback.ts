// 執行：node async/10-fallback.ts
// 一題實作題，分三步（中等）。答案沒有放在檔案裡 —— 寫完（或卡住）再叫我批改 / 提示。
//
// 規則：
//   - 只改「作答區」，「測試」區不要動
//   - 不能用 Promise.any / Promise.race（第 3 步想自己包一次）
//   - 不能裝套件，純 TS / Node 內建

import assert from 'node:assert/strict'

const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms))

// ================================================================
// 題目：firstSuccess —— 主要的壞了，就換備援
// ================================================================
// 情境：查股價有三個來源（主要 API、備援 API、舊快取）。
// 平常只問主要的；它壞了才問下一個，有人答出來就收工。
//
// 用起來像這樣：
//
//   const price = await firstSuccess([fromMain, fromBackup, fromCache], 1000)
//
// ── 你會拿到什麼 ──────────────────────────────────────────────
//
//   sources     一個陣列，裡面放的是「函式」
//               呼叫 sources[0]() 才會真的去查，拿到一個 promise
//               （成功 → 價格，失敗 → 錯誤）
//   timeoutMs   每個來源最多等幾毫秒（第 3 步才用到）
//
// ── 跑起來長這樣（timeoutMs = 1000）───────────────────────────
//
//   0.0 秒  問主要 API
//   0.3 秒  主要 API 失敗          → 換備援
//   1.3 秒  備援等滿 1 秒沒回應    → 不等了，換快取
//   1.4 秒  快取回 150             → firstSuccess 回傳 150
//
// ── 中文步驟 ──────────────────────────────────────────────────
//
//   照順序，一個一個來：
//       呼叫這個來源，等它回應
//       成功 → 回傳結果，結束
//       失敗 → 記下錯誤，換下一個
//   全部試完都沒成功 → 丟出錯誤
//
// ── 分三步，每做完一步可以跑一次看分數 ────────────────────────
//
//   第 1 步（換下一個）
//     照陣列順序，一次只問一個
//     第一個成功的結果就是答案，後面的來源不能呼叫
//
//   第 2 步（全部都壞）
//     reject「最後一個」來源的錯誤
//     陣列是空的 → reject new Error('no source')
//     來源直接 throw（沒回傳 promise）也算失敗，換下一個
//
//   第 3 步（太慢就不等）
//     超過 timeoutMs 還沒回應 → 當作失敗（錯誤是 new Error('timeout')），換下一個
//     被放棄的那個之後才回來，一律不理（也不能有沒人接的 rejection）
//     來源有準時回應的話，計時器要清掉
//
// ── 會用到的語法 ──────────────────────────────────────────────
//
//   for (const source of sources) { ... await source() ... }
//   try { ... } catch (e) { ... }
//
//   第 3 步：setTimeout 要包在 new Promise 裡，await 才等得到
//     new Promise((resolve, reject) => { ... })
//       resolve(值) = 成功；reject(錯誤) = 失敗；只有第一次呼叫算數
//     const timer = setTimeout(函式, ms)
//     clearTimeout(timer)    取消計時器
//   提示：可以先寫一個小函式「幫某個 promise 加上時間限制」，再給迴圈用。

// ================================================================
// 作答區
// ================================================================

export async function firstSuccess<T>(
  sources: (() => Promise<T>)[],
  timeoutMs: number,
): Promise<T> {
  let lastError

  function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        reject(new Error('timeout'))
      }, ms)
  
      promise.then(
        (value) => { 
          resolve(value)
          clearTimeout(timer)
         },
        (error) => {
          reject(error)
          clearTimeout(timer)
         },
      )
    })
  }

  for (const fn of sources) {
    try {
      return await withTimeout(fn(), timeoutMs)
    } catch (error) {
      lastError = error
    }
  }
  throw lastError ?? new Error('no source') 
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

// 先掛一個空的 catch，避免「測試自己」製造 unhandled rejection
const quiet = <T>(p: Promise<T>) => (p.catch(() => {}), p)

// 看 promise 的結局；ms 毫秒還沒結果就當作卡住（pending）
type Outcome =
  | { status: 'fulfilled'; value: unknown }
  | { status: 'rejected'; reason: unknown }
  | { status: 'pending' }
function outcome(p: Promise<unknown>, ms = 500): Promise<Outcome> {
  return new Promise<Outcome>((done) => {
    const timer = setTimeout(() => done({ status: 'pending' }), ms)
    p.then(
      (value) => {
        clearTimeout(timer)
        done({ status: 'fulfilled', value })
      },
      (reason) => {
        clearTimeout(timer)
        done({ status: 'rejected', reason })
      },
    )
  })
}

async function valueOf(p: Promise<unknown>): Promise<unknown> {
  const r = await outcome(p)
  if (r.status === 'pending') assert.fail('promise 一直卡在 pending')
  if (r.status === 'rejected') throw r.reason
  return r.value
}

async function reasonOf(p: Promise<unknown>): Promise<Error> {
  const r = await outcome(p)
  if (r.status !== 'rejected') assert.fail(`應該要 reject，實際是 ${r.status}`)
  return r.reason as Error
}

// 假的報價來源：ms 毫秒後回傳價格；給 Error 就是 ms 毫秒後失敗
function mockSource(result: number | Error, ms = 5) {
  let calls = 0
  const source = async () => {
    calls++
    await sleep(ms)
    if (result instanceof Error) throw result
    return result
  }
  return { source, calls: () => calls }
}

// 現在還掛著幾個計時器
const activeTimers = () =>
  process.getActiveResourcesInfo().filter((name) => name === 'Timeout').length

await check('第 1 步：第一個就成功 → 回傳它，後面的不呼叫', async () => {
  const main = mockSource(100)
  const backup = mockSource(200)
  assert.equal(await valueOf(firstSuccess([main.source, backup.source], 1000)), 100)
  await sleep(20)
  assert.equal(backup.calls(), 0, '主要的成功了，不該再問備援')
})

await check('第 1 步：前兩個失敗 → 用第三個的結果', async () => {
  const a = mockSource(new Error('a'))
  const b = mockSource(new Error('b'))
  const c = mockSource(150)
  assert.equal(await valueOf(firstSuccess([a.source, b.source, c.source], 1000)), 150)
  assert.deepEqual([a.calls(), b.calls(), c.calls()], [1, 1, 1])
})

await check('第 1 步：一次只問一個，前一個還沒回來不能問下一個', async () => {
  const slow = mockSource(new Error('slow fail'), 60)
  const backup = mockSource(200)
  const p = quiet(firstSuccess([slow.source, backup.source], 1000))
  await sleep(20)
  assert.equal(slow.calls(), 1, '第一個來源還沒被呼叫')
  assert.equal(backup.calls(), 0, '第一個還沒回來，就先問第二個了')
  assert.equal(await valueOf(p), 200)
})

await check('第 2 步：全部失敗 → reject 最後一個的錯誤', async () => {
  const main = mockSource(new Error('主要掛了'))
  const last = new Error('快取是空的')
  const err = await reasonOf(firstSuccess([main.source, mockSource(last).source], 1000))
  assert.equal(err, last, `要是最後一個的錯誤（同一個物件），實際是「${err.message}」`)
})

await check('第 2 步：空陣列 → reject no source', async () => {
  const err = await reasonOf(firstSuccess([], 1000))
  assert.equal(err.message, 'no source')
})

await check('第 2 步：來源直接 throw → 一樣換下一個', async () => {
  const broken = (): Promise<number> => {
    throw new Error('sync boom')
  }
  assert.equal(await valueOf(firstSuccess([broken, mockSource(7).source], 1000)), 7)
})

await check('第 3 步：第一個太慢 → 換第二個，不用等第一個', async () => {
  const slow = mockSource(100, 200)
  const backup = mockSource(200)
  const r = await outcome(firstSuccess([slow.source, backup.source], 30), 100)
  assert.notEqual(r.status, 'pending', '30ms 就該放棄第一個了，100ms 後還在等')
  assert.deepEqual(r, { status: 'fulfilled', value: 200 })
})

await check('第 3 步：全部都太慢 → reject timeout', async () => {
  const a = mockSource(1, 200)
  const b = mockSource(2, 200)
  const r = await outcome(firstSuccess([a.source, b.source], 20), 100)
  assert.equal(r.status, 'rejected', `應該要 reject，實際是 ${r.status}`)
  assert.equal((r as { reason: Error }).reason.message, 'timeout')
})

await check('第 3 步：被放棄的來源後來才失敗 → 不能沒人接', async () => {
  const before = leaked.length
  const lateFail = mockSource(new Error('太晚才失敗'), 60)
  const r = await outcome(firstSuccess([lateFail.source, mockSource(200).source], 20), 45)
  assert.deepEqual(r, { status: 'fulfilled', value: 200 })
  await sleep(40)
  assert.equal(leaked.length, before, '被放棄的那個失敗了，沒有人接')
})

await check('第 3 步：準時回應的話，計時器要清掉', async () => {
  await sleep(250) // 等前面測試留下的計時器跑完
  const never = () => new Promise<number>(() => {})
  assert.equal(await valueOf(firstSuccess([never, async () => 1], 10)), 1)
  const before = activeTimers()
  assert.equal(await valueOf(firstSuccess([async () => 2], 5000)), 2)
  assert.equal(activeTimers(), before, '還有一個 5 秒的計時器掛著，記得 clearTimeout')
})

await check('整份跑完沒有任何沒人接的 rejection', async () => {
  await sleep(100)
  assert.ok(passed > 0, '前面還沒有任何一項通過')
  assert.equal(
    leaked.length,
    0,
    `有 ${leaked.length} 個 rejection 沒人接：${leaked.map((e) => (e as Error)?.message).join(', ')}`,
  )
})

console.log(`\n${passed}/${total} 通過`)

// 有計時器沒清掉時，也讓程式印完分數就結束
process.exit(0)
