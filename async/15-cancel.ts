// 執行：node async/15-cancel.ts
// 一題實作題，分三步（★★）。答案沒有放在檔案裡 —— 寫完（或卡住）再叫我批改 / 提示。
//
// 規則：
//   - 只改「作答區」，「測試」區不要動
//   - 不能裝套件，純 TS / Node 內建

import assert from 'node:assert/strict'
import { getEventListeners } from 'node:events'

const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms))

// ================================================================
// 題目：可以取消的等待 —— delay 和 playSlides
// ================================================================
// 情境：首頁有一個圖片輪播，每張停 3 秒。使用者切到別頁時要立刻停下來，
// 不能讓計時器在背景繼續跑。
// 04 那題你是「按下取消的人」（呼叫 abort()），這題換你寫「被取消的那一邊」。
//
// ── 要寫兩個函式 ──────────────────────────────────────────────
//
//   delay(ms, signal)                       可以中途取消的 sleep
//   playSlides(slides, show, ms, signal)    用 delay 做輪播
//
// ── 你會拿到什麼 ──────────────────────────────────────────────
//
//   ms        要等幾毫秒
//   signal    「取消通知」。可能沒給（undefined）
//   slides    圖片名稱陣列，例如 ['a', 'b', 'c']
//   show      顯示「一張」圖片的函式。可能是一般函式，也可能回傳 promise（要等它好）
//
// ── 回傳什麼 ──────────────────────────────────────────────────
//
//   delay         時間到 → resolve；被取消 → reject signal.reason
//   playSlides    resolve 一個數字：播了幾張。show(slide) 跑完就算一張
//                 被取消「不算失敗」，一樣 resolve 已經播的張數
//
// ── 跑起來長這樣 ──────────────────────────────────────────────
//
//   playSlides(['a', 'b', 'c'], show, 3000, signal)
//
//   0 秒   show('a')     → 播了 1 張，開始等 3 秒
//   3 秒   show('b')     → 播了 2 張，開始等 3 秒
//   4 秒   使用者切走：controller.abort()
//   4 秒   馬上停（不用等到 6 秒），'c' 不播 → resolve 2
//
// ── 中文步驟（playSlides）─────────────────────────────────────
//
//   準備一個計數器
//   照順序，一張一張來：
//       已經取消了 → 停
//       show 這張，等它好
//       張數 +1
//       用 delay 等 ms；如果是被取消 → 停
//   回傳張數
//
// ── 分三步，每做完一步可以跑一次看分數 ────────────────────────
//
//   第 1 步（delay：時間到，或被取消）
//     沒取消 → ms 毫秒後 resolve（沒給 signal 也要能用）
//     等到一半取消 → 馬上 reject signal.reason，計時器清掉
//     同一個 signal 同時給好幾個 delay → 一次全部取消
//
//   第 2 步（delay：兩個邊角）
//     呼叫時 signal 早就取消了 → 直接 reject signal.reason，不開計時器
//     正常等完 → 自己掛的 abort 監聽要拿掉（同一個 signal 會被用很多次）
//
//   第 3 步（playSlides）
//     照「中文步驟」做
//     一開始就取消了 → resolve 0，完全不 show
//     show 自己壞掉（不是取消）→ reject 它的錯誤，不能當成取消吞掉
//
// ── 會用到的語法 ──────────────────────────────────────────────
//
//   const controller = new AbortController()
//   const signal = controller.signal                // 交給別人的「取消通知」
//
//   controller.abort()                              // 按下取消
//   signal.aborted                                  // 取消前 false，取消後 true
//   signal.reason                                   // 取消的原因（一個錯誤物件）
//   signal.addEventListener('abort', onAbort)       // 取消的那一刻呼叫 onAbort
//   signal.removeEventListener('abort', onAbort)    // 不想聽了（要傳同一個函式）
//
//   signal 可能是 undefined，所以寫 signal?.aborted、signal?.addEventListener(...)
//
//   注意：abort 事件只發一次。已經取消過的 signal，之後才 addEventListener 是收不到的。
//
//   下面這段可以直接貼到一個檔案跑：
//
//     const controller = new AbortController()
//     const onAbort = () => console.log('收到取消：', controller.signal.reason.name)
//     controller.signal.addEventListener('abort', onAbort)
//     console.log(controller.signal.aborted)        // 先印 false
//     setTimeout(() => controller.abort(), 1000)    // 1 秒後印「收到取消： AbortError」
//
// 想一想：「時間到」和「被取消」只會先發生一個。發生的那一邊，要幫另一邊收拾什麼？

// ================================================================
// 作答區
// ================================================================

export function delay(ms: number, signal?: AbortSignal): Promise<void> {
  if (signal?.aborted) return Promise.reject(signal.reason)
  return new Promise((resolve, reject) => {

    const onAbort = () => {
      clearTimeout(timeId)
      reject(signal?.reason)
    }

    const timeId = setTimeout(() => {
      signal?.removeEventListener('abort', onAbort)
      resolve()
    }, ms)

    signal?.addEventListener('abort', onAbort)
  })
}

export async function playSlides(
  slides: string[],
  show: (slide: string) => void | Promise<void>,
  ms: number,
  signal?: AbortSignal,
): Promise<number> {
  let count = 0
  for (const element of slides) {
    if (signal?.aborted) break
    await show(element)
    count++
    try {
      await delay(ms, signal)
    } catch {
      break
    }
  }
  return count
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

async function valueOf(p: Promise<unknown>): Promise<unknown> {
  const r = await outcome(p)
  if (r.status === 'pending') assert.fail('promise 一直卡在 pending')
  if (r.status === 'rejected') throw r.reason
  return r.value
}

async function reasonOf(p: Promise<unknown>): Promise<unknown> {
  const r = await outcome(p)
  if (r.status !== 'rejected') assert.fail(`應該要 reject，實際是 ${r.status}`)
  return r.reason
}

// 現在還掛著幾個計時器
const activeTimers = () =>
  process.getActiveResourcesInfo().filter((name) => name === 'Timeout').length

// signal 上現在掛著幾個 abort 監聽
const listenerCount = (signal: AbortSignal) => getEventListeners(signal, 'abort').length

// 假的 show：把播過的圖記在 shown
function recorder() {
  const shown: string[] = []
  const show = (slide: string) => void shown.push(slide)

  return { shown, show }
}

await check('第 1 步：沒給 signal → 時間到才 resolve', async () => {
  const p = quiet(delay(30))
  const early = await outcome(p, 5)

  assert.equal(early.status, 'pending', '時間還沒到就結束了')
  await valueOf(p)
})

await check('第 1 步：有 signal 但沒取消 → 照常 resolve', async () => {
  const controller = new AbortController()

  await valueOf(delay(10, controller.signal))
})

await check('第 1 步：等到一半取消 → 馬上 reject signal.reason', async () => {
  const controller = new AbortController()
  const reason = new Error('使用者切走了')
  const p = quiet(delay(5000, controller.signal))

  setTimeout(() => controller.abort(reason), 10)

  assert.equal(await reasonOf(p), reason, 'reject 的要是 signal.reason 那個物件')
})

await check('第 1 步：取消後計時器要清掉', async () => {
  const controller = new AbortController()
  const before = activeTimers()
  const p = quiet(delay(5000, controller.signal))

  controller.abort()
  await reasonOf(p)

  assert.ok(activeTimers() <= before, '還有一個 5 秒的計時器掛著，記得 clearTimeout')
})

await check('第 1 步：同一個 signal 給好幾個 delay → 一次全部取消', async () => {
  const controller = new AbortController()
  const first = quiet(delay(5000, controller.signal))
  const second = quiet(delay(6000, controller.signal))

  controller.abort()

  assert.equal(await reasonOf(first), controller.signal.reason)
  assert.equal(await reasonOf(second), controller.signal.reason)
})

await check('第 2 步：早就取消的 signal → 直接 reject，不開計時器', async () => {
  const controller = new AbortController()
  const reason = new Error('早就取消了')
  controller.abort(reason)

  const before = activeTimers()
  const p = quiet(delay(5000, controller.signal))

  assert.ok(activeTimers() <= before, '已經取消了就不用開計時器')
  assert.equal(await reasonOf(p), reason)
})

await check('第 2 步：正常等完 → abort 監聽要拿掉', async () => {
  const controller = new AbortController()

  for (let i = 0; i < 3; i++) await valueOf(delay(5, controller.signal))

  const count = listenerCount(controller.signal)
  assert.equal(count, 0, `三次都等完了，signal 上還掛著 ${count} 個監聽`)
})

await check('第 3 步：沒取消 → 照順序播完，回傳張數', async () => {
  const { shown, show } = recorder()
  const p = quiet(playSlides(['a', 'b', 'c'], show, 30))
  const early = await outcome(p, 5)

  if (early.status === 'rejected') throw early.reason
  assert.deepEqual(shown, ['a'], '第一張播完要先停 ms 毫秒，才播下一張')

  assert.equal(await valueOf(p), 3)
  assert.deepEqual(shown, ['a', 'b', 'c'])
})

await check('第 3 步：等待中取消 → 不用等滿 ms，馬上 resolve 已播張數', async () => {
  const controller = new AbortController()
  const { shown, show } = recorder()
  const p = quiet(playSlides(['a', 'b', 'c'], show, 5000, controller.signal))

  setTimeout(() => controller.abort(), 10)

  assert.equal(await valueOf(p), 1)
  assert.deepEqual(shown, ['a'])
})

await check('第 3 步：show 還沒好就取消 → 這張跑完算一張，後面不播', async () => {
  const controller = new AbortController()
  const shown: string[] = []
  const show = async (slide: string) => {
    if (slide === 'b') controller.abort()
    await sleep(10)
    shown.push(slide)
  }

  assert.equal(await valueOf(playSlides(['a', 'b', 'c'], show, 30, controller.signal)), 2)
  assert.deepEqual(shown, ['a', 'b'])
})

await check('第 3 步：一開始就取消了 → 0，完全不 show', async () => {
  const controller = new AbortController()
  controller.abort()
  const { shown, show } = recorder()

  assert.equal(await valueOf(playSlides(['a', 'b'], show, 5, controller.signal)), 0)
  assert.deepEqual(shown, [])
})

await check('第 3 步：show 自己壞掉 → reject 它的錯誤', async () => {
  const controller = new AbortController()
  const boom = new Error('圖片載入失敗')
  const show = async (slide: string) => {
    if (slide === 'b') throw boom
  }

  assert.equal(await reasonOf(playSlides(['a', 'b', 'c'], show, 5, controller.signal)), boom)
  assert.equal(await reasonOf(playSlides(['a', 'b'], show, 5)), boom)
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

// 有計時器沒清掉時，也讓程式印完分數就結束
process.exit(0)
