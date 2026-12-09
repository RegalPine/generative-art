import json, collections, re

d = json.load(open('docs/baseline/2026-12-09/evidence/F-2/derived/spec-index.json'))
rows = d['rows']

FIRST = set()
FIRST.add('GAQ-00-01')
for i in range(1, 8):
    FIRST.add(f'GAQ-01-0{i}')
for i in range(1, 7):
    FIRST.add(f'GAQ-02-0{i}')
FIRST.add('GAQ-03-01')
for i in (3, 4, 5):
    FIRST.add(f'GAQ-10-0{i}')
for i in (1, 2, 3):
    FIRST.add(f'GAQ-12-0{i}')
FIRST.add('GAQ-13-01')
FIRST.add('GAQ-13-02')

# 阶段名权威源：docs/writing-block (95).md:591-599（GAQ-12-03 §8 矩阵）
STAGE = {
    '03': 'M2（Scene Model 与 Render Graph）',
    '04': 'M3（Renderer 与输出一致性）',
    '05': 'M4（Worker 与资源管理）',
    '06': 'M5（性能与视觉质量）',
    '07': 'M6（Extension 与 Framework Adapter）',
    '08': 'M6（Extension 与 Framework Adapter）',
    '09': 'M7（完整质量验证体系）',
    '11': 'M5 判据 / M7 评审体系',
}

def batch(rid):
    if rid is None:
        return '不适用（非规范，M0 计划本体）'
    if rid in FIRST:
        return '**第一批（M1 开工前）**'
    p = rid[4:6]
    if p == '10':
        return 'M8（第二批）'
    if p == '12':
        return 'M8（第二批，超出 ADR-IMP-019 枚举，见 §5 注 c）'
    if p == '13':
        return 'M8（第二批）'
    return STAGE.get(p, '未归属')

def esc(s):
    return (s or '').replace('|', '\\|')

dup_files = {f for _, fs in d['duplicateIds'] for f in fs}
byte = {f: h for h, fs in d['byteIdentical'] for f in fs}
tm = set(d['titleMismatch'])

out = []
w = out.append
w('# 规范索引（M0 / F-2 / M0-09 / T0-13）')
w('')
w('> **本索引是 M0 唯一的规范命名治理产物**：只建映射，**不重命名、不移动、不删除任何** '
  '`docs/writing-block*.md`（计划 F-2 `:363`；ADR-IMP-018 §6 第 2 条）。重命名统一推迟到 **M8-06**。')
w('>')
w('> 数据源（唯一）：`docs/baseline/2026-12-09/evidence/F-2/derived/spec-index.json` —— 由脚本解析生成，'
  '请勿手工增删下表行。')
w('')
w('## 1. 实测总览')
w('')
cnt = collections.Counter(r['status'] for r in rows)
w('| 项 | 实测值 | 说明 |')
w('| --- | --- | --- |')
w(f'| Markdown 文件总数 | **{d["total"]}** | 含 1 份非规范（`IMPLEMENTATION_PLAN.md`，`id: null`） |')
w(f'| 带 GAQ 编号的行数 | **{sum(1 for r in rows if r["id"])}** | 即计划所称「109 条映射」 |')
w(f'| 唯一编号数 | **{len(set(r["id"] for r in rows if r["id"]))}** | 109 − 1 = 108，差值来自 `GAQ-10-05` 重复 |')
w(f'| `status = Proposed` | **{cnt.get("Proposed", 0)}** | 全部规范均未批准 → 见 ADR-IMP-019 §2（以未批准规范作依据的结构性矛盾） |')
w(f'| `status` 未标注 | **{cnt.get(None, 0)}** | 无状态字段，无法参与生命周期判定 |')
w(f'| 编号重复 | **{len(d["duplicateIds"])}** 组 | `GAQ-10-05` = `writing-block (76).md` + `(77).md` |')
w(f'| 字节级相同 | **{len(d["byteIdentical"])}** 组 | 同上，sha256 前缀 `{list(byte.values())[0] if byte else "-"}` |')
w(f'| 编号/标题不一致 | **{len(d["titleMismatch"])}** 处 | 见 §4 |')
w('')
w('**编号系列分布**（110 行按 GAQ-XX 分组）：')
w('')
pre = collections.Counter((r['id'] or '（无编号）')[4:6] or '（无编号）' for r in rows)
w('| 系列 | 份数 | 第一批 | 阶段绑定 |')
w('| --- | --- | --- | --- |')
LABEL = {'00': 'GAQ-00 总体架构', '01': 'GAQ-01 运行时', '02': 'GAQ-02 领域语义层', '03': 'GAQ-03 Scene/Render Graph',
         '04': 'GAQ-04 Renderer', '05': 'GAQ-05 状态与配置', '06': 'GAQ-06 性能', '07': 'GAQ-07 Preset/Plugin/Extension',
         '08': 'GAQ-08 平台与生态', '09': 'GAQ-09 测试', '10': 'GAQ-10 工程治理', '11': 'GAQ-11 Worker',
         '12': 'GAQ-12 实施与门禁', '13': 'GAQ-13 治理与迁移', '（无编号）': '非规范'}
for p in sorted(pre, key=lambda x: (x == '（无编号）', x)):
    n = pre[p]
    fb = sum(1 for r in rows if r['id'] in FIRST and (r['id'] or '')[4:6] == p)
    st = '—' if p == '（无编号）' else (
        'M1 前 / M8' if p in ('10', '13') else
        ('M1 前 / M8（第二批）' if p == '12' else STAGE.get(p, 'M8')))
    w(f'| {LABEL.get(p, p)} | {n} | {fb if fb else "0"} | {st} |')
w('')
w('## 2. 主索引表（110 行）')
w('')
w('| GAQ 编号 | 当前文件路径 | 标题（H1 / 属性） | 状态 | 版本 | 行数 | 冻结批次 | 标记 |')
w('| --- | --- | --- | --- | --- | --- | --- | --- |')
def sortkey(r):
    i = r['id']
    return (0, i) if i else (1, r['file'])
for r in sorted(rows, key=sortkey):
    flags = []
    if r['file'] in dup_files:
        flags.append('⚠ 重复编号')
    if r['file'] in byte:
        flags.append('字节相同')
    if r['file'] in tm:
        flags.append('标题不一致')
    if r['id'] is None:
        flags.append('非规范')
    if r['status'] is None:
        flags.append('无状态')
    src = r['title'] if r['titleFromAttr'] is None else (
        r['titleFromH1'] if r['titleFromH1'] == r['titleFromAttr'] else f'{r["title"]}（H1≠属性）')
    w('| {} | `docs/{}` | {} | {} | {} | {} | {} | {} |'.format(
        r['id'] or '—', esc(r['file']), esc(src), r['status'] or '**未标注**',
        r['version'] or '—', r['lines'], batch(r['id']), '；'.join(flags) or '—'))
w('')
w('## 3. 重复与字节级相同：`GAQ-10-05`')
w('')
w('| 文件 | sha256（前 16） | 处置 |')
w('| --- | --- | --- |')
h = list(byte.values())[0] if byte else '—'
w(f"| `docs/writing-block (76).md` | `{h}` | **权威副本**（编号序列在前） |")
w(f"| `docs/writing-block (77).md` | `{h}` | 标记为 `(76)` 的**重复副本**；"
  f"**只标记不删除**（计划 `:364`；GAQ-13-02 §10.3 历史基线不可覆盖），删除留 M8 |")
w('')
w('两者 `bytes` / `lines` / `title` / `version` / `status` **完全一致**（32,709 B / 1,380 行），'
  '故判定为复制事故而非版本演进 —— 这是 ADR-IMP-019 §3 C3「未去重不得冻结」的直接依据。')
w('')
w('## 4. 编号/标题不一致清单（12 处）')
w('')
w('`titleMismatch = true` 表示文件内 H1 与「文档标题」属性字段不相等。逐条（GAQ-10-10 §文档要求）：')
w('')
w('| 文件 | GAQ 编号 | H1 | 属性标题 |')
w('| --- | --- | --- | --- |')
for r in rows:
    if r['file'] in tm:
        w(f"| `docs/{esc(r['file'])}` | {r['id'] or '—'} | {esc(r['titleFromH1']) or '—'} | {esc(r['titleFromAttr']) or '—'} |")
w('')
w('此清单即 **PLAN 附录 A 待处理事项 2**（GAQ-13-02 §19「规范名称与实际文件标题不一致」）的实测展开，'
  '修正动作归 M8 第二批（与 ADR-IMP-018 重命名同批）。')
w('')
w('## 5. 冻结批次判定规则')
w('')
w('第一批成员逐条来自 **ADR-IMP-019 §6 第 1 条**表格（合计 **23** 份；计划原文称「共 22 份」，'
  '差额已由该 ADR §6 第 2 条并列展示并交 **G-2** 裁定，本索引不自行取一）。')
w('')
w('- **注 a**：`GAQ-10-05` 虽在第一批内，但受 ADR-IMP-019 §3 C3 阻塞（须先去重）。')
w('- **注 b**：`GAQ-00-01` 与 `GAQ-12-01` 受 §3 C4 / ADR-IMP-009、013、020 的「待修订」阻塞。')
w('- **注 c**：`GAQ-12-04`～`12-06`、`GAQ-03-02`～`03-06` 未出现在 ADR-IMP-019 §6 第 5 条的阶段枚举中，'
  '本表按主题就近推导（GAQ-03 → M2、GAQ-12 余下 → M8），**标注为推导值**，须由 G-2 确认。')
w('')
w('## 6. 与 ADR 的关系')
w('')
w('- **ADR-IMP-018**：本索引是其 §6 第 1 条的实施产物；重命名与去重归 M8。')
w('- **ADR-IMP-019**：§2 的 `Proposed 90 / 未标注 20` 是其「以未批准规范作依据」的问题陈述量化来源。')
w('- **ADR-IMP-013**：Gate 词表以 `GAQ-12-03`（`docs/writing-block (95).md`）为权威源。')
w('- **ADR-IMP-009/010/011/012**：分别在 `GAQ-00-01`、`GAQ-02-02`、`GAQ-02-03`、`GAQ-02-05` 行'
  '需要「现有实现」标注 —— 见下表。')
w('')
w('| 规范 | 现有实现（M0 实测） | 依据 |')
w('| --- | --- | --- |')
w('| GAQ-02-02 Pattern | `src/field/`（7 文件 / 1,465 行，运行时调用点 ❌） | ADR-IMP-010 §6 / §10 MR2 |')
w('| GAQ-02-03 Layout | `src/composition/`（6 文件 / 1,185 行，❌ 纯导出） | ADR-IMP-011 §6 / §10 MR2 |')
w('| GAQ-02-05 Color | `src/material/color.ts`（8 个导出符号） | ADR-IMP-012 §6 第 1 条 / §10 MR3 |')
w('| GAQ-04-* Renderer | 仅 `src/renderer/canvas2d.ts` 接入运行时 | module-inventory `:23`、GAP-004 |')
w('')
w('> ⚠ `css/`（3 文件 / 228 行）在 **109 份规范中无对应条目**（GAP-051）：本索引无法为其建立映射行，'
  '归类随 ADR-IMP-009 在 M1 完成。')
w('')
w('## 7. GAQ-00-01 §11 断链修正记录')
w('')
w('`docs/writing-block.md:615-627`（GAQ-00-01 §11「规范关联」）以纯文本列出 **11** 份已在 `74467f5` '
  '移除的旧规范名，无任何可解析链接。F-2 已按**编号双写**方式重写该表（GAQ 编号 + 当前文件路径 + '
  '「历史继承」注记），映射关系如下：')
w('')
w('| 旧规范名（GAQ-00-01 §11 原文） | 现 GAQ 编号 | 当前文件 | 备注 |')
w('| --- | --- | --- | --- |')
MAP = [
    ('原架构设计与规范 V1.0', 'GAQ-00-01', 'writing-block.md', '本文档自身即其后继'),
    ('核心语义模型与运行时规范 V1.1', 'GAQ-01-01', 'writing-block (1).md', 'GAQ-01 系列共 7 份'),
    ('几何规范 V1.2', 'GAQ-02-01', 'writing-block (8).md', 'Geometry Layer'),
    ('Field Specification V1.3', 'GAQ-02-02', 'writing-block (9).md', '现标题为 Pattern Layer；Field 归属待 ADR-IMP-009/010'),
    ('Composition Specification V1.4', 'GAQ-02-03', 'writing-block (10).md', '现标题为 Layout Layer；ADR-IMP-011'),
    ('Motion Specification V1.5', 'GAQ-02-04', 'writing-block (11).md', ''),
    ('Material Specification V1.6', 'GAQ-02-06', 'writing-block (13).md', 'Color 独立见 GAQ-02-05 / ADR-IMP-012'),
    ('Preset Specification V1.7', 'GAQ-07-02', 'writing-block (46).md', '总纲 GAQ-07-01'),
    ('CSS Variable Specification V1.8', '（无对应条目）', '—', 'GAP-051：`src/css/` 在 109 份规范中无条目'),
    ('Renderer Contract V1.9', 'GAQ-04-01', 'writing-block (20).md', 'GAQ-04 系列共 11 份'),
    ('NPM Package Contract V2.0', 'GAQ-10-10', 'writing-block (82).md', '导出策略见 GAQ-10-05 / 去重见 §3'),
]
for a, b, c, e in MAP:
    w(f'| {a} | {b} | `{c}` | {e or "—"} |')
w('')
w('**11 行中 10 行可映射到现存规范，1 行（CSS Variable）无对应条目** —— 该缺口不掩盖，登记为 GAP-051。')
w('')

open('docs/specs/INDEX.md', 'w', encoding='utf-8').write('\n'.join(out) + '\n')
print('rows written:', len(rows), '| first batch size:', len(FIRST), '| lines:', len(out))
