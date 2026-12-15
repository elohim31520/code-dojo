// 執行：node async/04-latest.ts
// 一題實作題（搜尋框的 race condition）。答案沒有放在檔案裡 —— 寫完（或卡住）再叫我批改 / 提示。
//
// 規則：
//   - 只改「作答區」，「測試」區不要動
//   - 不能裝套件，純 TS / Node 內建

import assert from 'node:assert/strict'

const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms))

// ================================================================
// 題目：latest —— 只認「最新一次」的請求
// ================================================================
// 情境：使用者在搜尋框連續輸入，每打一個字就發一次請求。網路快慢不一，
// 可能「後發的先回來、先發的後回來」；如果每個回應都照單全收，
// 畫面就會被過期的結果蓋掉。
//
// 實作 latest(fn)，回傳包裝過的函式 call(...args)：
//   1) fn 的第一個參數是 AbortSignal，後面才是 call 的參數：fn(signal, ...args)
//   2) 每次呼叫 call，都要把「上一個還沒結束」的呼叫視為過期（stale）：
//        - 對它的 signal 呼叫 abort()
//        - 它回傳的 promise 一律 reject new Error('stale')
//          —— fn 無視 signal、之後還是「成功」了，也是 stale；
//             fn 理會 signal、丟出 AbortError，呼叫端看到的也要是 stale（不是 AbortError）
//   3) 沒被取代的呼叫：照 fn 的結果 resolve；fn reject 就原樣 reject
//   4) 已經結束的呼叫不算過期：不要對它 abort，它的結果也不能被改掉
//   5) 不能留下沒人接的 rejection（unhandledRejection）

export function latest<A extends unknown[], T>(
  fn: (signal: AbortSignal, ...args: A) => Promise<T>,
): (...args: A) => Promise<T> {
  // 這兩個放在「回傳函式的外面」：每次呼叫 call 都共用同一份
  let seq = 0 // 已經發出幾次呼叫；最新一次的號碼 = seq
  let inflight: AbortController | undefined // 目前還沒結束的那次呼叫的 controller

  return async (...args) => {
    const id = ++seq // 這次呼叫的號碼牌（每次呼叫各領一個，所以要在裡面領）
    inflight?.abort() // 上一個還沒結束的 → 通知它取消
    const controller = new AbortController()
    inflight = controller

    let result: T
    try {
      result = await fn(controller.signal, ...args)
    } catch (e) {
      // fn 丟錯：如果中間有人後發（id !== seq），不管丟的是 AbortError 還是什麼，一律當 stale
      throw id === seq ? e : new Error('stale')
    } finally {
      // 自己結束了就把 inflight 清掉，下一次呼叫才不會去 abort 一個已經結束的
      // （要確認 inflight 還是自己，不然可能清掉後發那次的 controller）
      if (inflight === controller) inflight = undefined
    }

    // fn 成功回來了，但如果中間有人後發 → 這個結果過期了，不能給出去
    if (id !== seq) throw new Error('stale')
    return result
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
const isStale = (e: unknown) => (e as Error)?.message === 'stale'

// 假 API：ms 毫秒後回傳 q。respectSignal 為 true 時，被 abort 會提早丟 AbortError
function mockApi(respectSignal = false) {
  const signals: AbortSignal[] = []
  const fn = (signal: AbortSignal, q: string, ms: number) => {
    signals.push(signal)
    return new Promise<string>((resolve, reject) => {
      const timer = setTimeout(() => resolve(q), ms)
      if (respectSignal) {
        signal.addEventListener(
          'abort',
          () => {
            clearTimeout(timer)
            reject(new DOMException('aborted', 'AbortError'))
          },
          { once: true },
        )
      }
    })
  }
  return { fn, signals }
}

await check('後發先到：最新的 resolve，舊的（fn 無視 signal）reject stale', async () => {
  const call = latest(mockApi().fn)
  const p1 = quiet(call('a', 60))
  const p2 = quiet(call('b', 10))
  const [r1, r2] = await Promise.allSettled([p1, p2])
  assert.equal(r2.status, 'fulfilled', '最新的呼叫應該成功')
  assert.equal((r2 as PromiseFulfilledResult<string>).value, 'b')
  assert.equal(r1.status, 'rejected', '過期的呼叫不能 resolve（就算 fn 後來成功了）')
  assert.ok(isStale((r1 as PromiseRejectedResult).reason), 'reason 應該是 Error("stale")')
})

await check('舊的呼叫會被 abort，最新的不會', async () => {
  const api = mockApi()
  const call = latest(api.fn)
  const p1 = quiet(call('a', 30))
  const p2 = quiet(call('b', 30))
  assert.equal(api.signals[0]!.aborted, true, '第 1 次呼叫的 signal 應該被 abort')
  assert.equal(api.signals[1]!.aborted, false, '最新一次的 signal 不能被 abort')
  await Promise.allSettled([p1, p2])
})

await check('fn 理會 signal 丟 AbortError → 呼叫端看到的是 stale', async () => {
  const call = latest(mockApi(true).fn)
  const p1 = quiet(call('a', 50))
  const p2 = quiet(call('b', 10))
  await assert.rejects(p1, isStale)
  assert.equal(await p2, 'b')
})

await check('前一個已經結束 → 不算過期：不 abort、結果照給', async () => {
  const api = mockApi()
  const call = latest(api.fn)
  assert.equal(await call('a', 10), 'a')
  assert.equal(await call('b', 10), 'b')
  assert.equal(api.signals[0]!.aborted, false, '已經結束的呼叫不應該被 abort')
})

await check('最新的呼叫失敗 → 原樣 reject；更舊的仍然是 stale', async () => {
  const call = latest(async (_signal: AbortSignal, q: string) => {
    await sleep(10)
    if (q === 'b') throw new Error('boom')
    return q
  })
  const p1 = quiet(call('a'))
  const p2 = quiet(call('b'))
  await assert.rejects(p2, /boom/)
  await assert.rejects(p1, isStale)
})

await check('「過期」看的是誰後發，不是誰先回來', async () => {
  const call = latest(mockApi().fn)
  const p1 = quiet(call('a', 100))
  await sleep(10)
  const p2 = quiet(call('b', 40)) // 本來 ~50ms 就會回來，但 20ms 時 c 已經發出 → 它是過期的
  await sleep(10)
  const p3 = quiet(call('c', 50))
  assert.equal(await p3, 'c')
  await assert.rejects(p1, isStale)
  await assert.rejects(p2, isStale)
})

await check('整份測試跑完沒有任何 unhandledRejection', async () => {
  await sleep(30) // unhandledRejection 要等 microtask 清空後才會觸發
  assert.equal(
    unhandled.length,
    0,
    `有 ${unhandled.length} 個 rejection 沒人接：${unhandled.map((e) => (e as Error)?.message).join(', ')}`,
  )
})

console.log(`\n${passed}/${total} 通過`)
