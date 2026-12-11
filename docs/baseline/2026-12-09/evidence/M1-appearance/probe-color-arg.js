/**
 * 探针：Playground 的 `appearanceColor` 经 URL args 到底能不能带上「#」色值。
 * 只读 HUD 的「外观」行（= `pickAppearance(args)` 原文）+ 控件 DOM 值，不看像素。
 *
 * 为什么要留这个探针：`&args=appearanceColor:!23ff6b35`（Storybook 文档里的转义写法）会让
 * 这个 arg **静默丢失**，画面表现为「颜色控件根本没接线」——一个假缺陷。没有这份对照，
 * 后续取证的人很可能花半天去查引擎的颜色链路。
 *
 * 由 `playwright-cli run-code --filename=<本文件>` 执行，**必须**经同目录的
 * `probe-color-arg.py` 驱动（run-code 的 VM 里没有 `require` / `process`，脚本自己不能落盘）。
 * 前提：storybook dev server 在 6006（`npm run storybook`）且已 `playwright-cli open http://localhost:6006/`。
 *
 * ⚠ `control` 那一半**没拿到数据**：五个变体全部回 `{kind:'none',value:null}`，
 * 说明这个选择器在 Storybook 11 的 color 控件上匹配不到（它不是 `input#control-<name>`）。
 * 结论只由 HUD 行支撑 —— 好在 HUD 已经够判：`!23` 那格回显 `（跟随 preset）` = args 根本没进来。
 * 保留 `control` 字段与选择器，是为了让下一个人在修好它之后能分出「URL 没解析」与
 * 「解析了但被 `pickAppearance` 丢掉」这两种失效；在它修好之前**别引用**这一列。
 */
async (page) => {
  const BASE =
    'http://localhost:6006/iframe.html?view=story&id=%E5%85%A5%E9%97%A8-%E4%BA%A4%E4%BA%92%E6%B2%99%E7%9B%98--playground'
  const variants = [
    ['裸色值无 #（命名色）', '&args=appearanceColor:red'],
    ['!23 转义（storybook 文档写法）', '&args=appearanceColor:!23ff6b35'],
    ['%23 百分号编码', '&args=appearanceColor:%23ff6b35'],
    ['rgb() 函数值', '&args=appearanceColor:rgb(255,0,0)'],
    ['hsl() 带百分号', '&args=appearanceColor:hsl(20,100%25,50%25)'],
  ]
  const out = []
  for (const [label, query] of variants) {
    await page.goto(BASE + query)
    await page.waitForSelector('.ga-hud dt', { timeout: 20000 })
    await page.waitForTimeout(700)
    const hud = await page.evaluate(() => ({
      appearance:
        [...document.querySelectorAll('.ga-hud dt')]
          .find((dt) => dt.textContent === '外观')
          ?.nextElementSibling?.textContent ?? null,
    }))
    const raw = await page.evaluate(() => {
      // 直接读控件 DOM 值，判断「URL 没解析」还是「解析了但被 pickAppearance 丢掉」
      const input = document.querySelector('input#control-appearanceColor, input[name="appearanceColor"]')
      return input ? { kind: 'input', value: input.value } : { kind: 'none', value: null }
    })
    out.push({ label, query, hud: hud.appearance, control: raw })
  }
  return JSON.stringify(out, null, 1)
}
