// 執行：node dsa/05-validate-bst.ts
// 題目 5｜二元搜尋樹（Tree）　難度 ★★☆
//
// A. isValidBST：判斷是不是合法的二元搜尋樹。
//    合法 = 對每個節點，「整棵左子樹」都 < 它，「整棵右子樹」都 > 它（不允許重複值）。
//    陷阱：只比較「節點和它的左右孩子」是不夠的。
// B. kthSmallest：回傳 BST 裡第 k 小的值（k 從 1 開始）。
//    提示：BST 的 in-order 走訪是由小到大。試試不用遞迴（自己用 stack）。
import { eq, summary, test } from './_test.ts'

export class TreeNode {
  val: number
  left: TreeNode | null
  right: TreeNode | null
  constructor(val: number, left: TreeNode | null = null, right: TreeNode | null = null) {
    this.val = val
    this.left = left
    this.right = right
  }
}

// ---------- 你的實作 ----------
export function isValidBST(root: TreeNode | null): boolean {
  throw new Error('TODO')
}

export function kthSmallest(root: TreeNode | null, k: number): number {
  throw new Error('TODO')
}

// ---------- 測試（不要改） ----------
/** 依 LeetCode 的 level-order 陣列格式建樹，null 代表沒有節點 */
function build(arr: Array<number | null>): TreeNode | null {
  if (arr.length === 0 || arr[0] == null) return null
  const root = new TreeNode(arr[0])
  const queue = [root]
  let i = 1
  while (queue.length > 0 && i < arr.length) {
    const node = queue.shift()!
    const l = arr[i++]
    if (l != null) {
      node.left = new TreeNode(l)
      queue.push(node.left)
    }
    if (i < arr.length) {
      const r = arr[i++]
      if (r != null) {
        node.right = new TreeNode(r)
        queue.push(node.right)
      }
    }
  }
  return root
}

test('A 基本合法', () => eq(isValidBST(build([2, 1, 3])), true))
test('A 空樹', () => eq(isValidBST(null), true))
test('A 單一節點', () => eq(isValidBST(build([1])), true))
test('A 完整合法', () => eq(isValidBST(build([3, 1, 5, 0, 2, 4, 6])), true))
test('A 右孩子比 root 小', () => eq(isValidBST(build([5, 1, 4, null, null, 3, 6])), false))
test('A 孫子違規（只比孩子會漏掉）', () => eq(isValidBST(build([5, 4, 6, null, null, 3, 7])), false))
test('A 不允許重複值', () => eq(isValidBST(build([2, 2, 2])), false))
test('A 左孩子等於 root', () => eq(isValidBST(build([1, 1])), false))
test('A 極值', () => eq(isValidBST(build([Number.MAX_SAFE_INTEGER])), true))
test('A 很深的樹（遞迴要小心）', () => {
  let root: TreeNode | null = null
  for (let v = 10_000; v >= 1; v--) root = new TreeNode(v, null, root) // 向右的斜樹 1→2→3…
  eq(isValidBST(root), true)
})

test('B k=1', () => eq(kthSmallest(build([3, 1, 4, null, 2]), 1), 1))
test('B k=3', () => eq(kthSmallest(build([5, 3, 6, 2, 4, null, null, 1]), 3), 3))
test('B k=最後一個', () => eq(kthSmallest(build([5, 3, 6, 2, 4, null, null, 1]), 6), 6))
test('B 單一節點', () => eq(kthSmallest(build([7]), 1), 7))

summary()
