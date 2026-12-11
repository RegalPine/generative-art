/**
 * 热更新按钮路径的浏览器侧取证（ADR-IMP-025 §12 V6 / §10 MR4）。
 *
 * 由 `playwright-cli run-code --filename=<本文件>` 执行，**必须**经同目录的
 * `collect-runtime.py` 驱动 —— run-code 的 VM 上下文里既没有 `require` 也没有 `process`
 * （实测 `ERR_VM_DYNAMIC_IMPORT_CALLBACK_MISSING`），所以本模块不能自己落盘：
 * 证据 JSON 由 `return` 交给驱动写文件，截图则走 Playwright 自己的文件写入（不受该限制）。
 *
 * 前提：storybook dev server 在 6006 端口起着（`npm run storybook`）。
 * 页面必须保持 RUNNING：绘制只发生在 `frame()`（src/core/runtime.ts:219），
 * `update()` 在 PAUSED 下虽然也 rebuild（:300）但不重绘，冻结画面取证会得到假阴性。
 */
async (page) => {
  /**
   * 截图落盘的**绝对**路径。不能写相对路径：`page.screenshot()` 的 cwd 是
   * playwright-cli daemon 的启动目录（可能就是别的工作区），相对路径会把图扔到仓库外，
   * 而 run-code 的 VM 里没有 `process.cwd()` 可用来推导（见文件头）。换机器复跑要改这一行。
   */
  const EVID = 'F:/GitHub/generative-art/docs/baseline/2026-12-09/evidence/M1-appearance'

  /**
   * 与 storybook/stories/0-start/2-playground.stories.ts 的 APPEARANCE_STEPS 对齐的目标色。
   * 阈值 45 而非 60：`#ff6b35` 与 `hsl(20,100%,50%)` 的曼哈顿距离实测 58，
   * 60 会让两种色写法互相串色（与 scripts/verify-render.mjs 的 COLOR_TOL 同口径）。
   */
  const TARGETS = [
    [255, 107, 53], // #ff6b35  step1/2 主色
    [18, 184, 134], // #12b886  step1/2 第二色
    [232, 234, 237], // #e8eaed step3 主色
    [240, 62, 62], // #f03e3e  step3 第二色
    [132, 94, 247], // #845ef7 step4 主色
    [92, 200, 255], // #5cc8ff  step4 第二色
  ]
  const TOL = 45

  /** 画布像素指纹：墨迹像素数 + 平均色 + 目标色命中数 + 量化直方图前 6 */
  const fingerprint = () =>
    page.evaluate(
      ({ targets, tol }) => {
        const c = document.querySelector('canvas')
        const ctx = c.getContext('2d')
        const { data } = ctx.getImageData(0, 0, c.width, c.height)
        let ink = 0
        let sr = 0
        let sg = 0
        let sb = 0
        const hit = targets.map(() => 0)
        const hist = new Map()
        for (let i = 0; i < data.length; i += 4) {
          if (data[i + 3] < 8) continue
          const r = data[i]
          const g = data[i + 1]
          const b = data[i + 2]
          if (r + g + b < 24) continue
          ink += 1
          sr += r
          sg += g
          sb += b
          const q = (r >> 4) + ',' + (g >> 4) + ',' + (b >> 4)
          hist.set(q, (hist.get(q) || 0) + 1)
          for (let t = 0; t < targets.length; t += 1) {
            const d =
              Math.abs(r - targets[t][0]) + Math.abs(g - targets[t][1]) + Math.abs(b - targets[t][2])
            if (d < tol) hit[t] += 1
          }
        }
        const top = [...hist.entries()].sort((a, b) => b[1] - a[1]).slice(0, 6)
        return {
          canvas: c.width + 'x' + c.height,
          state: c.dataset.gaState,
          ink,
          mean: ink ? [Math.round(sr / ink), Math.round(sg / ink), Math.round(sb / ink)] : null,
          hit,
          top,
        }
      },
      { targets: TARGETS, tol: TOL },
    )

  /** 控制条日志 —— 区分「按钮没生效」与「生效但画面没变」，并把实际提交的 appearance 记进证据 */
  const logText = () =>
    page.evaluate(() =>
      [...document.querySelectorAll('p')]
        .map((x) => x.textContent)
        .find((t) => t.includes('→') || t.includes('等待')) ?? null,
    )

  const waitFrames = (ms) => page.waitForTimeout(ms)

  const shot = (name) => page.locator('canvas').screenshot({ path: EVID + '/' + name + '.png' })

  const click = async (label) => {
    await page.getByRole('button', { name: label, exact: true }).click()
    await waitFrames(450)
  }

  const result = { story: '入门/交互沙盘--runtime-update', tol: TOL, samples: [] }

  // 自己导航：本脚本可能被复用在同一次浏览器会话里，页面此刻未必停在目标 story
  await page.goto(
    'http://localhost:6006/iframe.html?view=story&id=%E5%85%A5%E9%97%A8-%E4%BA%A4%E4%BA%92%E6%B2%99%E7%9B%98--runtime-update',
  )
  await page.waitForSelector('canvas[data-ga-state]', { timeout: 20000 })
  await waitFrames(900)

  // 噪声地板：不做任何操作连取两帧。后续差值只有显著超过它才可归因于外观改动（画面本身在动）
  result.noiseFloor = []
  for (let i = 0; i < 2; i += 1) {
    result.noiseFloor.push(await fingerprint())
    await waitFrames(450)
  }

  await shot('01-default')
  result.samples.push({
    label: 'default (preset appearance)',
    log: await logText(),
    fp: await fingerprint(),
  })

  for (let i = 1; i <= 4; i += 1) {
    await click('update(appearance)')
    result.samples.push({
      label: 'update(appearance) step ' + String(i),
      log: await logText(),
      fp: await fingerprint(),
    })
    if (i === 1) await shot('02-appearance-step-1')
    if (i === 4) await shot('03-appearance-step-4')
  }

  await click('resetAppearance()')
  result.samples.push({ label: 'resetAppearance()', log: await logText(), fp: await fingerprint() })
  await shot('04-after-reset')

  // reset 之后重新压一次覆盖，好让下面的 preset 切换带着外观覆盖跑（回到 step1 配色）
  await click('update(appearance)')
  result.samples.push({ label: 're-apply override', log: await logText(), fp: await fingerprint() })

  // 语义旋钮对照：外观通道不应挤坏 update(density) 这条既有路径
  await click('update(density)')
  result.samples.push({ label: 'update(density)', log: await logText(), fp: await fingerprint() })

  // aurora 不在 pipeline 白名单里 → 走 legacy builders + applyAppearanceToScene shim，
  // 用来验证「带覆盖切 preset」时覆盖仍然生效（且外观没把语义路径挤坏）
  await click("setPreset('aurora')")
  result.samples.push({ label: "setPreset('aurora')", log: await logText(), fp: await fingerprint() })
  await shot('05-aurora-with-override')

  // 错误路径：不存在的 preset 必须抛错并在日志可见，而不是静默
  await click("setPreset('不存在')")
  result.samples.push({
    label: "setPreset('no-such-preset')",
    log: await logText(),
    fp: await fingerprint(),
  })

  return JSON.stringify(result)
}
