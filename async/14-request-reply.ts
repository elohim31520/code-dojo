// 執行：node async/14-request-reply.ts
// 一題實作題，分三步（★★）。答案沒有放在檔案裡 —— 寫完（或卡住）再叫我批改 / 提示。
//
// 規則：
//   - 只改「作答區」，「測試」區不要動
//   - 不能裝套件，純 TS / Node 內建

import assert from 'node:assert/strict'

const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms))

// ================================================================
// 題目：createClient —— 讓 WebSocket 可以用 await
// ================================================================
// 情境：WebSocket 不像 fetch，send 出去拿不到回傳值。
// 回覆是之後從 onmessage 進來的，而且「順序不一定」跟送出的順序一樣。
// 所以每個請求帶一個編號 id，伺服器回覆時帶同一個 id，才知道是在回誰。
//
// 寫好之後可以這樣用：
//
//   const client = createClient(socket, 3000)
//   const price = await client.request('price')     // 像呼叫 API 一樣
//
// ── 你會拿到什麼 ──────────────────────────────────────────────
//
//   socket.send({ id, action })    送一個請求出去（沒有回傳值）
//   socket.onmessage = (reply) => { ... }
//                                  你來指定這個函式，有回覆進來時它會被呼叫
//
//   reply 長這兩種之一：
//     { id: 1, data: 100 }           成功
//     { id: 1, error: '查無資料' }    失敗
//
//   timeoutMs                      最多等幾毫秒（第 3 步才用到）
//
// ── 跑起來長這樣 ──────────────────────────────────────────────
//
//   0.0 秒  request('price')   → send({ id: 1, action: 'price' })，回傳 pending 的 promise
//   0.1 秒  request('name')    → send({ id: 2, action: 'name' })，回傳另一個 pending 的 promise
//   0.5 秒  進來 { id: 2, data: '台積電' }  → 第 2 個 promise 完成
//   0.8 秒  進來 { id: 1, data: 100 }       → 第 1 個 promise 完成
//
// ── 關鍵招式：把 resolve 存起來，之後再呼叫 ───────────────────
//
// 之前都是在 new Promise 裡面就知道何時 resolve。這題不行：回覆是「別的地方」進來的。
// 下面這段可以直接貼到一個檔案跑，1 秒後會印「好了」：
//
//     let done: (value: string) => void = () => {}
//     const p = new Promise<string>((resolve) => {
//       done = resolve                   // 只是存起來，還沒呼叫
//     })
//     setTimeout(() => done('好了'), 1000)  // 在別的地方才呼叫
//     console.log(await p)
//
// 同時有很多個請求在等，就要用 id 分開存：
//
//     const pending = new Map<number, 要存的東西>()
//     pending.set(id, 東西)      存
//     pending.get(id)           拿（沒有這個 id 會拿到 undefined）
//     pending.delete(id)        刪
//     pending.size              現在有幾個
//     for (const x of pending.values()) { ... }    一個一個拿出來
//
// ── 分三步，每做完一步可以跑一次看分數 ────────────────────────
//
//   第 1 步（對得上）
//     request(action) → send({ id, action })，每次的 id 都不一樣
//     收到回覆 → 用 reply.id 找到是哪個請求，resolve reply.data
//     data 是 0、'' 也是成功
//
//   第 2 步（錯誤和雜訊）
//     reply 帶 error → reject new Error(reply.error)
//     id 認不得（亂來的，或同一個 id 回了第二次）→ 忽略，不能噴錯
//
//   第 3 步（不能永遠等）
//     超過 timeoutMs 沒回覆 → reject new Error('timeout')，之後才到的回覆忽略
//     close() → 所有還在等的都 reject new Error('closed')
//               close 之後再 request → 直接 reject new Error('closed')，不能 send
//     pendingCount() → 現在還在等回覆的請求有幾個
//     請求一結束（成功、失敗、超時、close），就要從 Map 刪掉、計時器清掉
//
// 想一想：如果只用一個變數存 resolve（不用 Map），哪一種情況會壞掉？

// ================================================================
// 作答區
// ================================================================

export type Message = { id: number; action: string }
export type Reply = { id: number; data?: unknown; error?: string }

export type Socket = {
  send: (message: Message) => void
  onmessage: ((reply: Reply) => void) | null
}

export function createClient(socket: Socket, timeoutMs: number) {
  let id = 0
  const map = new Map()
  let closed = false

  socket.onmessage = (msg) => {
    const item = map.get(msg.id)
    if(!item) return
    clearTimeout(item.timeId)
    if(msg.error) item.reject(new Error(msg.error))
    else item.resolve(msg.data)
    map.delete(msg.id)
  }

  function request(action: string): Promise<unknown> {
    if (closed) return Promise.reject(new Error('closed'))
    const requestId = ++id
    return new Promise((resolve, reject) => {
      socket.send({id: requestId, action })

      const timeId = setTimeout(() => {
        map.get(requestId)?.reject(new Error('timeout'))
        map.delete(requestId)
      }, timeoutMs)

      if(!map.get(requestId)) {
        map.set(requestId, {resolve, reject, timeId})
      }
      
    })
  }

  function close(): void {
    closed = true
    for (const element of map.values()) {
      element.reject(new Error('closed'))
      clearTimeout(element.timeId)
    }
    map.clear()
  }

  function pendingCount(): number {
    return map.size
  }

  return { request, close, pendingCount }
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

async function reasonOf(p: Promise<unknown>): Promise<Error> {
  const r = await outcome(p)
  if (r.status !== 'rejected') assert.fail(`應該要 reject，實際是 ${r.status}`)
  return r.reason as Error
}

// 假的 socket：送出的請求記在 sent；回覆由測試用 reply() 手動塞進來
function mockSocket() {
  const sent: Message[] = []

  const socket: Socket = {
    onmessage: null,
    send: (message) => void sent.push(message),
  }

  const reply = (r: Reply) => socket.onmessage?.(r)

  return { socket, sent, reply }
}

// 現在還掛著幾個計時器
const activeTimers = () =>
  process.getActiveResourcesInfo().filter((name) => name === 'Timeout').length

await check('第 1 步：send { id, action }，收到同 id 的回覆 → resolve data', async () => {
  const { socket, sent, reply } = mockSocket()
  const client = createClient(socket, 1000)
  const p = quiet(client.request('price'))

  assert.equal(sent.length, 1, '沒有 send')
  assert.equal(sent[0]!.action, 'price')

  reply({ id: sent[0]!.id, data: 100 })

  assert.equal(await valueOf(p), 100)
})

await check('第 1 步：還沒回覆之前 → 維持 pending', async () => {
  const client = createClient(mockSocket().socket, 1000)
  const r = await outcome(quiet(client.request('price')), 20)

  assert.equal(r.status, 'pending')
})

await check('第 1 步：回覆順序顛倒，也要各自對得上', async () => {
  const { socket, sent, reply } = mockSocket()
  const client = createClient(socket, 1000)
  const first = quiet(client.request('price'))
  const second = quiet(client.request('name'))

  assert.notEqual(sent[0]!.id, sent[1]!.id, '兩個請求的 id 一樣')

  reply({ id: sent[1]!.id, data: '台積電' })
  reply({ id: sent[0]!.id, data: 100 })

  assert.equal(await valueOf(first), 100)
  assert.equal(await valueOf(second), '台積電')
})

await check('第 1 步：data 是 0、空字串也算成功', async () => {
  const { socket, sent, reply } = mockSocket()
  const client = createClient(socket, 1000)
  const zero = quiet(client.request('a'))
  const empty = quiet(client.request('b'))

  reply({ id: sent[0]!.id, data: 0 })
  reply({ id: sent[1]!.id, data: '' })

  assert.equal(await valueOf(zero), 0)
  assert.equal(await valueOf(empty), '')
})

await check('第 2 步：回覆帶 error → reject 那段訊息', async () => {
  const { socket, sent, reply } = mockSocket()
  const client = createClient(socket, 1000)
  const p = quiet(client.request('price'))

  reply({ id: sent[0]!.id, error: '查無資料' })

  assert.equal((await reasonOf(p)).message, '查無資料')
})

await check('第 2 步：認不得的 id、重複的回覆 → 忽略，不噴錯', async () => {
  const { socket, sent, reply } = mockSocket()
  const client = createClient(socket, 1000)
  const p = quiet(client.request('price'))

  reply({ id: 9999, data: '亂入' })
  reply({ id: sent[0]!.id, data: 1 })
  reply({ id: sent[0]!.id, data: 2 })

  assert.equal(await valueOf(p), 1)
})

await check('第 3 步：超過時間沒回覆 → reject timeout', async () => {
  const client = createClient(mockSocket().socket, 20)
  const r = await outcome(quiet(client.request('price')), 100)

  assert.equal(r.status, 'rejected', `應該要 reject，實際是 ${r.status}`)
  assert.equal((r as { reason: Error }).reason.message, 'timeout')
})

await check('第 3 步：超時後從等待清單刪掉，晚到的回覆忽略', async () => {
  const { socket, sent, reply } = mockSocket()
  const client = createClient(socket, 20)
  const p = quiet(client.request('price'))

  await sleep(50)

  assert.equal(client.pendingCount(), 0, `超時了還有 ${client.pendingCount()} 個在等`)

  reply({ id: sent[0]!.id, data: 100 })

  assert.equal((await reasonOf(p)).message, 'timeout')
})

await check('第 3 步：成功回覆後 → 清單清掉、計時器也清掉', async () => {
  const { socket, sent, reply } = mockSocket()
  const client = createClient(socket, 5000)
  const before = activeTimers()
  const p = quiet(client.request('price'))

  assert.equal(client.pendingCount(), 1)

  reply({ id: sent[0]!.id, data: 100 })
  await valueOf(p)

  assert.equal(client.pendingCount(), 0)
  assert.ok(activeTimers() <= before, '還有一個 5 秒的計時器掛著，記得 clearTimeout')
})

await check('第 3 步：close() → 還在等的全部 reject closed，清單和計時器清掉', async () => {
  const client = createClient(mockSocket().socket, 5000)
  const before = activeTimers()
  const first = quiet(client.request('a'))
  const second = quiet(client.request('b'))

  client.close()

  assert.equal((await reasonOf(first)).message, 'closed')
  assert.equal((await reasonOf(second)).message, 'closed')
  assert.equal(client.pendingCount(), 0)
  assert.ok(activeTimers() <= before, 'close 之後還有計時器掛著')
})

await check('第 3 步：close 之後再 request → reject closed，而且不 send', async () => {
  const { socket, sent } = mockSocket()
  const client = createClient(socket, 1000)

  client.close()

  assert.equal((await reasonOf(client.request('price'))).message, 'closed')
  assert.equal(sent.length, 0, 'socket 都關了還在 send')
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
