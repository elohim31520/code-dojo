// 執行：node async/02-limit-concurrency.ts
// 題目：實作 `limitConcurrency`，下面的測試要全部通過。

/**
 * 同時最多執行 `limit` 個 task，結果依「原本順序」回傳。
 * 任一 task reject → 整體 reject（行為同 Promise.all）。
 */
export async function limitConcurrency<T>(
  tasks: Array<() => Promise<T>>,
  limit: number,
): Promise<T[]> {
  const results: T[] = new Array(tasks.length)
  let next = 0

  // 每個 worker 不斷從共用佇列領下一個 task，領完就結束
  async function worker() {
    while (next < tasks.length) {
      const index = next++ // JS 單執行緒，領 index 不會有 race condition
      results[index] = await tasks[index]!() // 注意要「呼叫」task；用 index 存 → 順序正確
    }
  }

  // 開 limit 個 worker 同時跑，就自然限制了同時數量
  const workers = Array.from({ length: Math.min(limit, tasks.length) }, worker)

  // 任一 worker 拋錯 → Promise.all reject
  await Promise.all(workers)
  return results
}

/*
 * ===== 你原本版本的問題 =====
 * 1) `while (...) { await worker() }` 是「一個一個等」，同時數量永遠是 1，
 *    迴圈要放進 worker 裡面，然後「同時啟動 limit 個 worker」。
 * 2) `await tasks[index]` 少了 `()`，task 是函式，要呼叫才會執行。
 * 3) `results.push(res)` 依「完成順序」塞，順序會亂；要用 `results[index] = ...`。
 * 4) 函式沒有 return，回傳 undefined。
 */

// ---------- 測試（不要改） ----------
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

let running = 0
let maxRunning = 0
const mk = (id: number, ms: number) => async () => {
  running++
  maxRunning = Math.max(maxRunning, running)
  await sleep(ms)
  running--
  return id
}

const result = await limitConcurrency([mk(1, 50), mk(2, 10), mk(3, 30), mk(4, 10), mk(5, 20)], 2)
console.assert(JSON.stringify(result) === '[1,2,3,4,5]', '順序錯誤', result)
console.assert(maxRunning === 2, `同時數量應為 2，實際 ${maxRunning}`)

const failed = await limitConcurrency(
  [
    mk(1, 10),
    async () => {
      throw new Error('boom')
    },
  ],
  2,
).then(
  () => 'resolved',
  (e: Error) => e.message,
)
console.assert(failed === 'boom', '應該 reject boom', failed)
console.log('done')
