// 執行：node async/05-quiz-2.ts
// 一份考卷四題，由簡到難。每寫完一題就可以先跑一次看分數，不用等全部寫完。
// 跟 03 / 04 不同題材：這份考「Promise 建構子的坑」、「事件迴圈的順序」、「併發上限」、「排隊上鎖」。
// 答案沒有放在檔案裡 —— 寫完（或卡住）再叫我批改 / 講解。
//
// 規則：
//   - 只改「作答區」，「測試」區不要動
//   - 不能裝套件，純 TS / Node 內建

import assert from 'node:assert/strict'

const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms))

// ================================================================
// Q1（找 bug · 暖身）new Promise(async ...)
// ================================================================
// loadConfig 先讀檔案內容、再 JSON.parse 成物件。目前的版本在「正常情況」下沒問題，
// 但只要出一點狀況，呼叫端就會：永遠等不到結果（promise 卡在 pending），
// 而且 Node 還會噴 unhandledRejection。請修好，要求：
//   1) 讀取成功、內容是合法 JSON → resolve 解析後的物件
//   2) read() reject → loadConfig 也要 reject，而且是「同一個錯誤」
//   3) 內容不是合法 JSON → reject（SyntaxError），不能卡住
//   4) read() 如果是「同步 throw」（不是回傳 rejected promise）→ 一樣要變成 reject，
//      loadConfig 本身不能同步噴出錯誤
//   5) 任何情況都不能留下沒人接的 rejection

export type Config = Record<string, unknown>

export async function loadConfig(read: () => Promise<string>): Promise<Config> {
  const text = await read()
  return JSON.parse(text)
}

// ================================================================
// Q2（預測輸出）事件迴圈：誰先誰後
// ================================================================
// 不要先執行！讀 runQ2()，把最後 logs 陣列的內容「依序」填進 q2Answer。
// 說明：
//   - 整段 scenario 是在一個 setTimeout 的 callback 裡開始執行的（它本身就是一個全新的 macrotask），
//     所以不用煩惱「主程式 / 模組」層級的特例。
//   - 'timer2' 是在 timer 的 callback 裡「再排」的 setTimeout 0；
//     'immediate' 是在同一個 callback 裡排的 setImmediate。
//   - slow 和 fast 的差別只有一個：slow 在 async 函式裡 return 的是一個 promise。
// 提示：同樣是「馬上就能完成」的 promise，需要的 microtask 輪數不一定一樣。

const q2Answer: string[] = [
  // 例：'timer',
]

async function runQ2() {
  const logs: string[] = []
  const log = (s: string) => void logs.push(s)

  const fast = async () => 'f'
  const slow = async () => Promise.resolve('s')

  await new Promise<void>((done) => {
    setTimeout(() => {
      log('timer')
      setTimeout(() => log('timer2'), 0)
      setImmediate(() => log('immediate'))
      process.nextTick(() => log('tick'))
      queueMicrotask(() => log('micro'))

      slow().then(() => log('slow'))
      fast().then(() => log('fast'))
      Promise.resolve()
        .then(() => log('p1'))
        .then(() => log('p2'))
        .then(() => log('p3'))
        .then(() => log('p4'))

      log('sync end')
    }, 0)
    setTimeout(done, 30)
  })

  return logs
}

// ================================================================
// Q3（實作）mapLimit —— 有併發上限的 map
// ================================================================
// 情境：要對 500 檔股票各打一次 API。Promise.all(items.map(fn)) 會一口氣 500 個一起發，
// 對方會擋你；一個一個發又太慢。要的是「最多同時 limit 個」。
//
// 實作 mapLimit(items, limit, fn)：
//   1) 任何時刻「進行中」的 fn 不超過 limit 個；一有空位就馬上補下一個
//      （不是「一批 limit 個、等整批做完再下一批」—— 慢的那個會拖住整批）
//   2) 回傳陣列的順序 = items 的順序（不是完成順序）；fn 會收到 (item, index)
//   3) 任一個 fn reject → mapLimit 要「馬上」reject 那個錯誤（不用等其他還在跑的），
//      而且從那一刻起不能再啟動新的 fn（已經在跑的不用管它）
//   4) fn 如果是「同步 throw」→ 一樣視為 reject
//   5) items 是空陣列 → resolve []
//   6) limit 小於 1（或不是數字）→ reject new RangeError(...)；limit 比 items 還大、或是 Infinity 都沒問題
//   7) 不能留下沒人接的 rejection（例如失敗之後，其他還在跑的 fn 稍後也失敗了）

export async function mapLimit<T, R>(
  items: readonly T[],
  limit: number,
  fn: (item: T, index: number) => Promise<R>,
): Promise<R[]> {
  void items
  void limit
  void fn
  throw new Error('TODO')
}

// ================================================================
// Q4（實作）createKeyedLock —— 同一個 key 排隊、不同 key 並行
// ================================================================
// 情境：同一個使用者的「讀餘額 → 扣款 → 寫回」中間夾著 await，兩個請求同時進來就會丟更新
// （都讀到 100、都寫回 90）。要的是：同一個 key（例如 userId）的操作一個一個排隊，
// 不同 key 之間彼此不影響。
//
// 實作 createKeyedLock()，回傳 { run, size }：
//   run(key, task)：
//     1) 同一個 key 的 task 依呼叫順序（FIFO）「一個接一個」執行；
//        前一個「完全結束」之後，才會去「呼叫」下一個 task（不是先呼叫、再等結果）
//     2) 不同 key 互不等待，可以同時進行
//     3) 回傳 task 自己的結果；task 可以回傳 promise，也可以直接回傳一般值
//     4) task reject（或同步 throw）→ 只有「它自己」的呼叫端會 reject；
//        後面排隊的 task 照常執行，不能被它卡死
//   size()：目前「還有 task 在跑或在排隊」的 key 有幾個
//     5) 同一個 key 排了很多個也只算 1；全部做完後要回到 0（不能讓內部的 Map 越長越大）
//   6) 不能留下沒人接的 rejection

export interface KeyedLock {
  run<T>(key: string, task: () => Promise<T> | T): Promise<T>
  size(): number
}

export function createKeyedLock(): KeyedLock {
  const map = new Map()

  return {
    run(key) {
      if (!tasks) map.set(key, [])
      const tasks = map.get(key)
    },
    size() {
      return map.size
    },
  }
}

// ================================================================
// 測試（不要改）
// ================================================================

// 收集沒人接的 rejection，最後一項測試統一檢查
const unhandled: unknown[] = []
process.on('unhandledRejection', (e) => void unhandled.push(e))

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

// 先掛一個空的 catch，避免「測試自己」在 assert 失敗提早離開時製造 unhandled rejection
const quiet = <T>(p: Promise<T>) => (p.catch(() => {}), p)

// 在 ms 毫秒內看這個 promise 的結局；等不到就當作卡住（pending）
type Outcome<T> =
  | { status: 'fulfilled'; value: T }
  | { status: 'rejected'; reason: unknown }
  | { status: 'pending' }
function outcome<T>(p: Promise<T>, ms = 100): Promise<Outcome<T>> {
  return Promise.race([
    p.then(
      (value) => ({ status: 'fulfilled', value }) as const,
      (reason) => ({ status: 'rejected', reason }) as const,
    ),
    sleep(ms).then(() => ({ status: 'pending' }) as const),
  ])
}

// ---------- Q1 ----------
await check('Q1 loadConfig：合法 JSON → resolve 解析後的物件', async () => {
  const v = await loadConfig(async () => '{"port":3000}')
  assert.deepEqual(v, { port: 3000 })
})
await check('Q1 loadConfig：read() reject → 同一個錯誤 reject', async () => {
  const err = new Error('disk error')
  const r = await outcome(
    loadConfig(async () => {
      throw err
    }),
  )
  assert.notEqual(r.status, 'pending', 'promise 一直卡在 pending —— 錯誤被吃掉了')
  assert.equal(r.status, 'rejected')
  assert.equal((r as { reason: unknown }).reason, err)
})
await check('Q1 loadConfig：不是合法 JSON → reject SyntaxError', async () => {
  const r = await outcome(loadConfig(async () => '{not json'))
  assert.notEqual(r.status, 'pending', 'promise 一直卡在 pending —— JSON.parse 的錯誤沒人接')
  assert.equal(r.status, 'rejected')
  assert.ok((r as { reason: unknown }).reason instanceof SyntaxError, '應該是 SyntaxError')
})
await check('Q1 loadConfig：read() 同步 throw → reject（本身不能同步噴錯）', async () => {
  let p: Promise<Config>
  try {
    p = loadConfig(() => {
      throw new Error('sync boom')
    })
  } catch {
    assert.fail('loadConfig 不能同步 throw，要回傳一個 rejected promise')
  }
  const r = await outcome(p)
  assert.notEqual(r.status, 'pending', 'promise 一直卡在 pending')
  assert.equal(r.status, 'rejected')
  assert.match(((r as { reason: Error }).reason as Error).message, /sync boom/)
})

// ---------- Q2 ----------
await check('Q2 輸出順序', async () => {
  const actual = await runQ2()
  assert.ok(q2Answer.length > 0, '還沒作答')
  const i = actual.findIndex((v, idx) => v !== q2Answer[idx])
  assert.ok(
    i === -1 && actual.length === q2Answer.length,
    i === -1 ? `項數不對（應該要有 ${actual.length} 項）` : `第 ${i + 1} 項不對`,
  )
})

// ---------- Q3 ----------
function tracker() {
  let running = 0
  let peak = 0
  const started: number[] = []
  const work = <R>(index: number, ms: number, value: R) => {
    started.push(index)
    running++
    peak = Math.max(peak, running)
    return sleep(ms).then(() => {
      running--
      return value
    })
  }
  return { work, started, peak: () => peak }
}

await check('Q3 mapLimit：同時進行數不超過 limit（而且有用滿）', async () => {
  const t = tracker()
  const items = Array.from({ length: 10 }, (_, i) => i)
  await mapLimit(items, 3, (n) => t.work(n, 10, n))
  assert.equal(t.peak(), 3, `同時最多應該是 3 個，實際 ${t.peak()}`)
})
await check('Q3 mapLimit：結果順序 = items 順序，fn 收到 (item, index)', async () => {
  const delays = [50, 5, 30, 1, 20]
  const out = await mapLimit(delays, 3, async (ms, i) => {
    await sleep(ms)
    return `${i}:${ms}`
  })
  assert.deepEqual(out, ['0:50', '1:5', '2:30', '3:1', '4:20'])
})
await check('Q3 mapLimit：有空位就補（不是一批一批等）', async () => {
  const t0 = Date.now()
  // 依序是 80 / 20 / 20 / 20 / 20，limit 2：
  //   有空位就補 → 一邊跑 80，另一邊跑 4 個 20 → 約 80ms
  //   一批一批 → 80 + 20 + 20 = 120ms
  await mapLimit([80, 20, 20, 20, 20], 2, (ms) => sleep(ms))
  const elapsed = Date.now() - t0
  assert.ok(elapsed >= 70, `太快了（${elapsed}ms），有地方不對`)
  assert.ok(elapsed < 105, `應該約 80ms，實際 ${elapsed}ms —— 是不是在等整批做完才補下一批？`)
})
await check('Q3 mapLimit：失敗 → 馬上 reject，而且不再啟動新的 fn', async () => {
  const started: number[] = []
  const t0 = Date.now()
  const p = quiet(
    mapLimit([0, 1, 2, 3, 4, 5], 2, async (n) => {
      started.push(n)
      if (n === 0) {
        await sleep(40)
        throw new Error('late') // 失敗之後才失敗的，不能變成 unhandledRejection
      }
      await sleep(10)
      throw new Error('first')
    }),
  )
  await assert.rejects(p, (e: Error) => e.message === 'first')
  const elapsed = Date.now() - t0
  assert.ok(elapsed < 30, `應該約 10ms 就 reject，實際 ${elapsed}ms —— 是不是等其他的跑完才 reject？`)
  await sleep(80) // 等 0 號也跑完，看看有沒有偷偷補新的
  assert.deepEqual(started, [0, 1], `失敗之後不該再啟動新的，實際啟動了 ${JSON.stringify(started)}`)
})
await check('Q3 mapLimit：fn 同步 throw → reject', async () => {
  const r = await outcome(
    mapLimit([1, 2, 3], 2, ((n: number) => {
      if (n === 2) throw new Error('sync boom')
      return sleep(5).then(() => n)
    }) as (n: number) => Promise<number>),
  )
  assert.notEqual(r.status, 'pending', 'promise 一直卡在 pending')
  assert.equal(r.status, 'rejected')
  assert.match(((r as { reason: Error }).reason as Error).message, /sync boom/)
})
await check('Q3 mapLimit：空陣列 → []；limit 大於 items、Infinity 都可以', async () => {
  assert.deepEqual(await mapLimit([], 3, async (x: number) => x), [])
  assert.deepEqual(await mapLimit([1, 2], 10, async (x) => x * 2), [2, 4])
  assert.deepEqual(await mapLimit([1, 2, 3], Infinity, async (x) => x * 2), [2, 4, 6])
})
await check('Q3 mapLimit：limit < 1 → reject RangeError', async () => {
  for (const bad of [0, -1, NaN]) {
    const r = await outcome(mapLimit([1, 2], bad, async (x) => x))
    assert.equal(r.status, 'rejected', `limit=${bad} 應該要 reject，實際 ${r.status}`)
    assert.ok((r as { reason: unknown }).reason instanceof RangeError, `limit=${bad} 應該是 RangeError`)
  }
})

// ---------- Q4 ----------
const jobOf =
  (events: string[]) =>
  (name: string, ms: number) =>
  async () => {
    events.push(`${name}:start`)
    await sleep(ms)
    events.push(`${name}:end`)
  }

await check('Q4 createKeyedLock：同一個 key 一個接一個（FIFO），前一個結束才輪下一個', async () => {
  const lock = createKeyedLock()
  const events: string[] = []
  const job = jobOf(events)
  await Promise.all([
    lock.run('a', job('1', 30)),
    lock.run('a', job('2', 10)),
    lock.run('a', job('3', 0)),
  ])
  assert.deepEqual(events, ['1:start', '1:end', '2:start', '2:end', '3:start', '3:end'])
})
await check('Q4 createKeyedLock：不同 key 同時進行', async () => {
  const lock = createKeyedLock()
  const t0 = Date.now()
  await Promise.all(['a', 'b', 'c'].map((k) => lock.run(k, () => sleep(40))))
  const elapsed = Date.now() - t0
  assert.ok(elapsed < 90, `三個不同 key 應該同時跑（約 40ms），實際 ${elapsed}ms`)
})
await check('Q4 createKeyedLock：讀-改-寫中間夾 await，也不會丟更新', async () => {
  const lock = createKeyedLock()
  const store = { n: 0 }
  await Promise.all(
    Array.from({ length: 10 }, (_, i) =>
      lock.run('counter', async () => {
        const v = store.n
        await sleep(1 + (i % 3))
        store.n = v + 1
      }),
    ),
  )
  assert.equal(store.n, 10, `應該是 10，實際 ${store.n} —— 更新被蓋掉了`)
})
await check('Q4 createKeyedLock：回傳 task 的結果（promise 或一般值都行）', async () => {
  const lock = createKeyedLock()
  assert.equal(await lock.run('k', async () => 'async'), 'async')
  assert.equal(await lock.run('k', () => 'plain'), 'plain')
})
await check('Q4 createKeyedLock：task 失敗只影響自己，後面的照常執行', async () => {
  const lock = createKeyedLock()
  const order: string[] = []
  const r = await Promise.allSettled([
    lock.run('k', async () => {
      order.push('t1')
      await sleep(5)
      throw new Error('boom')
    }),
    lock.run('k', async () => {
      order.push('t2')
      return 'ok'
    }),
    lock.run('k', () => {
      order.push('t3')
      throw new Error('sync boom') // 不是 async 函式，同步 throw
    }),
    lock.run('k', () => {
      order.push('t4')
      return 4
    }),
  ])
  assert.deepEqual(order, ['t1', 't2', 't3', 't4'], '失敗的 task 不該讓後面的 task 被跳過或卡住')
  assert.equal(r[0].status, 'rejected')
  assert.match(((r[0] as PromiseRejectedResult).reason as Error).message, /boom/)
  assert.equal((r[1] as PromiseFulfilledResult<string>).value, 'ok')
  assert.equal(r[2].status, 'rejected')
  assert.match(((r[2] as PromiseRejectedResult).reason as Error).message, /sync boom/)
  assert.equal((r[3] as PromiseFulfilledResult<number>).value, 4)
})
await check('Q4 createKeyedLock：前面排隊的還沒做完時才加入的，也要排在最後', async () => {
  const lock = createKeyedLock()
  const events: string[] = []
  const job = jobOf(events)
  const p1 = lock.run('a', job('1', 20))
  const p2 = lock.run('a', job('2', 40))
  await p1
  await sleep(10) // 此時 1 已結束、2 正在跑
  const p3 = lock.run('a', job('3', 0)) // 這時才來，必須等 2 做完
  await Promise.all([p2, p3])
  assert.deepEqual(events, ['1:start', '1:end', '2:start', '2:end', '3:start', '3:end'])
})
await check('Q4 createKeyedLock：size() 只算還有事的 key，做完（含失敗）都要歸零', async () => {
  const lock = createKeyedLock()
  assert.equal(lock.size(), 0)
  const ps = [
    lock.run('a', () => sleep(20)),
    lock.run('a', () => sleep(20)),
    lock.run('b', () => sleep(20)),
  ]
  assert.equal(lock.size(), 2, '有 a、b 兩個 key 還有事 → 2（同一個 key 排很多個也只算 1）')
  await Promise.all(ps)
  await sleep(10)
  assert.equal(lock.size(), 0, '全部做完了，size 應該回到 0')

  await lock
    .run('c', async () => {
      throw new Error('x')
    })
    .catch(() => {})
  await sleep(10)
  assert.equal(lock.size(), 0, 'task 失敗之後 key 也要清掉')
  assert.equal(await lock.run('a', async () => 'again'), 'again', '清掉之後同一個 key 還能再用')
})

// ---------- 最後：整份跑完沒有 unhandledRejection ----------
await check('整份測試跑完沒有任何 unhandledRejection', async () => {
  await sleep(30) // unhandledRejection 要等 microtask 清空後才會觸發
  assert.equal(
    unhandled.length,
    0,
    `有 ${unhandled.length} 個 rejection 沒人接：${unhandled.map((e) => (e as Error)?.message).join(', ')}`,
  )
})

console.log(`\n${passed}/${total} 通過`)
