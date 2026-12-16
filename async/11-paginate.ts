// 執行：node async/11-paginate.ts
// 一題實作題，分三步（★★，新主題：async generator）。答案沒有放在檔案裡 —— 寫完（或卡住）再叫我批改 / 提示。
//
// 規則：
//   - 只改「作答區」，「測試」區不要動
//   - 不能裝套件，純 TS / Node 內建
//   - 第 1 步先用普通的迴圈寫；第 2 步才換成 generator

import assert from 'node:assert/strict'

const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms))

// ================================================================
// 題目：一頁一頁拿 —— 分頁 API 的三種拿法
// ================================================================
// 情境：成交紀錄有幾千筆，後端不會一次給完，一次只給一頁。
// 每一頁都會告訴你「下一頁要帶什麼 cursor」；沒有下一頁，就給 null。
//
// ── 你會拿到什麼 ──────────────────────────────────────────────
//
//   fetchPage(cursor)   一個函式，呼叫它才會真的去抓一頁，拿到一個 promise
//                       第一頁：cursor 傳 undefined（什麼都不帶）
//                       其他頁：cursor 帶「上一頁回給你的 nextCursor」
//
//   抓回來的那一頁長這樣：{ items: 這一頁的資料（陣列）, nextCursor: 下一頁的 cursor，或 null }
//
// ── 後端長這樣（共 7 筆，一頁 3 筆）───────────────────────────
//
//   fetchPage(undefined) → { items: [1, 2, 3], nextCursor: 'p2' }
//   fetchPage('p2')      → { items: [4, 5, 6], nextCursor: 'p3' }
//   fetchPage('p3')      → { items: [7],       nextCursor: null }     ← null = 最後一頁
//
// ── 要寫三個函式 ──────────────────────────────────────────────
//
//   fetchAll(fetchPage)      全部抓完，回傳 [1, 2, 3, 4, 5, 6, 7]
//   paginate(fetchPage)      一筆一筆「吐」出來，用 for await 拿
//   takeFirst(n, source)     從 paginate 這種來源拿前 n 筆就停
//
// ── 第 1 步的中文步驟（fetchAll）──────────────────────────────
//
//   結果 = []，cursor = undefined
//   一直重複：
//       等 fetchPage(cursor) 回來
//       把這一頁的 items 全部放進結果
//       nextCursor 是 null → 結束，回傳結果
//       否則 cursor = nextCursor，再來一輪
//
// ── 分三步，每做完一步可以跑一次看分數 ────────────────────────
//
//   第 1 步（fetchAll：全部抓完）
//     第一次 fetchPage(undefined)，之後帶上一頁給的 nextCursor
//     一次只抓一頁（下一頁的 cursor 要等這頁回來才知道）
//     某一頁失敗 → reject 那個錯誤，後面的頁不抓
//     注意：items 是空陣列，不代表沒有下一頁 —— 要不要繼續，只看 nextCursor
//
//   第 2 步（paginate：一筆一筆吐，用到才抓）
//     吐出來的順序和 fetchAll 的結果一樣
//     「用到才抓」：呼叫 paginate(...) 時什麼都不抓；拿完第 1 頁的最後一筆、
//     還沒有人要下一筆之前，不能先去抓第 2 頁
//     某一頁失敗 → 前面頁的資料照樣拿得到，輪到那一頁時，for await 才丟出錯誤
//
//     for await (const x of paginate(fetchPage)) { console.log(x) } 的過程：
//
//       抓第 1 頁           ← 一開始要第 1 筆，才去抓
//       印 1   印 2   印 3
//       抓第 2 頁           ← 要第 4 筆的時候才去抓，不是印 3 之前就先抓好
//       印 4   印 5   印 6
//       抓第 3 頁
//       印 7
//       結束                ← nextCursor 是 null，沒有下一頁了
//
//     如果印 2 的時候 break：第 2、3 頁從頭到尾都不會被抓
//
//   第 3 步（takeFirst：拿夠了就停）
//     從任何 async iterable 拿前 n 筆，回傳陣列；不夠 n 筆就有多少回多少
//     拿到第 n 筆就要停，不能再多拉一筆（多拉一筆，可能就多抓一頁）
//     來源就算是「永遠拿不完」的，也要能停；來源被提早結束時，它的 finally 要跑到
//
//       takeFirst(4, paginate(fetchPage))  → [1, 2, 3, 4]    只抓第 1、2 頁
//       takeFirst(3, paginate(fetchPage))  → [1, 2, 3]       只抓第 1 頁
//       takeFirst(0, paginate(fetchPage))  → []              一頁都不抓
//
// ── 會用到的語法 ──────────────────────────────────────────────
//
//   第 1 步
//     let cursor: string | undefined = undefined
//     while (true) { ... await fetchPage(cursor) ... }
//     results.push(...page.items)           把一個陣列的東西全部加進去
//
//   第 2 步：async generator（非同步產生器）
//     async function* gen() {               // function 後面多一顆 *
//       yield 1                             // yield =「吐出一筆」，然後停在這裡，有人要下一筆才繼續往下跑
//       await sleep(10)                     // 裡面照常可以 await
//       yield 2
//     }
//     for await (const x of gen()) {        // 用 for await 一筆一筆拿
//       console.log(x)                      // 先印 1，再印 2
//       if (x === 1) break                  // break = 不要了，gen 會停在 yield 那裡，後面的程式不會再跑
//     }
//     重點：generator 是「被拉著走」的 —— 呼叫 gen() 的時候什麼都還沒跑，
//     要有人 for await（或 .next()）才會往下跑到下一個 yield。這就是「用到才抓」。
//
//   第 3 步
//     for await (const x of source) { ... break }
//     提示：想清楚「檢查數量」要放在拉一筆之前還是之後，n = 0 的時候會不一樣。
//
// 想一想：fetchAll 明明比較簡單，為什麼還需要 paginate？
// （想想「只要最新 5 筆」、「使用者滑到哪，才載到哪」）

// ================================================================
// 作答區
// ================================================================

export type Page<T> = { items: T[]; nextCursor: string | null }
export type FetchPage<T> = (cursor?: string) => Promise<Page<T>>

export async function fetchAll<T>(fetchPage: FetchPage<T>): Promise<T[]> {
  const result: T[] = []
  let cursor: string | undefined = undefined
  while (true) {
    const page = await fetchPage(cursor)
    result.push(...page.items)
    if (page.nextCursor === null) {
      return result
    }
    cursor = page.nextCursor
  }
}

export async function* paginate<T>(fetchPage: FetchPage<T>): AsyncGenerator<T> {
  let cursor: string | undefined = undefined
  while (true) {
    const page = await fetchPage(cursor)
    yield* page.items
    if (page.nextCursor === null) {
      return
    }
    cursor = page.nextCursor
  }
}

export async function takeFirst<T>(n: number, source: AsyncIterable<T>): Promise<T[]> {
  const result: T[] = []
  if (n <= 0) {
    return result
  }
  for await (const x of source){
    result.push(x)
    if (result.length >= n) {
      return result
    }
  }
  return result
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

// 把一個 async iterable 全部拿完，放進陣列
async function collect<T>(source: AsyncIterable<T>): Promise<T[]> {
  const out: T[] = []

  for await (const x of source) out.push(x)

  return out
}

// 假的分頁 API：pages 是每一頁的資料，cursor 依序是 undefined、'p2'、'p3'……
//   failAt = 第幾頁（從 0 算）要失敗
function mockApi<T>(pages: T[][], options: { failAt?: number } = {}) {
  const cursors: (string | undefined)[] = []
  let running = 0
  let maxRunning = 0

  const fetchPage: FetchPage<T> = async (cursor) => {
    cursors.push(cursor)
    maxRunning = Math.max(maxRunning, ++running)
    await sleep(5)
    running--

    const index = cursor === undefined ? 0 : Number(cursor.slice(1)) - 1

    if (index === options.failAt) throw new Error(`第 ${index + 1} 頁壞了`)

    const items = pages[index]

    if (!items) throw new Error(`沒有這一頁：${cursor}`)

    return { items, nextCursor: index + 1 < pages.length ? `p${index + 2}` : null }
  }

  return {
    fetchPage,
    cursors: () => cursors,
    calls: () => cursors.length,
    maxRunning: () => maxRunning,
  }
}

const SEVEN = () => mockApi([[1, 2, 3], [4, 5, 6], [7]])

await check('第 1 步：三頁 → 全部攤平成一個陣列，順序照頁序', async () => {
  const api = SEVEN()

  assert.deepEqual(await valueOf(fetchAll(api.fetchPage)), [1, 2, 3, 4, 5, 6, 7])
})

await check('第 1 步：第一次不帶 cursor，之後帶上一頁給的；到 null 就不再抓', async () => {
  const api = SEVEN()

  await valueOf(fetchAll(api.fetchPage))
  await sleep(30)

  assert.deepEqual(api.cursors(), [undefined, 'p2', 'p3'])
  assert.equal(api.maxRunning(), 1, '同時有好幾頁在抓')
})

await check('第 1 步：只有一頁、而且是空的 → []', async () => {
  const api = mockApi([[]])

  assert.deepEqual(await valueOf(fetchAll(api.fetchPage)), [])
  assert.equal(api.calls(), 1)
})

await check('第 1 步：中間有一頁是空的，但還有下一頁 → 要繼續抓', async () => {
  const api = mockApi([[1], [], [2]])

  assert.deepEqual(await valueOf(fetchAll(api.fetchPage)), [1, 2])
})

await check('第 1 步：第 2 頁失敗 → reject 那個錯誤，第 3 頁不抓', async () => {
  const api = mockApi([[1, 2, 3], [4, 5, 6], [7]], { failAt: 1 })
  const err = await reasonOf(fetchAll(api.fetchPage))

  assert.equal(err.message, '第 2 頁壞了')

  await sleep(30)

  assert.equal(api.calls(), 2, `應該只抓 2 頁，實際 ${api.calls()} 頁`)
})

await check('第 2 步：for await 一筆一筆拿，順序跟 fetchAll 一樣', async () => {
  const api = SEVEN()

  assert.deepEqual(await valueOf(collect(paginate(api.fetchPage))), [1, 2, 3, 4, 5, 6, 7])
  assert.equal(api.calls(), 3)
})

await check('第 2 步：用到才抓 —— 呼叫 paginate 不抓；拿完第 1 頁的 3 筆還是只抓過 1 頁', async () => {
  const api = SEVEN()
  const it = paginate(api.fetchPage)

  await sleep(20)

  assert.equal(api.calls(), 0, '還沒有人要資料，就先去抓了')

  const got: unknown[] = []

  for (let i = 0; i < 3; i++) got.push((await it.next()).value)

  assert.deepEqual(got, [1, 2, 3])

  await sleep(30)

  assert.equal(api.calls(), 1, `拿完第 1 頁、還沒要第 4 筆，不該去抓第 2 頁（實際抓了 ${api.calls()} 頁）`)
  assert.equal((await it.next()).value, 4)
  assert.equal(api.calls(), 2)

  await it.return(undefined)
})

await check('第 2 步：拿第 1 筆就 break → 只抓過第 1 頁', async () => {
  const api = SEVEN()
  let first: unknown

  for await (const x of paginate(api.fetchPage)) {
    first = x
    break
  }

  await sleep(30)

  assert.equal(first, 1)
  assert.equal(api.calls(), 1)
})

await check('第 2 步：中間有空的頁 → 跳過，繼續往下', async () => {
  const api = mockApi([[1], [], [], [2]])

  assert.deepEqual(await valueOf(collect(paginate(api.fetchPage))), [1, 2])
})

await check('第 2 步：第 2 頁壞了 → 第 1 頁的 3 筆照樣拿到，然後才丟出錯誤', async () => {
  const api = mockApi([[1, 2, 3], [4, 5, 6]], { failAt: 1 })
  const got: number[] = []
  let error: unknown

  try {
    for await (const x of paginate(api.fetchPage)) got.push(x)
  } catch (e) {
    error = e
  }

  assert.deepEqual(got, [1, 2, 3])
  assert.equal((error as Error | undefined)?.message, '第 2 頁壞了')
})

await check('第 3 步：取前 4 筆 → [1, 2, 3, 4]，只抓 2 頁', async () => {
  const api = SEVEN()

  assert.deepEqual(await valueOf(takeFirst(4, paginate(api.fetchPage))), [1, 2, 3, 4])
  await sleep(30)

  assert.equal(api.calls(), 2, `應該只抓 2 頁，實際 ${api.calls()} 頁`)
})

await check('第 3 步：剛好取 3 筆 → 拿夠就停，不能多拉一筆（多拉就會去抓第 2 頁）', async () => {
  const api = SEVEN()

  assert.deepEqual(await valueOf(takeFirst(3, paginate(api.fetchPage))), [1, 2, 3])
  await sleep(30)

  assert.equal(api.calls(), 1, `應該只抓 1 頁，實際 ${api.calls()} 頁`)
})

await check('第 3 步：n = 0 → [] ，一筆都不用拉', async () => {
  const api = SEVEN()

  assert.deepEqual(await valueOf(takeFirst(0, paginate(api.fetchPage))), [])
  await sleep(30)

  assert.equal(api.calls(), 0, `一頁都不該抓，實際抓了 ${api.calls()} 頁`)
})

await check('第 3 步：來源不夠 n 筆 → 有多少回多少', async () => {
  const api = SEVEN()

  assert.deepEqual(await valueOf(takeFirst(100, paginate(api.fetchPage))), [1, 2, 3, 4, 5, 6, 7])
})

await check('第 3 步：來源永遠拿不完也能停，而且來源的 finally 要跑到', async () => {
  let closed = false

  async function* naturals() {
    try {
      let i = 1

      while (true) {
        await sleep(1)
        yield i++
      }
    } finally {
      closed = true
    }
  }

  assert.deepEqual(await valueOf(takeFirst(3, naturals())), [1, 2, 3])
  assert.equal(closed, true, '提前結束時，來源的 finally 沒有跑到（用 for await + break 就會自動處理）')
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

// 來源永遠拿不完的測試，在寫錯時會留下背景工作；印完分數就直接結束
process.exit(0)
