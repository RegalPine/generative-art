# 性能基线环境记录（M0 / D-3，GAQ-06-01 PGOV-004 / PGOV-022）

原始数据采集时刻：2026-12-09 23:02（本地时区）

## 硬件与运行时

| 项                      | 值                                         |
| ----------------------- | ------------------------------------------ |
| OS                      | darwin 26.7.3 (macOS, arm64)               |
| CPU 型号                | Apple M1                                   |
| 逻辑核心数              | 8                                          |
| 物理内存                | 16 GB                                      |
| 采集时负载 (1/5/15 min) | 2.543 / 2.142 / 2.170（**注意：非空闲**）  |
| Node.js                 | v24.13.0                                   |
| V8                      | 13.6.233.17-node.37                        |
| npm                     | 11.6.2                                     |
| git commit              | `1c8d0881d58a29e354468c4e1a8c2468f8ef6a5a` |
| package version         | 0.0.0                                      |

## GC 探测

`node --expose-gc` 下 `global.gc` 为 `function`（可用）。空载分配 1,000 个小数组后
手动 `global.gc()`，`process.memoryUsage().heapUsed = 3.53 MB`。

**基线采集本身未在 `--expose-gc` 下运行**（vitest 由 `npm test` 默认 node 参数启动），
因此 `perf-baseline.json` 的数字**不包含 GC 停顿归因**。GC 次数 = `Unavailable`。
→ 记入 GAP-048：需要可控 GC 计数的采集方式属 M5 benchmark 框架职责。

## 采集命令（可复现）

```bash
npm run build           # 非必需，仅确保 dist 存在
npx vitest run src/benchmarks/render-path.baseline.test.ts \
  | sed -n '/===GAQ_PERF_BASELINE_JSON_BEGIN===/,/===GAQ_PERF_BASELINE_JSON_END===/p' \
  | sed '1d;$d' > docs/baseline/2026-12-09/perf-baseline.json
```

## 基准常量（固定，保证可复现）

| 项       | 值                                               | 依据                                                                          |
| -------- | ------------------------------------------------ | ----------------------------------------------------------------------------- |
| `seed`   | `20261209`                                       | PGOV-022；**显式传入**以规避 GAP-033（`core/config.ts:55` 默认 `Date.now()`） |
| viewport | 1280 × 720                                       | 计划 D-2                                                                      |
| dpr      | 1                                                | 计划 D-2                                                                      |
| frames   | 30（首帧仅用于捕获场景，有效样本 29）            | harness 常量 `BENCH_FRAMES`                                                   |
| renderer | Canvas2D（唯一已接入运行时的 renderer，GAP-004） | `runtime.ts:133`                                                              |

## 有效性边界（不得越界解读）

1. 数字仅代表 **CPU 侧命令提交成本**，不含光栅化（`gaq.renderer.frame.gpu_duration = Unavailable`）。
2. 采集机器为 Apple M1 / 8 核，负载 2.5 → **绝对值不可跨机器比较**，只可用于
   同机同环境的**相对回归**趋势。
3. 场景集只覆盖计划 D-1 ctx 方法清单的 10/14（见 `11-d-phase-perf-baseline-report.md`）→
   渐变/闭合路径分支的成本**未被本基线反映**（GAP-045）。
4. `gaq.scene.build.duration` 为 `derived`（含 renderer 初始化），非纯构建耗时（GAP-047）。
