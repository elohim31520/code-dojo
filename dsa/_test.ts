// 迷你測試工具：每題共用，不用裝任何套件。
// 通過會印 ✅，失敗印 ❌ 和差異；全部跑完後印統計，有失敗時 exit code 為 1。
import { deepStrictEqual } from 'node:assert/strict'

let passed = 0
let failed = 0

export function eq(actual: unknown, expected: unknown): void {
  deepStrictEqual(actual, expected)
}

export function test(name: string, fn: () => void): void {
  try {
    fn()
    passed++
    console.log(`  ✅ ${name}`)
  } catch (e) {
    failed++
    const msg = e instanceof Error ? e.message : String(e)
    console.log(`  ❌ ${name}\n     ${msg.split('\n').slice(0, 6).join('\n     ')}`)
  }
}

export function summary(): void {
  const total = passed + failed
  console.log(
    failed === 0 ? `\n🎉 全部通過 ${passed}/${total}` : `\n還沒過：通過 ${passed}/${total}`,
  )
  if (failed > 0) process.exitCode = 1
}
