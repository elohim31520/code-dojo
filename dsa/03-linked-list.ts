// 執行：node dsa/03-linked-list.ts
// 題目 3｜Linked List　難度 ★★☆
//
// A. reverseList：把單向鏈結串列翻轉，回傳新的 head。
//    要求：原地翻轉（不能 new 新節點）、額外空間 O(1)。
// B. hasCycle：判斷鏈結串列有沒有環。
//    要求：額外空間 O(1)（提示：Floyd 龜兔賽跑，不能用 Set 存走過的節點）。
import { eq, summary, test } from './_test.ts'

export class ListNode {
  val: number
  next: ListNode | null
  constructor(val: number, next: ListNode | null = null) {
    this.val = val
    this.next = next
  }
}

// ---------- 你的實作 ----------
export function reverseList(head: ListNode | null): ListNode | null {}

export function hasCycle(head: ListNode | null): boolean {
  throw new Error('TODO')
}

// ---------- 測試（不要改） ----------
/** 建一條 vals 對應的鏈結串列，回傳所有節點（方便做出環、檢查身分） */
function link(vals: number[]): ListNode[] {
  const nodes = vals.map((v) => new ListNode(v))
  nodes.forEach((n, i) => (n.next = nodes[i + 1] ?? null))
  return nodes
}

function toArray(head: ListNode | null, limit = 1000): number[] {
  const out: number[] = []
  for (let n = head; n && out.length < limit; n = n.next) out.push(n.val)
  return out
}

test('A 基本', () => eq(toArray(reverseList(link([1, 2, 3, 4, 5])[0]!)), [5, 4, 3, 2, 1]))
test('A 兩個節點', () => eq(toArray(reverseList(link([1, 2])[0]!)), [2, 1]))
test('A 一個節點', () => eq(toArray(reverseList(link([1])[0]!)), [1]))
test('A 空串列', () => eq(reverseList(null), null))
test('A 要原地翻轉：新 head 就是舊的最後一個節點', () => {
  const nodes = link([1, 2, 3])
  const head = reverseList(nodes[0]!)
  eq(head === nodes[2], true)
  eq(nodes[0]!.next, null) // 舊 head 變成尾巴，next 要是 null
})
test('A 很長的串列（遞迴解會 stack overflow）', () => {
  const vals = Array.from({ length: 200_000 }, (_, i) => i)
  const head = reverseList(link(vals)[0]!)
  eq(head!.val, 199_999)
})

test('B 沒有環', () => eq(hasCycle(link([1, 2, 3])[0]!), false))
test('B 空串列', () => eq(hasCycle(null), false))
test('B 一個節點、沒環', () => eq(hasCycle(link([1])[0]!), false))
test('B 尾巴接回中間', () => {
  const nodes = link([1, 2, 3, 4])
  nodes[3]!.next = nodes[1]!
  eq(hasCycle(nodes[0]!), true)
})
test('B 尾巴接回 head', () => {
  const nodes = link([1, 2, 3])
  nodes[2]!.next = nodes[0]!
  eq(hasCycle(nodes[0]!), true)
})
test('B 單一節點自己指自己', () => {
  const nodes = link([1])
  nodes[0]!.next = nodes[0]!
  eq(hasCycle(nodes[0]!), true)
})

summary()
