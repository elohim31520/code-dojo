// 執行：node async/16-submit.ts
// 一題實作題，分三步（★★）。答案沒有放在檔案裡 —— 寫完（或卡住）再叫我批改 / 提示。
//
// 規則：
//   - 只改「作答區」，「測試」區不要動
//   - 不能裝套件，純 TS / Node 內建

import assert from 'node:assert/strict'

const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms))

// ================================================================
// 題目：createSubmit —— 下單按鈕不能連點
// ================================================================
// 情境：使用者按「下單」，網路很慢，畫面沒反應，於是又按了兩下 —— 結果下了三張單。
// 要做的事：送出中按鈕轉圈，這段時間再按都不理；不管成功失敗，最後按鈕都要恢復。
//
// ── 你會拿到什麼 ──────────────────────────────────────────────
//
//   send(order)          送出「一筆」訂單，回傳 promise
//                        （成功 → 訂單編號，失敗 → 錯誤）
//   ui.setLoading(true)  按鈕開始轉圈
//   ui.setLoading(false) 按鈕停止轉圈
//   ui.showError(error)  跳出錯誤訊息（第 3 步才用到）
//
// ── 你要做什麼 ────────────────────────────────────────────────
//
//   createSubmit 回傳一個函式 submit(order)，按鈕每按一下就呼叫一次。
//   外殼已經寫好了，你只要填裡面。
//
// ── 跑起來長這樣 ──────────────────────────────────────────────
//
//   const submit = createSubmit(send, ui)
//
//   0.0 秒  submit('AAPL')  → setLoading(true)，send('AAPL')
//   0.3 秒  submit('AAPL')  → 上一筆還在送，直接回 null，不 send
//   1.0 秒  send 成功        → setLoading(false)，第一次的 submit 拿到訂單編號
//   1.5 秒  submit('TSLA')  → 又可以送了
//
// ── 中文步驟（submit 被呼叫時）────────────────────────────────
//
//   正在送 → 回傳 null，結束
//   記下「正在送」
//   轉圈開
//   嘗試：
//       等 send 好，回傳它的結果
//   失敗時：
//       跳出錯誤訊息，把「原本的錯誤」繼續往外丟
//   不管成功失敗，最後：
//       取消「正在送」、轉圈關
//
// ── 分三步，每做完一步可以跑一次看分數 ────────────────────────
//
//   第 1 步（轉圈開、轉圈關）
//     送出前 setLoading(true)，結束後 setLoading(false)
//     成功 → 回傳 send 的結果
//     失敗 → 一樣要關轉圈，而且 reject「原本那個」錯誤
//
//   第 2 步（防連點）
//     送出中再呼叫 → 回傳 null，不 send，也不能動到轉圈
//     成功或失敗之後 → 可以再送
//     兩個按鈕（呼叫兩次 createSubmit）互不影響
//
//   第 3 步（錯誤訊息）
//     失敗 → ui.showError(原本的錯誤)，之後照樣 reject 它
//     就算 showError 自己壞掉，轉圈也要關、下次還能送
//
// ── 會用到的語法 ──────────────────────────────────────────────
//
//   try { ... } finally { ... }
//       finally 裡的程式，不管 try 是正常結束、return、還是丟錯，都會跑
//       沒寫 catch 的話，錯誤跑完 finally 會自己繼續往外丟
//
//   catch (error) { throw error }     把原本的錯誤原封不動丟出去
//
//   下面這段可以直接貼到一個檔案跑：
//
//     async function demo(fail: boolean) {
//       try {
//         if (fail) throw new Error('壞了')
//         return '成功'
//       } finally {
//         console.log('不管成功失敗都會跑到這')
//       }
//     }
//
//     console.log(await demo(false))                   // finally 那行 → 成功
//     await demo(true).catch((e) => console.log(e.message))   // finally 那行 → 壞了
//
// 想一想：如果 setLoading(false) 直接寫在 await send 的下一行，哪一種情況按鈕會一直轉？

export type Ui = {
  setLoading: (on: boolean) => void
  showError: (error: unknown) => void
}

// ================================================================
// 作答區
// ================================================================

export function createSubmit<T>(send: (order: string) => Promise<T>, ui: Ui) {
  // 要跨好幾次點擊記住的變數，寫在這裡
  const map = new Map()

  return async function submit(order: string): Promise<T | null> {
    if(map.get(order)) return null
    try {
      map.set(order, true)
      ui.setLoading(true)
      const res = await send(order)
      return res
    } catch (error) {
      ui.showError(error)
      throw error
    } finally {
      ui.setLoading(false)
      map.delete(order)
    }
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

// 假的下單 API：前 failTimes 次會失敗
function mockSend(failTimes = 0, ms = 20) {
  const calls: string[] = []
  const errors: Error[] = []

  const send = async (order: string) => {
    calls.push(order)
    const nth = calls.length
    await sleep(ms)

    if (nth <= failTimes) {
      const error = new Error(`${order} 下單失敗`)
      errors.push(error)
      throw error
    }

    return `訂單-${order}`
  }

  return { send, calls, errors }
}

// 假的畫面：記下轉圈開關和跳出過的錯誤
function mockUi() {
  const loading: boolean[] = []
  const shown: unknown[] = []
  const ui: Ui = {
    setLoading: (on) => void loading.push(on),
    showError: (error) => void shown.push(error),
  }

  return { ui, loading, shown }
}

await check('第 1 步：成功 → 回傳 send 的結果', async () => {
  const api = mockSend()
  const submit = createSubmit(api.send, mockUi().ui)

  assert.equal(await valueOf(submit('AAPL')), '訂單-AAPL')
  assert.deepEqual(api.calls, ['AAPL'])
})

await check('第 1 步：送出中轉圈開著，送完才關', async () => {
  const screen = mockUi()
  const submit = createSubmit(mockSend().send, screen.ui)
  const p = quiet(submit('AAPL'))
  const early = await outcome(p, 5)

  if (early.status === 'rejected') throw early.reason
  assert.deepEqual(screen.loading, [true], '送出中應該只有 setLoading(true)')

  await valueOf(p)
  assert.deepEqual(screen.loading, [true, false])
})

await check('第 1 步：失敗 → 轉圈照關，reject 原本的錯誤', async () => {
  const api = mockSend(1)
  const screen = mockUi()
  const submit = createSubmit(api.send, screen.ui)

  const reason = await reasonOf(submit('AAPL'))

  assert.ok(reason === api.errors[0], `要丟原本那個錯誤物件，實際是「${String(reason)}」`)
  assert.deepEqual(screen.loading, [true, false])
})

await check('第 1 步：send 直接 throw（沒回傳 promise）→ 轉圈一樣要關', async () => {
  const boom = new Error('sync boom')
  const send = (): Promise<string> => {
    throw boom
  }
  const screen = mockUi()
  const submit = createSubmit(send, screen.ui)

  const reason = await reasonOf(submit('AAPL'))

  assert.ok(reason === boom, `要丟原本那個錯誤物件，實際是「${String(reason)}」`)
  assert.deepEqual(screen.loading, [true, false])
})

await check('第 2 步：送出中再按 → 馬上回 null，不重送', async () => {
  const api = mockSend()
  const submit = createSubmit(api.send, mockUi().ui)
  const first = quiet(submit('AAPL'))
  const second = quiet(submit('AAPL'))

  const r = await outcome(second, 5)

  if (r.status === 'rejected') throw r.reason
  assert.deepEqual(r, { status: 'fulfilled', value: null }, '第二次應該馬上拿到 null')
  assert.deepEqual(api.calls, ['AAPL'], `send 被呼叫了 ${api.calls.length} 次`)
  await valueOf(first)
})

await check('第 2 步：被擋掉的那次不能動到轉圈', async () => {
  const screen = mockUi()
  const submit = createSubmit(mockSend().send, screen.ui)
  const first = quiet(submit('AAPL'))

  await valueOf(submit('AAPL'))
  await sleep(1)
  const during = [...screen.loading]

  await valueOf(first)

  assert.deepEqual(during, [true], '第一筆還在送，轉圈只該開過一次、沒被關掉')
})

await check('第 2 步：成功之後可以再送', async () => {
  const api = mockSend()
  const submit = createSubmit(api.send, mockUi().ui)
  const first = quiet(submit('AAPL'))

  assert.equal(await valueOf(submit('AAPL')), null)
  await valueOf(first)

  assert.equal(await valueOf(submit('TSLA')), '訂單-TSLA')
  assert.deepEqual(api.calls, ['AAPL', 'TSLA'])
})

await check('第 2 步：失敗之後也可以再送', async () => {
  const api = mockSend(1)
  const submit = createSubmit(api.send, mockUi().ui)
  const first = quiet(submit('AAPL'))

  assert.equal(await valueOf(submit('AAPL')), null)
  await reasonOf(first)

  assert.equal(await valueOf(submit('AAPL')), '訂單-AAPL')
})

await check('第 2 步：兩個按鈕互不影響', async () => {
  const api = mockSend()
  const buy = createSubmit(api.send, mockUi().ui)
  const sell = createSubmit(api.send, mockUi().ui)

  const buying = quiet(buy('AAPL'))
  const again = quiet(buy('AAPL'))
  const selling = quiet(sell('TSLA'))

  assert.equal(await valueOf(again), null)
  assert.equal(await valueOf(buying), '訂單-AAPL')
  assert.equal(await valueOf(selling), '訂單-TSLA', '另一個按鈕被擋掉了')
})

await check('第 3 步：失敗才 showError，收到原本的錯誤', async () => {
  const api = mockSend(1)
  const screen = mockUi()
  const submit = createSubmit(api.send, screen.ui)

  await reasonOf(submit('AAPL'))
  await valueOf(submit('AAPL'))

  assert.equal(screen.shown.length, 1, `showError 被呼叫了 ${screen.shown.length} 次`)
  assert.ok(screen.shown[0] === api.errors[0], 'showError 要收到原本那個錯誤物件')
})

await check('第 3 步：showError 自己壞掉 → 轉圈照關，還能再送', async () => {
  const api = mockSend(1)
  const screen = mockUi()
  screen.ui.showError = () => {
    throw new Error('彈窗元件壞了')
  }
  const submit = createSubmit(api.send, screen.ui)

  await reasonOf(submit('AAPL'))

  assert.deepEqual(screen.loading, [true, false], '轉圈沒關掉')
  assert.equal(await valueOf(submit('AAPL')), '訂單-AAPL', '按鈕被鎖死了')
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
