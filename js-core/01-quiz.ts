// 執行：node js-core/01-quiz.ts
// 一份考卷四題，難度中等（前端日常會碰到的 JS 基本功）。每寫完一題就可以先跑一次看分數。
// 答案沒有放在檔案裡 —— 寫完（或卡住）再叫我批改 / 講解。
//
// 規則：
//   - 只改「作答區」，「測試」區不要動
//   - 不能裝套件，純 TS / Node 內建

import assert from 'node:assert/strict'

const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms))

// ================================================================
// Q1（預測輸出）var / let、this、淺拷貝、hoisting　★☆☆
// ================================================================
// 不要先執行！讀 runQ1()，把最後 logs 陣列的內容「依序」填進 q1Answer（每一項都是字串）。
// 提示：這個檔案是 ES module，裡面一律是 strict mode。

const q1Answer: string[] = [
  // 例：'3,3,3',
]

function runQ1() {
  const logs: string[] = []
  const log = (v: unknown) => void logs.push(String(v))

  const fnsVar: Array<() => number> = []
  for (var i = 0; i < 3; i++) fnsVar.push(() => i)
  log(fnsVar.map((f) => f()).join(','))

  const fnsLet: Array<() => number> = []
  for (let j = 0; j < 3; j++) fnsLet.push(() => j)
  log(fnsLet.map((f) => f()).join(','))

  log(['1', '2', '3'].map(parseInt).join(','))

  const counter = {
    n: 0,
    inc() {
      this.n++
      return this.n
    },
  }
  const { inc } = counter
  try {
    log(inc())
  } catch (e) {
    log((e as Error).name)
  }
  log(counter.n)

  const orig = { user: { age: 20 }, tags: ['a'] }
  const copy = { ...orig }
  copy.user.age = 30
  copy.tags = ['b']
  log(`${orig.user.age},${orig.tags[0]}`)

  log(`${typeof hoisted},${typeof notHoisted}`)
  function hoisted() {}
  var notHoisted = () => {}

  return logs
}

// ================================================================
// Q2（實作）debounce，附 cancel / flush　★★☆
// ================================================================
// debounce(fn, ms) 回傳 debounced 函式，行為：
//   1) 每次呼叫都重新計時；「安靜」ms 毫秒後才執行 fn，帶的是「最後一次」呼叫的參數
//   2) debounced.cancel()：取消還沒執行的那次（沒有待執行的就什麼都不做）
//   3) debounced.flush()：有待執行的 → 立刻用最後一次的參數執行，並且不能之後又再執行一次；
//      沒有待執行的 → 什麼都不做
//   4) fn 執行過後再呼叫 debounced，是全新的一輪
//   5) 不能留下沒清掉的計時器

export type Debounced<A extends unknown[]> = ((...args: A) => void) & {
  cancel(): void
  flush(): void
}

export function debounce<A extends unknown[]>(fn: (...args: A) => void, ms: number): Debounced<A> {
  void fn
  void ms
  throw new Error('TODO')
}

// ================================================================
// Q3（找 bug）事件發射器　★★☆
// ================================================================
// createEmitter 目前有好幾個 bug，請修好，要求：
//   1) on(event, fn) / once(event, fn) 都回傳「取消訂閱」的函式
//   2) once 只觸發一次；而且 off(event, fn) 用「原本傳進去的 fn」也要能移除 once 註冊的 handler
//   3) 方法要能「解構出來單獨用」：const { on, emit } = createEmitter() 之後 on(...) 也要正常
//   4) emit 以「呼叫當下」的 handler 清單為準：
//        - handler 執行途中有人取消訂閱（包含 once 觸發完自動移除），其他 handler 不能被跳過
//        - 執行途中新增的 handler，要等下一次 emit 才會被執行
//   5) emit 回傳「這次有沒有任何 handler 被呼叫」

export type Handler = (...args: unknown[]) => void

export interface Emitter {
  on(event: string, fn: Handler): () => void
  once(event: string, fn: Handler): () => void
  off(event: string, fn: Handler): void
  emit(event: string, ...args: unknown[]): boolean
}

export function createEmitter(): Emitter {
  const handlers = new Map<string, Handler[]>()

  function add (event: string, fn: Handler, once: boolean ){
    const list = handlers.get(event) ?? []
    handlers.set(event, [...list, fn])
  }

  function remove (event: string, fn: Handler){
    handlers.set(
      event,
      (handlers.get(event) ?? []).filter(vo => vo !== fn)
    )
  }

  return {
    on(event, fn) {
      ;(handlers[event] ??= []).push(fn)
      return () => this.off(event, fn)
    },

    once(event, fn) {
      this.off(event, wrapper)
      fn(...args)
      return this.on(event, wrapper)
    },

    off(event, fn) {
      const list = handlers[event]
      if (!list || !list.length) return
      handlers[event] = list.filter((vo) => vo !== fn)
    },

    emit(event, ...args) {
      const list = handlers[event]
      if (!list || !list.length) return false
      for (let i = 0; i < list.length; i++) list[i]!(...args)
      return true
    },
  }
}

// ================================================================
// Q4（實作）deepClone　★★☆
// ================================================================
// 實作 deepClone(value)，回傳深拷貝。不能用 structuredClone，也不能用 JSON.parse(JSON.stringify())。
//   - 原始值（含 null / undefined）直接回傳
//   - 陣列、一般物件：遞迴複製（key 為 undefined 的欄位也要保留）
//   - Date：複製成新的 Date（同一個時間）
//   - Map / Set：複製成新的 Map / Set，裡面的 value / 元素也要深拷貝（Map 的 key 保持原樣即可）
//   - 函式：直接回傳同一個，不複製
//   - 循環參照：a.self = a 要能複製，且 clone.self === clone（不能無限遞迴）
//   - 同一個物件被多處參照，複製後也要還是「同一個」（共用結構要保留，不是各複製一份）

export function deepClone<T>(value: T): T {
  void value
  throw new Error('TODO')
}

// ================================================================
// 測試（不要改）
// ================================================================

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

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Obj = Record<string, any>

// ---------- Q1 ----------
await check('Q1 輸出順序', () => {
  const actual = runQ1()
  assert.ok(q1Answer.length > 0, '還沒作答')
  const i = actual.findIndex((v, idx) => v !== q1Answer[idx])
  assert.ok(
    i === -1 && actual.length === q1Answer.length,
    i === -1 ? `項數不對（應該有 ${actual.length} 項）` : `第 ${i + 1} 項不對`,
  )
})

// ---------- Q2 ----------
await check('Q2 debounce：連續呼叫只執行一次，用最後一次的參數', async () => {
  const calls: number[] = []
  const d = debounce((n: number) => void calls.push(n), 50)
  d(1)
  await sleep(20)
  d(2)
  await sleep(20)
  d(3)
  await sleep(20)
  assert.deepEqual(calls, [], '還沒安靜夠久，不該執行')
  await sleep(80)
  assert.deepEqual(calls, [3])
})

await check('Q2 debounce：執行過後再呼叫是新的一輪', async () => {
  const calls: string[] = []
  const d = debounce((s: string) => void calls.push(s), 30)
  d('a')
  await sleep(70)
  d('b')
  await sleep(70)
  assert.deepEqual(calls, ['a', 'b'])
})

await check('Q2 debounce.cancel：取消待執行的呼叫，沒有待執行時不出錯', async () => {
  const calls: string[] = []
  const d = debounce((s: string) => void calls.push(s), 30)
  d.cancel()
  d('x')
  d.cancel()
  assert.ok(!process.getActiveResourcesInfo().includes('Timeout'), 'cancel 之後計時器要清掉')
  await sleep(70)
  assert.deepEqual(calls, [], 'cancel 之後不該執行')
  d('y')
  await sleep(70)
  assert.deepEqual(calls, ['y'], 'cancel 之後還要能正常使用')
})

await check('Q2 debounce.flush：立刻執行，且之後不會再執行一次', async () => {
  const calls: string[] = []
  const d = debounce((s: string) => void calls.push(s), 30)
  d('a')
  d('b')
  d.flush()
  assert.deepEqual(calls, ['b'], 'flush 要立刻用最後一次的參數執行')
  assert.ok(!process.getActiveResourcesInfo().includes('Timeout'), 'flush 之後計時器要清掉')
  await sleep(70)
  assert.deepEqual(calls, ['b'], 'flush 之後不能又執行一次')
  d.flush()
  assert.deepEqual(calls, ['b'], '沒有待執行的呼叫時 flush 什麼都不做')
})

// ---------- Q3 ----------
await check('Q3 on / emit / 取消訂閱，emit 回傳有沒有 handler 被呼叫', () => {
  const em = createEmitter()
  const got: unknown[] = []
  const off = em.on('a', (x) => void got.push(x))
  assert.equal(em.emit('a', 1), true)
  off()
  assert.equal(em.emit('a', 2), false, '沒有任何 handler 時 emit 要回傳 false')
  assert.equal(em.emit('never'), false)
  assert.deepEqual(got, [1])
})

await check('Q3 解構出來單獨使用也要正常（不能依賴 this）', () => {
  const { on, once, emit } = createEmitter()
  const got: unknown[] = []
  const off = on('a', (x) => void got.push(x))
  once('b', (x) => void got.push(x))
  emit('a', 1)
  emit('b', 2)
  emit('b', 3)
  off()
  emit('a', 4)
  assert.deepEqual(got, [1, 2])
})

await check('Q3 once：只觸發一次，回傳的取消函式有效', () => {
  const { once, emit } = createEmitter()
  let n = 0
  once('a', () => void n++)
  emit('a')
  emit('a')
  assert.equal(n, 1)
  const off = once('b', () => void n++)
  assert.equal(typeof off, 'function', 'once 要回傳取消訂閱的函式')
  off()
  emit('b')
  assert.equal(n, 1, '取消之後不該觸發')
})

await check('Q3 off(event, fn) 用原本的 fn 也能移除 once 註冊的 handler', () => {
  const { once, off, emit } = createEmitter()
  let n = 0
  const fn = () => void n++
  once('a', fn)
  off('a', fn)
  emit('a')
  assert.equal(n, 0)
})

await check('Q3 emit 途中有 handler 取消訂閱，其他 handler 不能被跳過', () => {
  const { on, once, emit } = createEmitter()
  const order: string[] = []
  once('a', () => void order.push('1'))
  on('a', () => void order.push('2'))
  on('a', () => void order.push('3'))
  emit('a')
  assert.deepEqual(order, ['1', '2', '3'], 'once 自己移除之後，後面的 handler 被跳過了')
  emit('a')
  assert.deepEqual(order, ['1', '2', '3', '2', '3'])
})

await check('Q3 emit 途中新增的 handler，下一次 emit 才會被執行', () => {
  const { on, emit } = createEmitter()
  const order: string[] = []
  on('a', () => {
    order.push('x')
    on('a', () => void order.push('late'))
  })
  emit('a')
  assert.deepEqual(order, ['x'], '這一輪不該執行途中才新增的 handler')
  emit('a')
  assert.deepEqual(order, ['x', 'x', 'late'])
})

// ---------- Q4 ----------
await check('Q4 deepClone：原始值、巢狀物件與陣列', () => {
  assert.equal(deepClone(1), 1)
  assert.equal(deepClone('s'), 's')
  assert.equal(deepClone(null), null)
  assert.equal(deepClone(undefined), undefined)

  const orig: Obj = { a: 1, b: { c: [1, { d: 2 }] } }
  const c = deepClone(orig)
  assert.deepEqual(c, orig)
  assert.notEqual(c, orig)
  assert.notEqual(c.b, orig.b)
  assert.notEqual(c.b.c, orig.b.c)
  assert.notEqual(c.b.c[1], orig.b.c[1])
  c.b.c[1].d = 99
  assert.equal(orig.b.c[1].d, 2, '改了拷貝，原本的不該跟著變')
})

await check('Q4 deepClone：Date', () => {
  const orig = { d: new Date(2024, 0, 1) }
  const c = deepClone(orig)
  assert.ok(c.d instanceof Date, '要還是 Date，不是字串或一般物件')
  assert.notEqual(c.d, orig.d)
  assert.equal(c.d.getTime(), orig.d.getTime())
})

await check('Q4 deepClone：Map / Set（內容也要深拷貝）', () => {
  const orig = { m: new Map([['k', { v: 1 }]]), s: new Set([{ x: 1 }]) }
  const c = deepClone(orig)
  assert.ok(c.m instanceof Map && c.s instanceof Set, '要還是 Map / Set')
  assert.notEqual(c.m, orig.m)
  assert.notEqual(c.s, orig.s)
  assert.notEqual(c.m.get('k'), orig.m.get('k'), 'Map 裡的 value 也要複製')
  assert.deepEqual(c.m.get('k'), { v: 1 })
  const [item] = [...c.s]
  assert.notEqual(item, [...orig.s][0], 'Set 裡的元素也要複製')
  assert.deepEqual(item, { x: 1 })
})

await check('Q4 deepClone：函式原樣保留、undefined 欄位不能消失', () => {
  const fn = () => 1
  const c = deepClone({ fn, u: undefined, n: null })
  assert.equal(c.fn, fn)
  assert.ok('u' in c, 'key 為 undefined 的欄位要保留')
  assert.equal(c.n, null)
})

await check('Q4 deepClone：循環參照', () => {
  const a: Obj = { name: 'a' }
  a.self = a
  a.list = [a]
  const c = deepClone(a)
  assert.notEqual(c, a)
  assert.equal(c.name, 'a')
  assert.equal(c.self, c, 'clone.self 應該指回 clone 自己')
  assert.equal(c.list[0], c)
})

await check('Q4 deepClone：同一個物件被多處參照，複製後仍是同一個', () => {
  const shared = { x: 1 }
  const orig = { p: shared, q: [shared] }
  const c = deepClone(orig)
  assert.notEqual(c.p, shared, '要複製，不是原本那個')
  assert.equal(c.p, c.q[0], '原本是同一個物件，複製後也要是同一個')
})

console.log(`\n${passed}/${total} 通過`)
