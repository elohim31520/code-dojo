// 執行：node dsa/11-friend-circles.ts
// 題目 11｜朋友圈（Graph・BFS）　難度 ★★
// 答案沒有放在檔案裡 —— 寫完（或卡住）再叫我批改 / 提示。
//
// pairs 列出「哪兩個人是朋友」，朋友是雙向的。直接或間接認識的人，算在同一個朋友圈。
//
//   Amy ── Bob ── Cat        Dan ── Eve        Fox
//   └─── 第 1 個圈 ───┘        └ 第 2 個圈┘        第 3 個圈
//
// 三個函式，一步接一步，後面用得到前面的。每做完一步就可以跑一次看分數：
//
//   第 1 步  buildFriends(pairs)：做出「每個人 → 他的朋友們」
//     Amy → [Bob]
//     Bob → [Amy, Cat]
//
//   第 2 步  circleOf(pairs, start)：回傳 start 那一圈的所有人（含自己，順序不拘）
//     circleOf(pairs, 'Cat') → Cat、Bob、Amy
//     沒有任何朋友的人（Fox）→ ['Fox']
//
//   第 3 步  countCircles(people, pairs)：總共有幾個朋友圈
//     people 是所有人的名單，上面的例子 → 3
//
// 想法：
//   第 2 步 跟上一題是同一套（queue + seen），只是不用記次數，也沒有目標：
//           一直找到 queue 空掉，seen 裡面的人就是答案。
//   第 3 步 照名單一個一個看：這個人還沒被算過，就代表發現一個新的圈，
//           把他那整圈都記成「算過了」。
//
// 會用到的語法：
//   map.has(k)、map.set(k, [])、map.get(k)!.push(v)
//   seen.add(x)、seen.has(x)、[...seen]（Set 轉成陣列）
//   queue.push(x)、queue.shift()
//   for (const x of 陣列) { ... }
import { eq, summary, test } from './_test.ts'

export type Pair = [string, string]

// ---------- 你的實作 ----------
export function buildFriends(pairs: Pair[]): Map<string, string[]> {
  const map = new Map()
  for (const [k, t] of pairs) {
    if(!map.has(k)) map.set(k, [])
    if(!map.has(t)) map.set(t, [])
    map.get(k).push(t)
    map.get(t).push(k)
  }
  return map
}

export function circleOf(pairs: Pair[], start: string): string[] {
  const map = buildFriends(pairs)
  const queue = [start]
  const seen = new Set([start])

  while (queue.length) {
    const cur = queue.shift()!
    for (const element of map.get(cur) ?? []) {
      if (seen.has(element)) continue
      seen.add(element)
      queue.push(element)
    }
  }
  return new Array(...seen)
}

export function countCircles(people: string[], pairs: Pair[]): number {
  const done = new Set()
  let count = 0
  for (const cur of people) {
    if (done.has(cur)) continue
    count+=1
    for (const person of circleOf(pairs, cur)) done.add(person)
  }
  return count
}

// ---------- 測試（不要改） ----------
const people = ['Amy', 'Bob', 'Cat', 'Dan', 'Eve', 'Fox']
const pairs: Pair[] = [
  ['Amy', 'Bob'],
  ['Bob', 'Cat'],
  ['Dan', 'Eve'],
]

const sorted = (list: string[] | undefined) => list?.toSorted()

test('第 1 步：朋友是雙向的', () => {
  const friends = buildFriends(pairs)
  eq(sorted(friends.get('Amy')), ['Bob'])
  eq(sorted(friends.get('Bob')), ['Amy', 'Cat'])
  eq(sorted(friends.get('Cat')), ['Bob'])
})

test('第 2 步：直接和間接的朋友都算', () => {
  eq(sorted(circleOf(pairs, 'Amy')), ['Amy', 'Bob', 'Cat'])
  eq(sorted(circleOf(pairs, 'Cat')), ['Amy', 'Bob', 'Cat'])
  eq(sorted(circleOf(pairs, 'Eve')), ['Dan', 'Eve'])
})

test('第 2 步：沒有朋友的人，圈裡只有自己', () => eq(circleOf(pairs, 'Fox'), ['Fox']))

test('第 2 步：互相都認識（繞成一圈）也要停得下來，且名字不重複', () =>
  eq(
    sorted(
      circleOf(
        [
          ['A', 'B'],
          ['B', 'C'],
          ['C', 'A'],
        ],
        'A',
      ),
    ),
    ['A', 'B', 'C'],
  ))

test('第 3 步：例子裡有 3 個圈', () => eq(countCircles(people, pairs), 3))

test('第 3 步：沒有人是朋友 → 一人一圈', () => eq(countCircles(people, []), 6))

test('第 3 步：全部串在一起 → 1', () =>
  eq(
    countCircles(
      ['A', 'B', 'C', 'D'],
      [
        ['C', 'D'],
        ['A', 'B'],
        ['B', 'C'],
      ],
    ),
    1,
  ))

test('第 3 步：沒有任何人 → 0', () => eq(countCircles([], []), 0))

summary()
