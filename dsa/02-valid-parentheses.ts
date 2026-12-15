// 執行：node dsa/02-valid-parentheses.ts
// 題目 2｜括號配對（Stack）　難度 ★☆☆
//
// 字串 s 只考慮 ()、[]、{} 三種括號，其他字元一律忽略。
// 回傳括號是否「合法配對」：
//   - 每個左括號要被同類型的右括號關閉
//   - 要以正確的順序關閉（不能交錯，例如 "([)]" 不合法）
//   - 要求：時間 O(n)
import { eq, summary, test } from './_test.ts'

// ---------- 你的實作 ----------
export function isValid(s: string): boolean {
  const pairs: Record<string, string> = {
    ')': '(',
    ']': '[',
    '}': '{',
  }
  const stack = []
  for (const char of s) {
    if (char === '(' || char === '[' || char === '{') {
      stack.push(char)
    } else if (char in pairs) {
      if (stack.pop()! !== pairs[char]) return false
    }
  }
  return stack.length === 0
}

// ---------- 測試（不要改） ----------
test('空字串', () => eq(isValid(''), true))
test('一組', () => eq(isValid('()'), true))
test('三種並排', () => eq(isValid('()[]{}'), true))
test('巢狀', () => eq(isValid('{[]}'), true))
test('([{}])', () => eq(isValid('([{}])'), true))
test('類型不符', () => eq(isValid('(]'), false))
test('交錯', () => eq(isValid('([)]'), false))
test('只有左括號', () => eq(isValid('(('), false))
test('只有右括號（stack 空了還要 pop）', () => eq(isValid('))'), false))
test('左括號比較多', () => eq(isValid('(()'), false))
test('忽略其他字元', () => eq(isValid('a(b[c]d)e'), true))
test('忽略其他字元但不合法', () => eq(isValid('a(b]c'), false))
test('很深的巢狀', () => eq(isValid('('.repeat(100_000) + ')'.repeat(100_000)), true))

summary()
