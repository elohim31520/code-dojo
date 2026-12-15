// 執行：node async/03-quiz.ts
// 一份考卷四題，由簡到難。每寫完一題就可以先跑一次看分數，不用等全部寫完。
// 答案沒有放在檔案裡 —— 寫完（或卡住）再叫我批改 / 講解。
//
// 規則：
//   - 只改「作答區」，「測試」區不要動
//   - 不能裝套件，純 TS / Node 內建

import assert from 'node:assert/strict'

const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms))

// ================================================================
// Q1（找 bug · 暖身）forEach + async
// ================================================================
// 目前的 saveAll 有 bug，請修好，要求：
//   1) 回傳時，所有 id 都已經 save 完
//   2) 多個 save 要「同時」進行（不要一個等一個）
//   3) 回傳的 id 順序 = 傳入 ids 的順序（不是完成順序）
//   4) 任一 save reject → saveAll 也要 reject（錯誤不能被吞掉）

export async function saveAll(
  ids: number[],
  save: (id: number) => Promise<void>,
): Promise<number[]> {
  const promises: Promise<number>[] = []
  for (const id of ids) {
    promises.push(save(id).then(() => id))
  }
  return Promise.all(promises)
}

// ================================================================
// Q2（預測輸出）return fail() vs return await fail()
// ================================================================
// 不要先執行！讀 runQ2()，把最後 logs 陣列的內容「依序」填進 q2Answer。
// 提示：a 和 b 只差一個 await，請想清楚 catch 到底會不會進、誰先誰後。

const q2Answer: string[] = [
  // 例：'start',
]

async function runQ2() {
  const logs: string[] = []
  const log = (s: string) => void logs.push(s)

  const fail = async () => {
    throw new Error('x')
  }

  async function a() {
    try {
      return fail()
    } catch {
      log('a:catch')
      return 'a-ok'
    }
  }

  async function b() {
    try {
      return await fail()
    } catch {
      log('b:catch')
      return 'b-ok'
    }
  }

  log('start')
  setTimeout(() => log('timeout'), 0)
  a().then(
    (v) => log(`a:then ${v}`),
    (e: Error) => log(`a:rejected ${e.message}`),
  )
  b().then(
    (v) => log(`b:then ${v}`),
    (e: Error) => log(`b:rejected ${e.message}`),
  )
  log('end')

  await sleep(20)
  return logs
}

// ================================================================
// Q3（實作）withTimeout
// ================================================================
// 讓一個 promise 最多只等 ms 毫秒：
//   - 時間內完成 → 回傳原本的結果；原本就 reject → 原樣 reject（不要被改成 timeout）
//   - 超時 → reject new Error('timeout')
//   - 不論誰先結束，都不能留下沒清掉的計時器（否則 Node 會被拖著無法結束）

export function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  void promise
  void ms
  let timer: NodeJS.Timeout
  return Promise.race([
    promise,
    new Promise<T>((_, reject) => (timer = setTimeout(() => reject(new Error('timeout')), ms))),
  ])
    .then((result) => {
      return result
    })
    .finally(() => {
      clearTimeout(timer)
    })
}

// ================================================================
// Q4（實作）retry + 指數退避
// ================================================================
// 呼叫 fn；失敗就等一下再重試，最多「額外」重試 retries 次（所以 fn 最多被呼叫 retries + 1 次）。
//   - 第 1 次重試前等 delayMs，第 2 次等 delayMs * factor，第 3 次等 delayMs * factor^2 ...
//   - 全部用完仍失敗 → reject「最後一次」的錯誤
//   - shouldRetry(err) 回傳 false → 不重試，馬上 reject 這個錯誤
//   - 最後一次失敗後不要再多等一輪
//   - fn 會收到目前是第幾次嘗試（從 1 開始）

export interface RetryOptions {
  retries: number
  delayMs: number
  factor?: number // 預設 2
  shouldRetry?: (err: unknown) => boolean // 預設一律重試
}

export async function retry<T>(
  fn: (attempt: number) => Promise<T>,
  opts: RetryOptions,
): Promise<T> {
  void fn
  void opts
  throw new Error('TODO')
}

// ================================================================
// 測試（不要改）
// ================================================================

// 沒處理的 rejection 預設會讓 Node 直接掛掉；這裡改成印警告，讓你看得到後面的結果。
// （Q1 的 forEach 版本就會觸發它 —— 想想為什麼）
process.on('unhandledRejection', (e) => {
  console.log('   ⚠️  有 rejection 沒人接：', (e as Error)?.message)
})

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

// ---------- Q1 ----------
const save1Delays: Record<number, number> = { 1: 60, 2: 20, 3: 40 }
await check('Q1 全部 save 完才回傳、順序正確、同時進行', async () => {
  const done: number[] = []
  const t = Date.now()
  const out = await saveAll([1, 2, 3], async (id) => {
    await sleep(save1Delays[id]!)
    done.push(id)
  })
  const elapsed = Date.now() - t
  assert.ok(done.length === 3, '回傳時還有 save 沒做完')
  assert.deepEqual(out, [1, 2, 3], `順序應該跟傳入的 ids 一樣，實際 ${JSON.stringify(out)}`)
  assert.ok(elapsed < 100, `應該同時進行（約 60ms），實際 ${elapsed}ms —— 是不是一個等一個了？`)
})
await check('Q1 任一 save 失敗 → saveAll reject', async () => {
  await assert.rejects(
    saveAll([1, 2], async (id) => {
      await sleep(10)
      if (id === 2) throw new Error('save 2 failed')
    }),
    /save 2 failed/,
  )
})

// ---------- Q2 ----------
await check('Q2 輸出順序', async () => {
  const actual = await runQ2()
  assert.ok(q2Answer.length > 0, '還沒作答')
  const i = actual.findIndex((v, idx) => v !== q2Answer[idx])
  assert.ok(
    i === -1 && actual.length === q2Answer.length,
    i === -1 ? '項數不對' : `第 ${i + 1} 項不對`,
  )
})

// ---------- Q3 ----------
await check('Q3 withTimeout：時間內完成 → 回傳結果', async () => {
  const v = await withTimeout(
    sleep(10).then(() => 'ok'),
    100,
  )
  assert.equal(v, 'ok')
})
await check('Q3 withTimeout：完成後沒有殘留計時器', async () => {
  await withTimeout(Promise.resolve('x'), 10_000)
  assert.ok(
    !process.getActiveResourcesInfo().includes('Timeout'),
    '還有計時器沒清掉（會拖住程式結束）',
  )
})
await check('Q3 withTimeout：原本就 reject → 原樣 reject', async () => {
  await assert.rejects(
    withTimeout(Promise.reject(new Error('boom')), 100),
    (e: Error) => e.message === 'boom',
  )
  assert.ok(!process.getActiveResourcesInfo().includes('Timeout'), 'reject 的路徑也要清計時器')
})
await check('Q3 withTimeout：超時 → reject timeout', async () => {
  await assert.rejects(withTimeout(sleep(100), 20), (e: Error) => e.message === 'timeout')
})

// ---------- Q4 ----------
function flaky(failTimes: number) {
  let calls = 0
  const fn = async (attempt: number) => {
    calls++
    assert.equal(attempt, calls, 'attempt 應該從 1 開始遞增')
    if (calls <= failTimes) throw new Error(`fail #${calls}`)
    return 'ok'
  }
  return { fn, calls: () => calls }
}

await check('Q4 retry：失敗兩次後成功', async () => {
  const f = flaky(2)
  const v = await retry(f.fn, { retries: 3, delayMs: 5 })
  assert.equal(v, 'ok')
  assert.equal(f.calls(), 3)
})
await check('Q4 retry：用完次數 → reject 最後一次的錯誤', async () => {
  const f = flaky(99)
  await assert.rejects(
    retry(f.fn, { retries: 2, delayMs: 5 }),
    (e: Error) => e.message === 'fail #3',
  )
  assert.equal(f.calls(), 3)
})
await check('Q4 retry：shouldRetry 回傳 false → 不重試', async () => {
  let calls = 0
  await assert.rejects(
    retry(
      async () => {
        calls++
        throw new Error('fatal')
      },
      { retries: 5, delayMs: 5, shouldRetry: (e) => (e as Error).message !== 'fatal' },
    ),
    /fatal/,
  )
  assert.equal(calls, 1)
})
await check('Q4 retry：指數退避（30 → 60ms），且最後一次失敗後不多等', async () => {
  const f = flaky(99)
  const t = Date.now()
  await retry(f.fn, { retries: 2, delayMs: 30, factor: 2 }).catch(() => {})
  const elapsed = Date.now() - t
  assert.ok(elapsed >= 85, `等太少了：應約 90ms，實際 ${elapsed}ms`)
  assert.ok(
    elapsed < 160,
    `等太久了：應約 90ms，實際 ${elapsed}ms（最後一次失敗後是不是又多等了？）`,
  )
})

console.log(`\n${passed}/${total} 通過`)
