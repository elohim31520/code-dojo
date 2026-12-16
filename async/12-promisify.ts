// 執行：node async/12-promisify.ts
// 一題實作題，分三步（★★）。答案沒有放在檔案裡 —— 寫完（或卡住）再叫我批改 / 提示。
//
// 規則：
//   - 只改「作答區」，「測試」區不要動
//   - 不能用 node:util 的 promisify（這題就是要自己做一個）
//   - 不能裝套件，純 TS / Node 內建

import assert from 'node:assert/strict'

const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms))

// ================================================================
// 題目：callback 改成 await
// ================================================================
// 情境：接手一段舊程式，裡面全是 callback 寫法。要先包成 Promise，才能用 await。
//
// ── 兩種常見的 callback ───────────────────────────────────────
//
//   事件型        img.onload = ...，img.onerror = ...
//                 （圖片、FileReader 都是這樣）
//
//   錯誤優先型    fn(參數..., (error, value) => { ... })
//                 （Node 的舊 API、很多 SDK）
//                 成功：callback(null, 值)        失敗：callback(錯誤)
//
// ── 第 1 步：loadImage(img, src) ──────────────────────────────
//
//   img 有三個欄位：src、onload、onerror。
//   設定 img.src 之後圖片才開始載；載完它會呼叫 img.onload()，失敗呼叫 img.onerror()。
//
//   要做到：
//     載入成功 → resolve 那個 img
//     載入失敗 → reject new Error('載入失敗：' + src)
//     還沒載完之前，promise 要維持 pending
//   習慣上先掛好 onload / onerror，最後才設 img.src。
//
// ── 第 2 步：promisify(fn) ────────────────────────────────────
//
//   傳進一個「錯誤優先型」的函式，拿回一個「回傳 promise」的新函式。
//
//     const addAsync = promisify(add)     // 這時候 add 還沒被呼叫，只是拿到新函式
//     const sum = await addAsync(2, 3)    // 這時候才呼叫 add(2, 3, callback)
//
//   過程長這樣：
//
//     0.0 秒  addAsync(2, 3)  → 裡面呼叫 add(2, 3, 你寫的 callback)，回傳 pending 的 promise
//     0.3 秒  add 算好了，呼叫 callback(null, 5)  → 你在 callback 裡 resolve(5)
//             await 拿到 5
//
//   要做到：
//     呼叫新函式時給的參數，照原樣傳給 fn，最後面多塞一個 callback
//     callback 收到 error（不是 null）→ reject 那個 error
//     沒有 error → resolve value（value 是 0、''、false 也是成功）
//     每次呼叫新函式，fn 都重新跑一次
//     fn 自己直接 throw → 也要變成 reject
//
// ── 第 3 步：loadSummary(api, userId) ─────────────────────────
//
//   api 有三個錯誤優先型的函式。目前同事是這樣寫的（能跑，但很難讀、也很慢）：
//
//     api.getUser(userId, (error, user) => {
//       if (error) return done(error)
//       api.getOrders(user.accountId, (error, orders) => {
//         if (error) return done(error)
//         api.getBalance(user.accountId, (error, balance) => {
//           if (error) return done(error)
//           done(null, { name: user.name, orderCount: orders.length, balance })
//         })
//       })
//     })
//
//   要做到：
//     改用第 2 步的 promisify + await，回傳 { name, orderCount, balance }
//     訂單和餘額互不相依 → 兩支「同時」查（但都要等 getUser 拿到 accountId）
//     任何一支失敗 → reject 那個錯誤；getUser 失敗的話，另外兩支不用查
//     不能有沒人接的 rejection
//
// ── 會用到的語法 ──────────────────────────────────────────────
//
//   把 callback 包成 promise，招式只有一個：
//     new Promise((resolve, reject) => {
//       // 在這裡面呼叫舊的 API
//       // 成功的 callback 裡呼叫 resolve(值)
//       // 失敗的 callback 裡呼叫 reject(錯誤)
//     })
//
//   (...args) => { ... }        把所有參數收成一個陣列 args
//   fn(...args, callback)       再攤開傳給 fn，後面多塞一個 callback
//
//   const [a, b] = await Promise.all([p1, p2])    兩件事同時跑，都好了才往下
//
// 想一想：WebSocket 的 onmessage 會觸發很多次，適合包成 Promise 嗎？為什麼？

// ================================================================
// 作答區
// ================================================================

export type FakeImage = {
  src: string
  onload: (() => void) | null
  onerror: (() => void) | null
}

export type NodeCallback<T> = (error: Error | null, value?: T) => void

export type User = { name: string; accountId: string }
export type Order = { id: string }
export type Summary = { name: string; orderCount: number; balance: number }

export type Api = {
  getUser: (userId: string, callback: NodeCallback<User>) => void
  getOrders: (accountId: string, callback: NodeCallback<Order[]>) => void
  getBalance: (accountId: string, callback: NodeCallback<number>) => void
}

export function loadImage(img: FakeImage, src: string): Promise<FakeImage> {
  return new Promise((resolve, reject) => {
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error(`載入失敗：${src}`))
    img.src = src
  })
}

export function promisify<A extends unknown[], T>(
  fn: (...args: [...A, NodeCallback<T>]) => void,
): (...args: A) => Promise<T> {
  return (...args: A) => new Promise((resolve, reject) => {
    fn(...args, (error: Error | null, value?: T) => {
      if (error) reject(error)
      else resolve(value as T)
    })
  })
}

export async function loadSummary(api: Api, userId: string): Promise<Summary> {
  try {
    const userFn = promisify(api.getUser)
    const user = await userFn(userId)
    if(!user) throw new Error("查不到使用者");
    const ordersFn = promisify(api.getOrders)
    const balanceFn = promisify(api.getBalance)
    return Promise.all([ordersFn(user.accountId), balanceFn(user.accountId)]).then(([orders, balance]) => ({
      name: user.name,
      orderCount: orders.length,
      balance,
    }))
  } catch (error) {
    throw error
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

// 假的圖片：設了 src 之後 5 毫秒，呼叫 onload 或 onerror（'never' = 永遠載不完）
function mockImage(result: 'ok' | 'fail' | 'never') {
  let src = ''

  const img: FakeImage = {
    onload: null,
    onerror: null,
    get src() {
      return src
    },
    set src(value: string) {
      src = value

      if (result === 'never') return

      setTimeout(() => (result === 'ok' ? img.onload?.() : img.onerror?.()), 5)
    },
  }

  return img
}

// 假的錯誤優先型函式
function add(a: number, b: number, callback: NodeCallback<number>) {
  setTimeout(() => callback(null, a + b), 5)
}

function echo<T>(value: T, callback: NodeCallback<T>) {
  setTimeout(() => callback(null, value), 5)
}

// 假的後端
type ApiName = 'user' | 'orders' | 'balance'

function mockApi(options: { fail?: ApiName; ordersMs?: number; balanceMs?: number } = {}) {
  const calls: string[] = []
  const errors = {
    user: new Error('查不到使用者'),
    orders: new Error('訂單服務掛了'),
    balance: new Error('餘額服務掛了'),
  }
  let running = 0
  let maxRunning = 0

  function reply<T>(name: ApiName, arg: string, value: T, ms: number, callback: NodeCallback<T>) {
    calls.push(`${name}:${arg}`)
    maxRunning = Math.max(maxRunning, ++running)

    setTimeout(() => {
      running--

      if (options.fail === name) callback(errors[name])
      else callback(null, value)
    }, ms)
  }

  const api: Api = {
    getUser: (userId, callback) =>
      reply('user', userId, { name: '小明', accountId: 'acc-9' }, 5, callback),
    getOrders: (accountId, callback) =>
      reply('orders', accountId, [{ id: 'a' }, { id: 'b' }, { id: 'c' }], options.ordersMs ?? 20, callback),
    getBalance: (accountId, callback) =>
      reply('balance', accountId, 1500, options.balanceMs ?? 20, callback),
  }

  return { api, errors, calls: () => calls, maxRunning: () => maxRunning }
}

await check('第 1 步：載入成功 → resolve 那個 img', async () => {
  const img = mockImage('ok')

  assert.equal(await valueOf(loadImage(img, '/a.png')), img)
  assert.equal(img.src, '/a.png')
})

await check('第 1 步：還沒載完 → 維持 pending', async () => {
  const r = await outcome(loadImage(mockImage('never'), '/slow.png'), 30)

  assert.equal(r.status, 'pending', `圖片還沒載完，promise 就已經 ${r.status}`)
})

await check('第 1 步：載入失敗 → reject「載入失敗：網址」', async () => {
  const err = await reasonOf(loadImage(mockImage('fail'), '/bad.png'))

  assert.equal(err.message, '載入失敗：/bad.png')
})

await check('第 2 步：參數原樣傳給 fn，resolve callback 給的值', async () => {
  const addAsync = promisify(add)

  assert.equal(await valueOf(addAsync(2, 3)), 5)
})

await check('第 2 步：callback 給 error → reject 那個 error', async () => {
  const boom = new Error('boom')
  const fail = (callback: NodeCallback<number>) => void setTimeout(() => callback(boom), 5)

  assert.equal(await reasonOf(promisify(fail)()), boom)
})

await check('第 2 步：值是 0、空字串、false 也算成功', async () => {
  const echoAsync = promisify(echo<unknown>)

  assert.equal(await valueOf(echoAsync(0)), 0)
  assert.equal(await valueOf(echoAsync('')), '')
  assert.equal(await valueOf(echoAsync(false)), false)
})

await check('第 2 步：promisify 本身不呼叫 fn；每次呼叫新函式才跑一次', async () => {
  let runs = 0

  const next = (callback: NodeCallback<number>) => {
    const id = ++runs
    setTimeout(() => callback(null, id), 5)
  }

  const nextAsync = promisify(next)

  assert.equal(runs, 0, '還沒呼叫新函式，fn 就先跑了')
  assert.equal(await valueOf(nextAsync()), 1)
  assert.equal(await valueOf(nextAsync()), 2)
})

await check('第 2 步：fn 直接 throw → 變成 reject', async () => {
  const broken = (_callback: NodeCallback<number>) => {
    throw new Error('sync boom')
  }

  const err = await reasonOf(promisify(broken)())

  assert.equal(err.message, 'sync boom')
})

await check('第 3 步：回傳 { name, orderCount, balance }', async () => {
  const { api } = mockApi()

  assert.deepEqual(await valueOf(loadSummary(api, 'u1')), {
    name: '小明',
    orderCount: 3,
    balance: 1500,
  })
})

await check('第 3 步：用 getUser 拿到的 accountId 查訂單和餘額', async () => {
  const mock = mockApi()

  await valueOf(loadSummary(mock.api, 'u1'))

  assert.deepEqual([...mock.calls()].sort(), ['balance:acc-9', 'orders:acc-9', 'user:u1'])
})

await check('第 3 步：訂單和餘額要同時查', async () => {
  const mock = mockApi()

  await valueOf(loadSummary(mock.api, 'u1'))

  assert.equal(mock.maxRunning(), 2, '兩支是一支等一支查的')
})

await check('第 3 步：getUser 失敗 → reject 那個錯誤，另外兩支不查', async () => {
  const mock = mockApi({ fail: 'user' })

  assert.equal(await reasonOf(loadSummary(mock.api, 'u1')), mock.errors.user)

  await sleep(30)

  assert.deepEqual(mock.calls(), ['user:u1'])
})

await check('第 3 步：餘額很快就失敗、訂單還沒回來 → reject，而且不能有沒人接的', async () => {
  const before = leaked.length
  const mock = mockApi({ fail: 'balance', ordersMs: 40, balanceMs: 5 })

  assert.equal(await reasonOf(loadSummary(mock.api, 'u1')), mock.errors.balance)

  await sleep(60)

  assert.equal(leaked.length, before, '餘額的 promise 失敗時沒有人接（想想看 await 的順序）')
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
