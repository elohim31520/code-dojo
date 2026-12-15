// 執行：node async/07-cache.ts
// 一題實作題，分三步。答案沒有放在檔案裡 —— 寫完（或卡住）再叫我批改 / 提示。
//
// 規則：
//   - 只改「作答區」，「測試」區不要動
//   - 不能裝套件，純 TS / Node 內建

import assert from 'node:assert/strict'

const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms))

// ================================================================
// 題目：cacheByKey —— 同一個東西只查一次
// ================================================================
// 情境：投資組合頁有三個地方要顯示 AAPL 的公司名稱（標題、清單、圖表），
// 三個各自呼叫 getName('AAPL')。公司名稱不會變，打一次 API 就夠了。
//
// 用起來像這樣：
//
//   const getName = cacheByKey(fetchName)  // fetchName 是真的打 API 的函式
//
//   const a = getName('AAPL')  // 打 API
//   const b = getName('AAPL')  // 不打，跟 a 一起等
//   await a                    // 'Apple'
//   await b                    // 'Apple'
//   await getName('AAPL')      // 不打，直接給剛剛的 'Apple'
//
// 要寫的是 cacheByKey(fetcher)，它回傳 get(key)。
// 每做完一步就可以跑一次看分數：
//
//   第 1 步（一起等）
//     同一個 key 還在查的時候又被呼叫 → 不再呼叫 fetcher，大家拿同一個結果
//     不同 key 各查各的
//
//   第 2 步（記住）
//     查成功之後，同一個 key 再來 → 直接給上次的結果，不再呼叫 fetcher
//
//   第 3 步（失敗不要記）
//     查失敗 → 正在等的人全部收到那個錯誤；下一次呼叫要「重新查」
//     fetcher 直接 throw（沒回傳 promise）也算查失敗
//     不能留下沒人接的 rejection
//
// 提示：上一題用一個 result 讓大家等同一份；這次是每個 key 各有一份。

export function cacheByKey<V>(
  fetcher: (key: string) => Promise<V>,
): (key: string) => Promise<V> {
  void fetcher
  const map: Map<string, Promise<V>> = new Map()
  return async (key) => {
    if (!map.get(key)) {
      map.set(key, fetcher(key))
    }
    return map.get(key)!.catch(e => {
      map.delete(key)
      throw e
    })
  }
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

// 先掛一個空的 catch，避免「測試自己」在 assert 失敗提早離開時製造 unhandled rejection
const quiet = <T>(p: Promise<T>) => (p.catch(() => {}), p)

// 假 API：ms 毫秒後回傳 'name:key'，並記下被呼叫過哪些 key
function mockApi(ms = 10) {
  const calls: string[] = []
  const fn = async (key: string) => {
    calls.push(key)
    await sleep(ms)
    return `name:${key}`
  }
  return { fn, calls }
}

// 前 times 次失敗、之後成功
function flakyApi(times: number) {
  const calls: string[] = []
  const errors: Error[] = []
  const fn = async (key: string) => {
    calls.push(key)
    await sleep(10)
    if (calls.length <= times) {
      const err = new Error(`fail #${calls.length}`)
      errors.push(err)
      throw err
    }
    return `name:${key}`
  }
  return { fn, calls, errors }
}

await check('第 1 步：同時呼叫同一個 key 三次 → fetcher 只呼叫一次', async () => {
  const api = mockApi()
  const get = cacheByKey(api.fn)
  const ps = [quiet(get('AAPL')), quiet(get('AAPL')), quiet(get('AAPL'))]
  assert.deepEqual(await Promise.all(ps), ['name:AAPL', 'name:AAPL', 'name:AAPL'])
  assert.deepEqual(api.calls, ['AAPL'])
})

await check('第 1 步：不同 key 各查各的，不會拿到別人的結果', async () => {
  const api = mockApi()
  const get = cacheByKey(api.fn)
  const ps = [quiet(get('AAPL')), quiet(get('TSLA'))]
  assert.deepEqual(await Promise.all(ps), ['name:AAPL', 'name:TSLA'])
  assert.deepEqual(api.calls, ['AAPL', 'TSLA'])
})

await check('第 2 步：查成功之後再呼叫 → 不再打 API', async () => {
  const api = mockApi()
  const get = cacheByKey(api.fn)
  assert.equal(await get('AAPL'), 'name:AAPL')
  assert.equal(await get('AAPL'), 'name:AAPL')
  assert.deepEqual(api.calls, ['AAPL'])
})

await check('第 2 步：查到的是 0 也要記住', async () => {
  let calls = 0
  const get = cacheByKey(async () => {
    calls++
    return 0
  })
  assert.equal(await get('x'), 0)
  assert.equal(await get('x'), 0)
  assert.equal(calls, 1, `fetcher 應該只呼叫 1 次，實際 ${calls} 次`)
})

await check('第 3 步：查失敗 → 正在等的人全部收到同一個錯誤', async () => {
  const api = flakyApi(1)
  const get = cacheByKey(api.fn)
  const rs = await Promise.allSettled([get('AAPL'), get('AAPL')])
  assert.equal(api.calls.length, 1, `fetcher 應該只呼叫 1 次，實際 ${api.calls.length} 次`)
  for (const r of rs) {
    assert.equal(r.status, 'rejected')
    assert.equal((r as PromiseRejectedResult).reason, api.errors[0])
  }
})

await check('第 3 步：失敗之後再呼叫 → 重新查，這次成功就記住', async () => {
  const api = flakyApi(1)
  const get = cacheByKey(api.fn)
  await assert.rejects(get('AAPL'), /fail #1/)
  assert.equal(await get('AAPL'), 'name:AAPL')
  assert.equal(await get('AAPL'), 'name:AAPL')
  assert.equal(api.calls.length, 2, `fetcher 應該呼叫 2 次，實際 ${api.calls.length} 次`)
})

await check('第 3 步：fetcher 直接 throw → reject，下一次重新查', async () => {
  let calls = 0
  const get = cacheByKey<string>(() => {
    calls++
    if (calls === 1) throw new Error('sync boom')
    return Promise.resolve('ok')
  })
  let first!: Promise<string>
  try {
    first = get('x')
  } catch {
    assert.fail('get 本身不能直接 throw，要回傳 rejected promise')
  }
  await assert.rejects(first, /sync boom/)
  assert.equal(await get('x'), 'ok')
})

await check('第 3 步：一個 key 失敗，不影響別的 key 記住的結果', async () => {
  const calls: string[] = []
  const get = cacheByKey(async (key: string) => {
    calls.push(key)
    if (key === 'BAD') throw new Error('bad key')
    return `name:${key}`
  })
  await get('AAPL')
  await assert.rejects(get('BAD'), /bad key/)
  await get('AAPL')
  assert.deepEqual(calls, ['AAPL', 'BAD'])
})

await check('整份跑完沒有任何沒人接的 rejection', async () => {
  await sleep(30) // unhandledRejection 要等 microtask 清空後才會觸發
  assert.ok(passed > 0, '前面還沒有任何一項通過')
  assert.equal(
    leaked.length,
    0,
    `有 ${leaked.length} 個 rejection 沒人接：${leaked.map((e) => (e as Error)?.message).join(', ')}`,
  )
})

console.log(`\n${passed}/${total} 通過`)
