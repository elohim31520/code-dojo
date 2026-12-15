// 執行：node async/09-poll.ts
// 一題實作題，分三步（中等，很常見的面試題）。答案沒有放在檔案裡 —— 寫完（或卡住）再叫我批改 / 提示。
//
// 規則：
//   - 只改「作答區」，「測試」區不要動
//   - 不能裝套件，純 TS / Node 內建

import assert from 'node:assert/strict'

const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms))

// ================================================================
// 題目：pollUntil —— 一直問，問到好為止
// ================================================================
// 情境：下單之後，訂單狀態一開始是 'pending'，過一陣子才會變 'filled'（成交）。
// 後端沒有推播，前端只能「隔一下問一次」，直到成交或放棄。
//
// 用起來像這樣：
//
//   const order = await pollUntil(
//     () => getOrder('A001'),                // query：查一次
//     (order) => order.status === 'filled',  // isDone：這次的結果算好了嗎
//     { interval: 1000, maxTries: 10 },
//   )
//
// 要寫的是 pollUntil(query, isDone, { interval, maxTries })。
// 每做完一步就可以跑一次看分數：
//
//   第 1 步（問到好）
//     一呼叫就「馬上」查第一次
//     isDone(結果) 是 true → resolve 那個結果，之後不再查
//     還沒好 → 等 interval 毫秒再查
//     上一次查完才開始算 interval（API 很慢時，也不能同時有兩個在查）
//
//   第 2 步（不能問到天荒地老）
//     最多查 maxTries 次（maxTries 一定 >= 1）
//     第 maxTries 次還沒好 → reject new Error('timeout')，不用再多等一輪
//
//   第 3 步（網路偶爾會壞）
//     某次查詢失敗 → 不放棄，一樣等 interval 再查（失敗這次也算一次）
//     次數用完時：
//       最後一次是「查詢失敗」     → reject 那次的錯誤
//       最後一次是「查到但還沒好」 → reject new Error('timeout')
//     query 直接 throw（沒回傳 promise）也算查詢失敗
//
// 會用到的語法：
//   await sleep(ms)   等 ms 毫秒（上面已經寫好了）
//   for 迴圈裡面可以 await —— 這一圈等完，才會跑下一圈
//   try { await ... } catch (e) { ... }
//
// 想一想：為什麼這題不適合用 setInterval？

// ================================================================
// 作答區
// ================================================================

export async function pollUntil<T>(
  query: () => Promise<T>,
  isDone: (result: T) => boolean,
  options: { interval: number; maxTries: number },
): Promise<T> {
  let lastError

  for (let i = 1; i <= options.maxTries; i++) {
    try {
      const result = await query()
      if(isDone(result)) return result
      lastError = undefined
    } catch (error) {
      lastError = error
    }
     if(i < options.maxTries) await sleep(options.interval)
  }
  throw lastError ?? new Error('timeout')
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

// 假 API：照 script 的順序回答，超過長度就一直重複最後一個
//   字串 = 這次查到的訂單狀態；Error = 這次查詢失敗
function mockApi(script: (string | Error)[], ms = 5) {
  const starts: number[] = []
  const ends: number[] = []
  let running = 0
  let maxRunning = 0
  const query = async () => {
    const step = script[Math.min(starts.length, script.length - 1)]!
    starts.push(performance.now())
    maxRunning = Math.max(maxRunning, ++running)
    await sleep(ms)
    running--
    ends.push(performance.now())
    if (step instanceof Error) throw step
    return step
  }
  return {
    query,
    calls: () => starts.length,
    maxRunning: () => maxRunning,
    // 上一次「查完」到下一次「開始查」隔了幾毫秒
    gaps: () => starts.slice(1).map((start, i) => start - ends[i]!),
  }
}

const filled = (status: string) => status === 'filled'

function assertGaps(gaps: number[], interval: number) {
  for (const gap of gaps) {
    assert.ok(gap >= interval - 5, `查完應該等 ${interval}ms 才查下一次，實際只等了 ${Math.round(gap)}ms`)
  }
}

await check('第 1 步：第三次才成交 → resolve，共查 3 次', async () => {
  const api = mockApi(['pending', 'pending', 'filled'])
  assert.equal(await valueOf(pollUntil(api.query, filled, { interval: 10, maxTries: 10 })), 'filled')
  await sleep(40)
  assert.equal(api.calls(), 3, `成交後不該再查，實際查了 ${api.calls()} 次`)
})

await check('第 1 步：馬上查第一次，不要先等', async () => {
  const api = mockApi(['filled'])
  const p = quiet(pollUntil(api.query, filled, { interval: 300, maxTries: 5 }))
  await sleep(20)
  assert.equal(api.calls(), 1, `20ms 時應該已經查了 1 次，實際 ${api.calls()} 次`)
  const r = await outcome(p, 100)
  assert.equal(r.status, 'fulfilled', '第一次就成交，應該直接 resolve')
})

await check('第 1 步：API 比 interval 慢 → 一次只查一個，查完才開始等', async () => {
  const api = mockApi(['pending', 'pending', 'filled'], 30)
  await valueOf(pollUntil(api.query, filled, { interval: 20, maxTries: 10 }))
  assert.equal(api.maxRunning(), 1, `同時有 ${api.maxRunning()} 個請求在查`)
  assertGaps(api.gaps(), 20)
})

await check('第 2 步：一直沒成交 → 剛好查 maxTries 次，reject timeout', async () => {
  const api = mockApi(['pending'])
  const err = await reasonOf(pollUntil(api.query, filled, { interval: 10, maxTries: 4 }))
  assert.equal(err.message, 'timeout')
  await sleep(30)
  assert.equal(api.calls(), 4, `應該查 4 次，實際 ${api.calls()} 次`)
})

await check('第 2 步：剛好最後一次成交 → 算成功', async () => {
  const api = mockApi(['pending', 'pending', 'filled'])
  assert.equal(await valueOf(pollUntil(api.query, filled, { interval: 10, maxTries: 3 })), 'filled')
})

await check('第 2 步：最後一次之後不用再多等', async () => {
  const api = mockApi(['pending'])
  const r = await outcome(pollUntil(api.query, filled, { interval: 400, maxTries: 1 }), 150)
  assert.notEqual(r.status, 'pending', '次數用完了還在等 interval')
  assert.equal(r.status, 'rejected')
  assert.equal((r as { reason: Error }).reason.message, 'timeout')
})

await check('第 3 步：中間失敗兩次，之後成交（失敗後也要等 interval）', async () => {
  const api = mockApi(['pending', new Error('net 1'), new Error('net 2'), 'filled'])
  assert.equal(await valueOf(pollUntil(api.query, filled, { interval: 15, maxTries: 10 })), 'filled')
  assert.equal(api.calls(), 4, `應該查 4 次，實際 ${api.calls()} 次`)
  assertGaps(api.gaps(), 15)
})

await check('第 3 步：一直失敗 → 查滿次數，reject 最後一次的錯誤', async () => {
  const last = new Error('net 3')
  const api = mockApi([new Error('net 1'), new Error('net 2'), last])
  const err = await reasonOf(pollUntil(api.query, filled, { interval: 10, maxTries: 3 }))
  assert.equal(err, last, `要 reject 最後一次的錯誤，實際是「${err.message}」`)
  assert.equal(api.calls(), 3, `應該查 3 次，實際 ${api.calls()} 次`)
})

await check('第 3 步：前面失敗過、最後只是還沒成交 → reject timeout', async () => {
  const api = mockApi([new Error('net 1'), 'pending'])
  const err = await reasonOf(pollUntil(api.query, filled, { interval: 10, maxTries: 3 }))
  assert.equal(err.message, 'timeout')
  assert.equal(api.calls(), 3, `應該查 3 次，實際 ${api.calls()} 次`)
})

await check('第 3 步：query 直接 throw → 一樣再查', async () => {
  let calls = 0
  const query = () => {
    calls++
    if (calls === 1) throw new Error('sync boom')
    return sleep(5).then(() => 'filled')
  }
  assert.equal(await valueOf(pollUntil(query, filled, { interval: 10, maxTries: 3 })), 'filled')
  assert.equal(calls, 2)
})

await check('整份跑完沒有任何沒人接的 rejection', async () => {
  await sleep(30)
  assert.ok(passed > 0, '前面還沒有任何一項通過')
  assert.equal(
    leaked.length,
    0,
    `有 ${leaked.length} 個 rejection 沒人接：${leaked.map((e) => (e as Error)?.message).join(', ')}`,
  )
})

console.log(`\n${passed}/${total} 通過`)

// 還沒做「次數上限」時，背景可能還在一直查；印完分數就直接結束
process.exit(0)
