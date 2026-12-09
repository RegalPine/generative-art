# 指标字典（M0 / D-3，GAQ-06-01 §4.3 `gaq.<domain>.<metric>`）

命名规范：`gaq.<domain>.<metric>`；域取 `runtime` / `scene` / `renderer`。
每个指标必须带**溯源标注**：`measured` / `estimated` / `derived` / `Unavailable`（PGOV-004）。
`Unavailable` **不等于 0**（GAQ-06-06 §5.2）。

| 指标                                        | 单位  | 定义                                                                    | 溯源            | 采集器             | 已知边界                                                         |
| ------------------------------------------- | ----- | ----------------------------------------------------------------------- | --------------- | ------------------ | ---------------------------------------------------------------- |
| `gaq.runtime.initialization.duration`       | ms    | `createGenerativeArt()` + `start()` 返回的合计墙钟耗时                  | measured        | render-path.bench  | 含 `updateViewport` / renderer `initialize`                      |
| `gaq.scene.build.duration`                  | ms    | `start()` 总耗时（作为 `buildScene()` 的上界近似）                      | **derived**     | render-path.bench  | `buildScene` 是 `runtime.ts` 私有函数，不可单独计时（GAP-047）   |
| `gaq.renderer.frame.cpu_duration`           | ms    | 单次 `Canvas2DRenderer.render()` 的墙钟耗时（mean/p50/p95/p99/min/max） | measured        | render-path.bench  | **CPU 提交时间，非 GPU 执行时间**（GAQ-06-01 §5.3）              |
| `gaq.renderer.frame.gpu_duration`           | —     | GPU 侧帧执行时间                                                        | **Unavailable** | 无                 | node 无 GPU 计时；M3 需浏览器/`EXT_disjoint_timer_query`         |
| `gaq.renderer.frame.interval`               | ms    | 相邻帧真实间隔（含节流与掉帧）                                          | **Unavailable** | 无                 | rAF 由 harness 手动驱动，无真实节流；M7 视觉回归时采集           |
| `gaq.renderer.frame.draw_call_count`        | 次/帧 | `stroke` + `fill` + `fillRect` 调用次数 / 有效帧数                      | measured        | stub ctx 计数      | 不含 `arc` 等路径构建操作                                        |
| `gaq.renderer.frame.shadow_op_count`        | 次/帧 | `ctx.shadowBlur` 赋值次数 / 有效帧数                                    | measured        | stub ctx 计数      | 与 `canvas2d.ts:197/214/239/319` 的 glow pass 一一对应           |
| `gaq.renderer.frame.point_allocation_count` | 个/帧 | `sample()` 返回的点总数 × 2（原数组 + 一次 `.map()` 副本）              | **estimated**   | 曲线 `sample` 包装 | 场景无曲线命令（如 `points` 类命令）时记 **Unavailable**，不记 0 |
| `gaq.scene.layer_count`                     | 个    | `RenderScene.layers.length`                                             | measured        | 捕获的场景对象     | 合成场景的 layer 由复制产生，非生产构建结果                      |

## 未纳入 M0 基线、但字典需预留的指标

| 指标                                | 状态                                        | 交付阶段 |
| ----------------------------------- | ------------------------------------------- | -------- |
| `gaq.renderer.frame.dropped_ratio`  | Unavailable（无真实 rAF）                   | M5       |
| `gaq.renderer.frame.p95_interval`   | Unavailable                                 | M5       |
| `gaq.worker.field_compute.duration` | Unavailable（`worker/` 未接入执行链）       | M4       |
| `gaq.performance.tier.applied`      | Unavailable（`runtime.ts:140` 固定 tier 0） | M5       |

## 消费规则

1. 读取 `perf-baseline.json` 时必须同时读同场景的 `provenance` 对象；
   凡值为 `Unavailable` 的字段，其 `metrics` 数值**不得参与任何统计或趋势图**。
2. 任何把本字典指标用于「优化有效性证明」的场合，必须先确认
   采集机器 / Node 版本 / 系统负载三项与 `perf-environment.md` 一致。
