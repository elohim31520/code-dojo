// 執行：node async/17-load-all.ts
// 一題實作題，分三步（★★）。答案沒有放在檔案裡 —— 寫完（或卡住）再叫我批改 / 提示。
//
// 規則：
//   - 只改「作答區」，「測試」區不要動
//   - 不能裝套件，純 TS / Node 內建

import assert from 'node:assert/strict'

const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms))

// ================================================================
// 題目：loadAll —— 首頁的區塊一起載入
// ================================================================
// 情境：首頁有持股、股價、新聞三個區塊，各打一支 API。
// 要「同時」打（一個等一個太慢），其中一支壞掉，不能整頁白掉，
// 畫面上還要顯示「載入中 2/3」。
// 13 題是一張傳完才傳下一張，這題相反：一次全部出發。
//
// ── 你會拿到什麼 ──────────────────────────────────────────────
//
//   loaders       函式陣列。每個函式呼叫一次 = 打一支 API，回傳 promise
//   onProgress    每完成一支就呼叫一次：onProgress(完成幾支, 總共幾支)
//                 可能沒給（undefined），第 3 步才用到
//
// ── 回傳什麼 ──────────────────────────────────────────────────
//
//   一個陣列，每個 loader 一筆，順序跟 loaders 一樣。每一筆長這兩種之一：
//
//     { ok: true,  value: 資料 }     // 這支成功
//     { ok: false, error: 錯誤 }     // 這支失敗
//
// ── 跑起來長這樣 ──────────────────────────────────────────────
//
//   loadAll([getHoldings, getPrices, getNews], onProgress)
//
//   0 秒   三支同時出發
//   1 秒   getNews 失敗        → onProgress(1, 3)
//   2 秒   getHoldings 成功    → onProgress(2, 3)
//   3 秒   getPrices 成功      → onProgress(3, 3)
//   3 秒   resolve [持股成功, 股價成功, 新聞失敗]   ← 照傳進來的順序，不是完成順序
//
// ── 中文步驟 ──────────────────────────────────────────────────
//
//   準備一個計數器
//   每個 loader 各自做下面這些（用 map，一次全部出發）：
//       呼叫它，等它好
//       成功 → 回傳成功的結果
//       失敗 → 回傳失敗的結果
//       不管成功失敗 → 計數 +1，回報進度
//   用 Promise.all 等全部做完，回傳結果陣列
//
// ── 分三步，每做完一步可以跑一次看分數 ────────────────────────
//
//   第 1 步（一起出發）
//     全部同時開始，不是一個等一個
//     全部成功 → 照 loaders 的順序回傳 { ok: true, value }
//     loaders 是空的 → 回傳 []
//
//   第 2 步（壞一支不影響其他）
//     失敗的那支記 { ok: false, error }，error 是「原本那個」物件
//     就算它最早失敗，也要等其他支都好了才回傳
//     loader 直接 throw（沒回傳 promise）也算失敗
//
//   第 3 步（進度）
//     每完成一支（成功或失敗）就 onProgress(完成幾支, 總共幾支)
//     是「完成的當下」回報，不是全部好了才一起報
//
// ── 會用到的語法 ──────────────────────────────────────────────
//
//   const promises = list.map(async (x) => { ... })
//       每一項各自開始跑，得到一個「promise 的陣列」
//
//   const results = await Promise.all(promises)
//       等全部完成，結果的順序跟原本陣列一樣
//
//   onProgress?.(1, 3)     有給才呼叫，沒給就什麼都不做
//
//   下面這段可以直接貼到一個檔案跑：
//
//     const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
//     const results = await Promise.all(
//       [300, 100, 200].map(async (ms) => {
//         await sleep(ms)
//         console.log('好了', ms)        // 100、200、300：誰快誰先
//         return ms
//       }),
//     )
//     console.log(results)               // [300, 100, 200]：順序不變
//
// 想一想：13 題用 for + await，這題用 map + Promise.all。三支 API 各要 1 秒，兩種寫法各等多久？

export type LoadResult<T> = { ok: true; value: T } | { ok: false; error: unknown }

// ================================================================
// 作答區
// ================================================================

export async function loadAll<T>(
  loaders: (() => Promise<T>)[],
  onProgress?: (done: number, total: number) => void,
): Promise<LoadResult<T>[]> {
  throw new Error('還沒寫')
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
    console.log(`❌ ${name}\n   ${(e as Error | null)?.message ?? `被 reject 了，原因是 ${String(e)}`}`)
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

async function valueOf<T>(p: Promise<T>): Promise<T> {
  const r = await outcome(p)
  if (r.status === 'pending') assert.fail('promise 一直卡在 pending')
  if (r.status === 'rejected') throw r.reason
  return r.value as T
}

// 假 API：load(結果, ms) 做出一個 loader；結果給 Error 就會失敗
function mockApi() {
  let running = 0
  let maxRunning = 0

  const load = (result: string | Error, ms = 10) => async () => {
    maxRunning = Math.max(maxRunning, ++running)
    await sleep(ms)
    running--

    if (result instanceof Error) throw result
    return result
  }

  return { load, maxRunning: () => maxRunning }
}

const success = (value: string) => ({ ok: true, value })

// 檢查某一筆是失敗結果，而且帶的是原本那個錯誤
function assertFailed(result: LoadResult<string> | undefined, error: Error) {
  assert.equal(result?.ok, false, '這一筆應該是 { ok: false, error }')
  assert.ok((result as { error: unknown }).error === error, 'error 要是原本那個錯誤物件')
}

await check('第 1 步：全部成功 → 照傳入的順序回傳', async () => {
  const api = mockApi()
  const loaders = [api.load('持股', 30), api.load('股價', 10), api.load('新聞', 20)]

  assert.deepEqual(await valueOf(loadAll(loaders)), [success('持股'), success('股價'), success('新聞')])
})

await check('第 1 步：三支同時出發', async () => {
  const api = mockApi()

  await valueOf(loadAll([api.load('a'), api.load('b'), api.load('c')]))

  assert.equal(api.maxRunning(), 3, `最多只有 ${api.maxRunning()} 支同時在跑`)
})

await check('第 1 步：空陣列 → []', async () => {
  assert.deepEqual(await valueOf(loadAll<string>([])), [])
})

await check('第 2 步：中間一支失敗 → 記下來，其他照樣拿到', async () => {
  const api = mockApi()
  const boom = new Error('股價掛了')

  const results = await valueOf(loadAll([api.load('a'), api.load(boom), api.load('c')]))

  assert.equal(results.length, 3)
  assert.deepEqual(results[0], success('a'))
  assertFailed(results[1], boom)
  assert.deepEqual(results[2], success('c'))
})

await check('第 2 步：最快的那支失敗 → 還是等其他支好了才回傳', async () => {
  const api = mockApi()
  const boom = new Error('馬上就掛')
  const p = quiet(loadAll([api.load(boom, 5), api.load('b', 40)]))
  const early = await outcome(p, 20)

  assert.equal(early.status, 'pending', '有一支失敗就提早結束了，別支還沒好')

  const results = await valueOf(p)
  assertFailed(results[0], boom)
  assert.deepEqual(results[1], success('b'))
})

await check('第 2 步：loader 直接 throw → 一樣記成失敗', async () => {
  const api = mockApi()
  const boom = new Error('sync boom')
  const broken = (): Promise<string> => {
    throw boom
  }

  const results = await valueOf(loadAll([broken, api.load('b')]))

  assertFailed(results[0], boom)
  assert.deepEqual(results[1], success('b'))
})

await check('第 2 步：全部失敗 → 照樣 resolve', async () => {
  const api = mockApi()
  const first = new Error('a')
  const second = new Error('b')

  const results = await valueOf(loadAll([api.load(first), api.load(second)]))

  assertFailed(results[0], first)
  assertFailed(results[1], second)
})

await check('第 3 步：每完成一支回報一次（失敗也算）', async () => {
  const api = mockApi()
  const calls: number[][] = []
  const loaders = [api.load('a', 30), api.load(new Error('b'), 10), api.load('c', 20)]

  await valueOf(loadAll(loaders, (done, all) => void calls.push([done, all])))

  assert.deepEqual(calls, [
    [1, 3],
    [2, 3],
    [3, 3],
  ])
})

await check('第 3 步：完成的當下就回報，不用等全部', async () => {
  const api = mockApi()
  const calls: number[][] = []
  const p = quiet(
    loadAll([api.load('a', 5), api.load('b', 60)], (done, all) => void calls.push([done, all])),
  )
  const early = await outcome(p, 30)

  if (early.status === 'rejected') throw early.reason
  assert.deepEqual(calls, [[1, 2]], '第一支好了就該回報 (1, 2)')

  await valueOf(p)
  assert.deepEqual(calls, [
    [1, 2],
    [2, 2],
  ])
})

await check('整份跑完沒有任何沒人接的 rejection', async () => {
  await sleep(80)
  assert.ok(passed > 0, '前面還沒有任何一項通過')
  assert.equal(
    leaked.length,
    0,
    `有 ${leaked.length} 個 rejection 沒人接：${leaked.map((e) => (e as Error)?.message).join(', ')}`,
  )
})

console.log(`\n${passed}/${total} 通過`)

process.exit(0)
