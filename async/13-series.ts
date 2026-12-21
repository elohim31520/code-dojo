// 執行：node async/13-series.ts
// 一題實作題，分三步（★★）。答案沒有放在檔案裡 —— 寫完（或卡住）再叫我批改 / 提示。
//
// 規則：
//   - 只改「作答區」，「測試」區不要動
//   - 不能裝套件，純 TS / Node 內建

import assert from 'node:assert/strict'

const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms))

// ================================================================
// 題目：uploadAll —— 照片一張一張傳
// ================================================================
// 情境：使用者一次選了好幾張照片。伺服器怕你同時塞爆它，要求一張傳完才能傳下一張。
// 某一張失敗不要整批放棄；但如果「連續」壞好幾張，多半是網路斷了，就收手。
//
// ── 你會拿到什麼 ──────────────────────────────────────────────
//
//   files      檔名陣列，例如 ['a.jpg', 'b.jpg']
//   upload     上傳「一個」檔案的函式。upload('a.jpg') 回傳 promise
//              （成功 → 圖片網址，失敗 → 錯誤）
//   maxFails   連續失敗幾次就放棄（第 3 步才用到，一定 >= 1）
//
// ── 回傳什麼 ──────────────────────────────────────────────────
//
//   一個陣列，每個檔案一筆，順序跟 files 一樣。每一筆長這兩種之一：
//
//     { ok: true,  value: 網址 }     // 這張成功
//     { ok: false, error: 錯誤 }     // 這張失敗
//
// ── 跑起來長這樣（maxFails = 2）───────────────────────────────
//
//   uploadAll(['a', 'b', 'c', 'd'], upload, 2)
//
//   0 秒  傳 a
//   1 秒  a 成功  → 記下來，傳 b
//   2 秒  b 失敗  → 記下來，傳 c          （連續失敗 1 次）
//   3 秒  c 成功  → 記下來，傳 d          （連續失敗歸零）
//   4 秒  d 成功  → 回傳 4 筆結果
//
//   如果是 b、c 接連失敗（連續 2 次）→ 不傳 d，整個 uploadAll reject c 的錯誤
//
// ── 中文步驟 ──────────────────────────────────────────────────
//
//   準備一個空陣列放結果
//   照順序，一個一個來：
//       上傳這個檔案，等它好
//       成功 → 放一筆成功的結果進陣列
//       失敗 → 放一筆失敗的結果進陣列
//   全部跑完 → 回傳陣列
//
// ── 分三步，每做完一步可以跑一次看分數 ────────────────────────
//
//   第 1 步（一個接一個）
//     前一張傳完，才能傳下一張
//     全部成功 → 回傳每張的 { ok: true, value }
//     files 是空的 → 回傳 []
//
//   第 2 步（壞一張不停）
//     失敗的那張記 { ok: false, error }，繼續傳下一張
//     error 要是 upload 丟出來的「原本那個」物件
//     upload 直接 throw（沒回傳 promise）也算失敗
//
//   第 3 步（連續壞就收手）
//     「連續」失敗達到 maxFails 次 → 後面的不傳了，reject 最後那個錯誤
//     中間只要有一張成功，連續次數就重新數
//
// ── 會用到的語法 ──────────────────────────────────────────────
//
//   const list: number[] = []      空陣列
//   list.push(10)                  往後面放一筆 → [10]
//   for (const file of files) { await ... }     這一圈等完才跑下一圈
//   try { ... } catch (error) { ... }

export type UploadResult<T> = { ok: true; value: T } | { ok: false; error: unknown }

// ================================================================
// 作答區
// ================================================================

export async function uploadAll<T>(
  files: string[],
  upload: (file: string) => Promise<T>,
  maxFails: number,
): Promise<UploadResult<T>[]> {
  const results: UploadResult<T>[] = []
  let errorCount = 0
  for (const file of files) {
    try {
      const res = await upload(file)
      results.push({ ok: true, value: res })
      errorCount = 0
    } catch (error) {
      results.push({ ok: false, error })
      errorCount++
      if (errorCount >= maxFails) {
        throw error
      }
    }
  }
  return results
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

async function reasonOf(p: Promise<unknown>): Promise<Error> {
  const r = await outcome(p)
  if (r.status !== 'rejected') assert.fail(`應該要 reject，實際是 ${r.status}`)
  return r.reason as Error
}

// 假的上傳 API：fail 裡的檔案會失敗；ms 可以指定某個檔案要傳多久
function mockUpload(options: { fail?: string[]; ms?: Record<string, number> } = {}) {
  const calls: string[] = []
  const errors: Record<string, Error> = {}
  let running = 0
  let maxRunning = 0

  const upload = async (file: string) => {
    calls.push(file)
    maxRunning = Math.max(maxRunning, ++running)
    await sleep(options.ms?.[file] ?? 5)
    running--

    if (options.fail?.includes(file)) {
      errors[file] = new Error(`${file} 上傳失敗`)
      throw errors[file]
    }

    return `url/${file}`
  }

  return { upload, calls, errors, maxRunning: () => maxRunning }
}

const success = (file: string) => ({ ok: true, value: `url/${file}` })

// 檢查某一筆是失敗結果，而且帶的是原本那個錯誤
function assertFailed(result: UploadResult<string> | undefined, error: unknown) {
  assert.equal(result?.ok, false, '這一筆應該是 { ok: false, error }')
  assert.equal((result as { error: unknown }).error, error, 'error 要是原本那個錯誤物件')
}

await check('第 1 步：全部成功 → 照順序回傳每一筆', async () => {
  const api = mockUpload({ ms: { a: 20, b: 10, c: 1 } })

  assert.deepEqual(await valueOf(uploadAll(['a', 'b', 'c'], api.upload, 3)), [
    success('a'),
    success('b'),
    success('c'),
  ])
})

await check('第 1 步：一次只傳一張', async () => {
  const api = mockUpload()

  await valueOf(uploadAll(['a', 'b', 'c'], api.upload, 3))

  assert.equal(api.maxRunning(), 1, `同時有 ${api.maxRunning()} 張在傳`)
  assert.deepEqual(api.calls, ['a', 'b', 'c'])
})

await check('第 1 步：空陣列 → []', async () => {
  const api = mockUpload()

  assert.deepEqual(await valueOf(uploadAll([], api.upload, 3)), [])
  assert.deepEqual(api.calls, [])
})

await check('第 2 步：中間一張失敗 → 記下來，後面照傳', async () => {
  const api = mockUpload({ fail: ['b'] })

  const results = await valueOf(uploadAll(['a', 'b', 'c'], api.upload, 3))

  assert.equal(results.length, 3)
  assert.deepEqual(results[0], success('a'))
  assertFailed(results[1], api.errors.b)
  assert.deepEqual(results[2], success('c'))
})

await check('第 2 步：upload 直接 throw → 一樣記成失敗', async () => {
  const boom = new Error('sync boom')
  const upload = (file: string): Promise<string> => {
    if (file === 'a') throw boom
    return Promise.resolve(`url/${file}`)
  }

  const results = await valueOf(uploadAll(['a', 'b'], upload, 3))

  assertFailed(results[0], boom)
  assert.deepEqual(results[1], success('b'))
})

await check('第 2 步：全部失敗但沒到 maxFails → 照樣回傳結果', async () => {
  const api = mockUpload({ fail: ['a', 'b', 'c'] })

  const results = await valueOf(uploadAll(['a', 'b', 'c'], api.upload, 10))

  assert.equal(results.length, 3)
  assertFailed(results[0], api.errors.a)
  assertFailed(results[2], api.errors.c)
})

await check('第 3 步：連續失敗 2 次 → reject 最後那個錯誤，後面不傳', async () => {
  const api = mockUpload({ fail: ['b', 'c'] })

  const err = await reasonOf(uploadAll(['a', 'b', 'c', 'd'], api.upload, 2))

  assert.equal(err, api.errors.c, `要是 c 的錯誤（原本那個物件），實際是「${err.message}」`)
  await sleep(30)
  assert.deepEqual(api.calls, ['a', 'b', 'c'])
})

await check('第 3 步：中間成功就重新數', async () => {
  const api = mockUpload({ fail: ['a', 'c', 'd'] })

  const err = await reasonOf(uploadAll(['a', 'b', 'c', 'd', 'e'], api.upload, 2))

  assert.equal(err, api.errors.d, `c、d 才是連續失敗，實際 reject 的是「${err.message}」`)
  assert.deepEqual(api.calls, ['a', 'b', 'c', 'd'])
})

await check('第 3 步：同樣一張壞掉，maxFails = 10 照傳完、maxFails = 1 馬上停', async () => {
  const loose = mockUpload({ fail: ['b'] })

  assert.equal((await valueOf(uploadAll(['a', 'b', 'c'], loose.upload, 10))).length, 3)

  const strict = mockUpload({ fail: ['b'] })

  assert.equal(await reasonOf(uploadAll(['a', 'b', 'c'], strict.upload, 1)), strict.errors.b)
  assert.deepEqual(strict.calls, ['a', 'b'])
})

await check('整份跑完沒有任何沒人接的 rejection', async () => {
  await sleep(50)
  assert.ok(passed > 0, '前面還沒有任何一項通過')
  assert.equal(
    leaked.length,
    0,
    `有 ${leaked.length} 個 rejection 沒人接：${leaked.map((e) => (e as Error)?.message).join(', ')}`,
  )
})

console.log(`\n${passed}/${total} 通過`)

process.exit(0)
