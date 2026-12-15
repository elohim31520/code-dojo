// 執行：node dsa/06-lru-cache.ts
// 題目 6｜LRU Cache（雜湊表 + 鏈結串列的組合）　難度 ★★★
//
// 實作 LRUCache：容量滿了時，淘汰「最久沒被使用」的項目。
//   - get(key)        ：存在就回傳值，並把它標成「最近使用」；不存在回傳 -1
//   - put(key, value) ：新增或更新，並標成「最近使用」；超過容量時淘汰最久沒用的
//   - 要求：get / put 都是 O(1)
//
// 做法二選一：
//   a) 雜湊表 + 雙向鏈結串列（面試標準答案）
//   b) 利用 Map 會記住插入順序的特性（語言特性，也是實務上最常見的寫法）
//
// 注意：Node 直接跑 .ts 只是「刪掉型別」，不支援 constructor(private x: number) 這種參數屬性，
//       欄位請在 class 內另外宣告。
import { eq, summary, test } from './_test.ts'

// ---------- 你的實作 ----------
class ListNode {
  key: number
  value: number
  prev: ListNode | null = null
  next: ListNode | null = null

  constructor(key: number, value: number) {
    this.key = key
    this.value = value
  }
}

export class LRUCache {
  capacity: number
  map: Map<number, ListNode>
  // dummy 頭尾：head.next 是最久沒用的，tail.prev 是最近使用的
  head: ListNode
  tail: ListNode

  constructor(capacity: number) {
    this.capacity = capacity
    this.map = new Map()
    this.head = new ListNode(0, 0)
    this.tail = new ListNode(0, 0)
    this.head.next = this.tail
    this.tail.prev = this.head
  }

  // 把節點從串列拆下來（前後兩個節點互相接起來）
  private remove(node: ListNode): void {
    node.prev!.next = node.next
    node.next!.prev = node.prev
  }

  // 把節點接到 tail 前面（= 最近使用）
  private addToTail(node: ListNode): void {
    const last = this.tail.prev!
    last.next = node
    node.prev = last
    node.next = this.tail
    this.tail.prev = node
  }

  get(key: number): number {
    const node = this.map.get(key)
    if (!node) return -1
    this.remove(node)
    this.addToTail(node)
    return node.value
  }

  put(key: number, value: number): void {
    const existing = this.map.get(key)
    if (existing) {
      existing.value = value
      this.remove(existing)
      this.addToTail(existing)
      return
    }
    if (this.map.size >= this.capacity) {
      const oldest = this.head.next!
      this.remove(oldest)
      this.map.delete(oldest.key)
    }
    const node = new ListNode(key, value)
    this.map.set(key, node)
    this.addToTail(node)
  }
}

// ---------- 測試（不要改） ----------
test('LeetCode 範例', () => {
  const c = new LRUCache(2)
  c.put(1, 1)
  c.put(2, 2)
  eq(c.get(1), 1)
  c.put(3, 3) // 淘汰 2
  eq(c.get(2), -1)
  c.put(4, 4) // 淘汰 1
  eq(c.get(1), -1)
  eq(c.get(3), 3)
  eq(c.get(4), 4)
})

test('更新既有的 key 不會佔用額外容量，而且要刷新「最近使用」', () => {
  const c = new LRUCache(2)
  c.put(1, 1)
  c.put(2, 2)
  c.put(1, 10) // 更新 1 → 現在最久沒用的是 2
  c.put(3, 3) // 淘汰 2
  eq(c.get(1), 10)
  eq(c.get(2), -1)
  eq(c.get(3), 3)
})

test('get 也會刷新「最近使用」', () => {
  const c = new LRUCache(2)
  c.put(1, 1)
  c.put(2, 2)
  c.get(1) // 1 變成最近使用 → 最久沒用的是 2
  c.put(3, 3) // 淘汰 2，不是 1
  eq(c.get(1), 1)
  eq(c.get(2), -1)
})

test('容量 1', () => {
  const c = new LRUCache(1)
  c.put(1, 1)
  c.put(2, 2)
  eq(c.get(1), -1)
  eq(c.get(2), 2)
})

test('值是 0 要能正常取回（別用 || 判斷）', () => {
  const c = new LRUCache(2)
  c.put(1, 0)
  eq(c.get(1), 0)
})

test('不存在的 key', () => eq(new LRUCache(2).get(99), -1))

test('大量操作（每個操作要 O(1)）', () => {
  const c = new LRUCache(1000)
  for (let i = 0; i < 200_000; i++) c.put(i, i)
  eq(c.get(199_999), 199_999)
  eq(c.get(199_000), 199_000) // 最後 1000 個（199000 ~ 199999）還在
  eq(c.get(198_999), -1) // 再前一個已被淘汰
})

summary()
