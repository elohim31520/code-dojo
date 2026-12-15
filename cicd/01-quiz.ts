// 執行：node cicd/01-quiz.ts
// 一份考卷四題，由簡到難。每寫完一題就可以先跑一次看分數，不用等全部寫完。
// 主題：CI/CD（以 GitLab CI 的設定為題材）
// 答案沒有放在檔案裡 —— 寫完（或卡住）再叫我批改 / 講解。
//
// 規則：
//   - 只改「作答區」，「測試」區不要動
//   - 不能裝套件，純 TS / Node 內建

import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'

// ================================================================
// Q1（找 bug · 暖身）rules 的 tag 比對
// ================================================================
// 假設 production 是靠 git tag 觸發的：
//   PC   → v3-主.次.修     例：v3-0.0.1
//   手機 → v3-m-主.次.修   例：v3-m-0.0.1
// .gitlab-ci.yml 裡的寫法是：  if: '$CI_COMMIT_TAG =~ /^v3-[0-9]+\.[0-9]+\.[0-9]+$/'
//
// 下面的 releaseTarget 想做同樣的事，但寫得有 bug，會讓不該上線的 tag 也被放行。
// 請修好，要求：
//   1) 只有「整串完整符合格式」的 tag 才回傳 'pc' / 'mobile'，其餘一律 null
//   2) 數字之間的 . 只能是真正的點號，不能是任意字元

export type ReleaseTarget = 'pc' | 'mobile'

export function releaseTarget(tag: string): ReleaseTarget | null {
  if (/^v3-m-\d+\.\d+\.\d+$/.test(tag)) return 'mobile'
  if (/^v3-\d+\.\d+\.\d+$/.test(tag)) return 'pc'
  return null
}

// ================================================================
// Q2（預測輸出）script 會不會繼續往下跑
// ================================================================
// .gitlab-ci.yml 的 script 是交給 shell（sh）執行的。下面 6 段腳本，每段各用 `sh -c` 跑一次
// （環境變數是空的，所以 MISSING、TOKEN 都沒有設定）。
// 不要先執行！把每段「印到 stdout 的每一行」依序填進 q2Answer，什麼都沒印就填 []。
// 提示：stderr 的錯誤訊息不算 stdout；想想哪些情況 shell 會直接結束、哪些不會。

export const q2Scripts: string[] = [
  'echo a; false; echo b',
  'set -e; echo a; false; echo b',
  'set -eu; echo start; echo "$MISSING"; echo end',
  ': "${TOKEN:?TOKEN is required}"; echo deploying',
  'set -e; false && echo x; echo after',
  'false | echo hi; echo "status=$?"',
]

const q2Answer: string[][] = [
  // 依序對應上面 6 段腳本，例：['a', 'b'], []
]

// ================================================================
// Q3（實作）pipeline 要跑多久：stage 與 needs
// ================================================================
// 每個 job 有所屬 stage、執行秒數，可選的 needs（要等哪些 job 做完）。
// 規則（跟 GitLab 一致）：
//   - 沒寫 needs 的 job：要等「所有排在它前面 stage 的 job」全部結束才開始；
//     同一個 stage 內的 job 互不等待（平行）
//   - 有寫 needs 的 job：只等 needs 列的那些 job，不管 stage；needs: [] 代表立刻開始
//   - 開始時間 = 它要等的所有 job 的完成時間的最大值（沒有要等的 = 0）
//   - finish[name] = 開始時間 + seconds；total = 所有 job 的 finish 最大值
//   - needs 指到不存在的 job → throw Error，訊息含 'unknown'
//   - needs 互相繞成圈（A 等 B、B 等 A）→ throw Error，訊息含 'cycle'
// stages 是 stage 的先後順序，例：['test', 'build', 'deploy']

export interface Job {
  name: string
  stage: string
  seconds: number
  needs?: string[]
}

export interface Timing {
  finish: Record<string, number>
  total: number
}

export function estimate(stages: string[], jobs: Job[]): Timing {
  void stages
  void jobs
  throw new Error('TODO')
}

// ================================================================
// Q4（實作）log 裡的機密要遮掉
// ================================================================
// GitLab 的 Masked variable 會把 job log 裡出現的機密值換成 [MASKED]。
// 請實作 maskSecrets(text, secrets)：回傳把所有機密都遮掉的文字。
//   - text 裡「每一處」出現的機密都要換成 [MASKED]，不是只換第一個
//   - secrets 裡可能有空字串 → 要忽略（不能因此把文字弄壞）
//   - 機密可能含特殊字元（例如 a.b*c+），要當成「純文字」比對，不是 regex
//   - 一個機密可能是另一個的子字串（abc123 和 abc123xyz）→ 較長的要整個遮掉，不能殘留 xyz
//   - 遮完的 [MASKED] 不能再被別的機密誤傷（機密 'MASK' 不該把 [MASKED] 弄壞）

export function maskSecrets(text: string, secrets: string[]): string {
  void secrets
  return text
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

// ---------- Q1 ----------
await check('Q1 合法的 tag 要認得出是 pc / mobile', () => {
  const valid: [string, ReleaseTarget][] = [
    ['v3-0.0.1', 'pc'],
    ['v3-12.34.56', 'pc'],
    ['v3-m-0.0.1', 'mobile'],
    ['v3-m-1.20.3', 'mobile'],
  ]
  for (const [tag, want] of valid) {
    assert.equal(releaseTarget(tag), want, `「${tag}」應該是 ${want}`)
  }
})
await check('Q1 不合法的 tag 一律 null（不能被放行）', () => {
  const bad = [
    'v3-0.0.1-rc1',
    'release-v3-0.0.1',
    'xv3-m-0.0.1',
    'v3-1x2x3',
    'v3-m-1.2',
    'v3-0.0.1.9',
    'v4-0.0.1',
    'v3-m-0.0.1 ',
    '',
  ]
  for (const tag of bad) {
    assert.equal(releaseTarget(tag), null, `「${tag}」不該被放行`)
  }
})

// ---------- Q2 ----------
function runSh(script: string): string[] {
  const r = spawnSync('sh', ['-c', script], { encoding: 'utf8', env: { PATH: process.env.PATH } })
  return r.stdout.split('\n').filter((line) => line !== '')
}
await check('Q2 六段腳本的輸出', () => {
  assert.ok(q2Answer.length > 0, '還沒作答')
  assert.ok(q2Answer.length === q2Scripts.length, `要填 ${q2Scripts.length} 個答案`)
  q2Scripts.forEach((script, i) => {
    const same = JSON.stringify(q2Answer[i]) === JSON.stringify(runSh(script))
    assert.ok(same, `第 ${i + 1} 段不對：${script}`)
  })
})

// ---------- Q3 ----------
await check('Q3 estimate：needs 讓 job 不必等整個 stage', () => {
  const jobs: Job[] = [
    { name: 'A', stage: 'test', seconds: 10 },
    { name: 'B', stage: 'test', seconds: 60 },
    { name: 'C', stage: 'build', seconds: 20, needs: ['A'] },
    { name: 'D', stage: 'build', seconds: 5 },
    { name: 'E', stage: 'deploy', seconds: 10, needs: ['C'] },
  ]
  const t = estimate(['test', 'build', 'deploy'], jobs)
  assert.deepEqual(t.finish, { A: 10, B: 60, C: 30, D: 65, E: 40 })
  assert.equal(t.total, 65)
})
await check('Q3 estimate：needs: [] 立刻開始', () => {
  const t = estimate(
    ['test', 'deploy'],
    [
      { name: 'X', stage: 'test', seconds: 30 },
      { name: 'Y', stage: 'deploy', seconds: 5, needs: [] },
    ],
  )
  assert.deepEqual(t.finish, { X: 30, Y: 5 })
  assert.equal(t.total, 30)
})
await check('Q3 estimate：範例 pipeline —— dev 的 deploy 不用等 uat 的 build', () => {
  const t = estimate(
    ['build', 'deploy'],
    [
      { name: 'build:dev:v3', stage: 'build', seconds: 60 },
      { name: 'build:dev:v3-mobile', stage: 'build', seconds: 60 },
      { name: 'build:uat:v3', stage: 'build', seconds: 90 },
      { name: 'build:uat:v3-mobile', stage: 'build', seconds: 90 },
      { name: 'deploy:dev:v3', stage: 'deploy', seconds: 5, needs: ['build:dev:v3'] },
      { name: 'deploy:dev:v3-mobile', stage: 'deploy', seconds: 5, needs: ['build:dev:v3-mobile'] },
    ],
  )
  assert.equal(t.finish['deploy:dev:v3'], 65)
  assert.equal(t.finish['deploy:dev:v3-mobile'], 65)
  assert.equal(t.total, 90)
})
await check('Q3 estimate：needs 指到不存在的 job → throw unknown', () => {
  assert.throws(
    () => estimate(['build'], [{ name: 'a', stage: 'build', seconds: 1, needs: ['nope'] }]),
    /unknown/,
  )
})
await check('Q3 estimate：needs 繞成圈 → throw cycle', () => {
  assert.throws(
    () =>
      estimate(
        ['build'],
        [
          { name: 'p', stage: 'build', seconds: 1, needs: ['q'] },
          { name: 'q', stage: 'build', seconds: 1, needs: ['p'] },
        ],
      ),
    /cycle/,
  )
})

// ---------- Q4 ----------
await check('Q4 maskSecrets：每一處都遮', () => {
  assert.equal(
    maskSecrets('token=abc123 and abc123', ['abc123']),
    'token=[MASKED] and [MASKED]',
  )
})
await check('Q4 maskSecrets：空字串機密要忽略', () => {
  assert.equal(maskSecrets('hello', ['', 'zzz']), 'hello')
})
await check('Q4 maskSecrets：機密含特殊字元，當純文字比對', () => {
  assert.equal(maskSecrets('pw=a.b*c+ axbbc', ['a.b*c+']), 'pw=[MASKED] axbbc')
})
await check('Q4 maskSecrets：子字串機密，較長的整個遮', () => {
  assert.equal(maskSecrets('k=abc123xyz', ['abc123', 'abc123xyz']), 'k=[MASKED]')
  assert.equal(maskSecrets('k=abc123xyz', ['abc123xyz', 'abc123']), 'k=[MASKED]')
})
await check('Q4 maskSecrets：[MASKED] 不能被別的機密誤傷', () => {
  assert.equal(maskSecrets('a tok MASK b', ['tok', 'MASK']), 'a [MASKED] [MASKED] b')
})

console.log(`\n${passed}/${total} 通過`)
