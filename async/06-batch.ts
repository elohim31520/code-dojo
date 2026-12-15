// 執行：node async/06-batch.ts
// 一題實作題（把很多次小請求合併成一次）。答案沒有放在檔案裡 —— 寫完（或卡住）再叫我批改 / 提示。
//
// 規則：
//   - 只改「作答區」，「測試」區不要動
//   - 不能裝套件，純 TS / Node 內建

import assert from 'node:assert/strict'

const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms))

// ================================================================
// 題目：createBatcher —— 同一輪的請求合併成一次
// ================================================================
// 情境：投資組合頁面有 30 列持股，每一列各自呼叫 getPrice(symbol)，結果發了 30 次 API。
// 但後端其實有批次 API：一次給一串 symbol，回一個 { symbol: price } 的物件。
// 要做一層包裝：每一列照樣「各呼叫各的」，底下卻只發一次。
//
// 實作 createBatcher(batchFn)，回傳 load(key)：
//   1) 「同一段同步程式碼」裡的多次 load，合併成「一次」batchFn(keys)
//      —— load 當下不能馬上呼叫 batchFn（要等大家都登記完）
//   2) keys 不重複（同一個 key load 兩次只送一次），順序 = 第一次出現的順序；
//      兩個呼叫端都要拿到值
//   3) 每個 load(key) 回傳的 promise，resolve 它自己那個 key 的值
//   4) batchFn 的結果裡沒有某個 key → 只有那個 key 的呼叫端 reject new Error(`missing: ${key}`)
//      （值是 0、''、null 都算「有」）
//   5) batchFn reject（或同步 throw）→ 這一批的所有呼叫端都 reject「同一個錯誤」
//   6) batchFn 送出之後才呼叫的 load → 算「下一批」，就算上一批還沒回來也一樣
//   7) 不做快取：上一批查過的 key，下一批要重新查
//   8) 不能留下沒人接的 rejection

export function createBatcher<V>(
  batchFn: (keys: string[]) => Promise<Record<string, V>>,
): (key: string) => Promise<V> {
  void batchFn
  let keys: string[] = []
  let result: Promise<Record<string, V>>
  return async (key) => {
    if (keys.length === 0){
      result = Promise.resolve().then(() => {
        const batch = keys
        keys = []
        return batchFn(batch)
      })
    }

    if (!keys.includes(key)) keys.push(key)
    
    const values = await result
    if (!Object.hasOwn(values, key)) throw new Error(`missing: ${key}`) 

    return values[key]
    
  }
}

// ================================================================
// 測試（不要改）
// ================================================================

// 收集沒人接的錯誤，最後一項測試統一檢查
const leaked: unknown[] = []
const onLeak = (e: unknown) => {
  leaked.push(e)
  console.log(`   ⚠️  有錯誤沒人接：${(e as Error)?.message}`)
}
process.on('unhandledRejection', onLeak)
process.on('uncaughtException', onLeak)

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

// 看 promise 的結局；200ms 還沒結果就當作卡住（pending）
type Outcome<T> =
  | { status: 'fulfilled'; value: T }
  | { status: 'rejected'; reason: unknown }
  | { status: 'pending' }
function outcome<T>(p: Promise<T>): Promise<Outcome<T>> {
  return Promise.race([
    p.then(
      (value) => ({ status: 'fulfilled', value }) as const,
      (reason) => ({ status: 'rejected', reason }) as const,
    ),
    sleep(200).then(() => ({ status: 'pending' }) as const),
  ])
}

async function valueOf<T>(p: Promise<T>): Promise<T> {
  const r = await outcome(p)
  if (r.status === 'pending') assert.fail('promise 一直卡在 pending')
  if (r.status === 'rejected') throw r.reason
  return r.value
}

async function assertAllRejectWith(ps: Promise<unknown>[], err: Error) {
  for (const r of await Promise.all(ps.map((p) => outcome(p)))) {
    assert.notEqual(r.status, 'pending', 'promise 卡在 pending —— 錯誤沒傳到呼叫端')
    assert.equal(r.status, 'rejected')
    assert.equal((r as { reason: unknown }).reason, err, '要是同一個錯誤物件')
  }
}

// 假的批次 API：ms 毫秒後回傳 { key: 'price:key' }；'NOPE' 這個 key 查不到
function mockApi(ms = 5) {
  const calls: string[][] = []
  const fn = async (keys: string[]) => {
    calls.push([...keys])
    await sleep(ms)
    return Object.fromEntries(keys.filter((k) => k !== 'NOPE').map((k) => [k, `price:${k}`]))
  }
  return { fn, calls }
}

await check('同一段同步程式碼的多次 load → 只發一次 batchFn', async () => {
  const api = mockApi()
  const load = createBatcher(api.fn)
  const ps = ['AAPL', 'TSLA', 'NVDA'].map((k) => quiet(load(k)))
  assert.equal(api.calls.length, 0, 'load 當下就呼叫 batchFn 了 —— 後面的人還沒登記完')
  assert.deepEqual(await Promise.all(ps.map(valueOf)), ['price:AAPL', 'price:TSLA', 'price:NVDA'])
  assert.deepEqual(api.calls, [['AAPL', 'TSLA', 'NVDA']])
})

await check('重複的 key 只送一次，兩個呼叫端都拿到值', async () => {
  const api = mockApi()
  const load = createBatcher(api.fn)
  const ps = ['TSLA', 'AAPL', 'TSLA'].map((k) => quiet(load(k)))
  assert.deepEqual(await Promise.all(ps.map(valueOf)), ['price:TSLA', 'price:AAPL', 'price:TSLA'])
  assert.deepEqual(api.calls, [['TSLA', 'AAPL']])
})

await check('結果裡缺某個 key → 只有它 reject，其他人照常拿到', async () => {
  const load = createBatcher(mockApi().fn)
  const ok = quiet(load('AAPL'))
  const nope = quiet(load('NOPE'))
  assert.equal(await valueOf(ok), 'price:AAPL')
  await assert.rejects(valueOf(nope), { message: 'missing: NOPE' })
})

await check('值是 0 / 空字串 / null 也算「有」', async () => {
  const load = createBatcher<number | string | null>(async () => ({ zero: 0, empty: '', nil: null }))
  const ps = ['zero', 'empty', 'nil'].map((k) => quiet(load(k)))
  assert.deepEqual(await Promise.all(ps.map(valueOf)), [0, '', null])
})

await check('batchFn reject → 這一批全部 reject 同一個錯誤', async () => {
  const err = new Error('api down')
  const load = createBatcher<string>(async () => {
    throw err
  })
  await assertAllRejectWith([quiet(load('a')), quiet(load('b')), quiet(load('a'))], err)
})

await check('batchFn 同步 throw → 一樣全部 reject', async () => {
  const err = new Error('sync boom')
  const load = createBatcher<string>(() => {
    throw err
  })
  await assertAllRejectWith([quiet(load('a')), quiet(load('b'))], err)
})

await check('上一批還沒回來時的 load → 另開下一批，兩批都拿得到', async () => {
  const api = mockApi(40)
  const load = createBatcher(api.fn)
  const first = quiet(load('AAPL'))
  await sleep(10) // 第一批已送出、還沒回來
  const second = quiet(load('TSLA'))
  assert.equal(await valueOf(first), 'price:AAPL')
  assert.equal(await valueOf(second), 'price:TSLA')
  assert.deepEqual(api.calls, [['AAPL'], ['TSLA']])
})

await check('不做快取：下一批要重新查同一個 key', async () => {
  const api = mockApi()
  const load = createBatcher(api.fn)
  await valueOf(quiet(load('AAPL')))
  await valueOf(quiet(load('AAPL')))
  assert.deepEqual(api.calls, [['AAPL'], ['AAPL']])
})

await check('整份跑完沒有任何沒人接的錯誤', async () => {
  await sleep(30) // unhandledRejection 要等 microtask 清空後才會觸發
  assert.ok(passed > 0, '前面還沒有任何一項通過')
  assert.equal(
    leaked.length,
    0,
    `有 ${leaked.length} 個錯誤沒人接：${leaked.map((e) => (e as Error)?.message).join(', ')}`,
  )
})

console.log(`\n${passed}/${total} 通過`)
