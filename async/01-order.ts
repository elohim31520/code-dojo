// 執行：node async/01-order.ts
// 先不要執行！先在紙上寫出「輸出順序」，再跑跑看對答案。

console.log('1')

setTimeout(() => console.log('2'), 0)

Promise.resolve().then(() => console.log('3'))

async function foo() {
  console.log('4')
  await bar()
  console.log('5')
}

async function bar() {
  console.log('6')
}

foo()

queueMicrotask(() => console.log('7'))

new Promise<void>((resolve) => {
  console.log('8')
  resolve()
}).then(() => console.log('9'))

console.log('10')

/*
 * ===== 解答 =====
 * 輸出：1 4 6 8 10 3 5 7 9 2
 *
 * 常見錯誤：以為 `await bar()` 在 bar 跑完後會立刻繼續，把 5 放在 6 後面。
 * 正確：await 一定會讓出執行權，後面的程式碼會被丟進 microtask queue，
 *       要等目前同步程式碼全部跑完才會執行。
 *
 * 1) 同步階段（由上到下）
 *    1   第一行
 *    4   進入 foo()
 *    6   foo 呼叫 bar()，bar 同步印出
 *    8   new Promise 的 executor 是同步執行
 *    10  最後一行
 *
 * 2) 同步階段中排進佇列的回呼
 *    macrotask : setTimeout 回呼 (2)
 *    microtask（依排入順序）:
 *      a. Promise.resolve().then 的回呼 (3)
 *      b. await bar() 之後的 foo 後半段 (5)
 *      c. queueMicrotask 的回呼 (7)
 *      d. new Promise(...).then 的回呼 (9)
 *
 * 3) 非同步階段
 *    同步結束 → 先清空整個 microtask queue → 3 5 7 9
 *    再執行 macrotask → 2
 *
 * 口訣：同步 → microtask（含 await 之後）→ macrotask（setTimeout 等）
 */
