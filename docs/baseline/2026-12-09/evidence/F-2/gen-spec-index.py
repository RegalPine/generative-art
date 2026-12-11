import json, collections, re

# 所有 open 必须显式 encoding='utf-8'：省略时 Python 按 locale 取编码，
# Windows 中文环境是 cp936，读到 JSON 里的 UTF-8 字符直接 UnicodeDecodeError，
# 本生成器因此在 Windows 上完全跑不动（Linux CI 恒为 UTF-8，故一直没暴露）。
d = json.load(open('docs/baseline/2026-12-09/evidence/F-2/derived/spec-index.json', encoding='utf-8'))
rows = d['rows']

# §6 的「现有实现」列同样是派生值：来源为 E-1 module-inventory.json 与 E-3 public-api.json
# （两者均在 CI 的 `derived evidence must be up to date` 步骤中重跑）。
# 此前这些数字被写死为 228 / 1,465 / 1,185 行 —— B-6 格式化后已漂移为 230 / 1,510 / 1,168，
# 属 GAP-056 登记的同一类缺陷，本批一并消除。
inv = {m['dir']: m for m in json.load(
    open('docs/baseline/2026-12-09/evidence/E-1/derived/module-inventory.json', encoding='utf-8'))}
api = json.load(open('docs/baseline/2026-12-09/evidence/E-3/derived/public-api.json', encoding='utf-8'))


def dir_stat(name):
    m = inv[name]
    return f'{m["files"]} 文件 / {m["lines"]:,} 行'


def symbols_declared_in(rel):
    return sum(1 for x in api['entries']['.']['names'] if x.get('declaredIn') == rel)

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
# F-5（commit 76171e4）曾在正文手工补 2 行「WP 编号权威源」。G-1 把 INDEX.md 纳入 CI 新鲜度
# 断言后，任何未回写本生成器的手工编辑都会在下次重跑时被静默删除，故将该补注收编为生成内容。
w('>')
w('> **WP 编号权威源**（GAP-037 / ADR-IMP-020）：执行 ID 取 `docs/IMPLEMENTATION_PLAN.md` §6.3 的 '
  '**`M0-01`～`M0-14`（14 个）**；GAQ-12-01 §5.2 的 8 个 WP 编号**保留不改**，其映射列属 ADR §11 '
  '步骤 6、排在 **M8**，故本文件**不**增删该映射。两套编号的冲突登记见 `KNOWN-ISSUES.md` §KI-06；'
  '对照表见 `docs/governance/wp-tracker.md` §1。本段由 M0 / F-5 补写、G-1 起由本生成器维护。')
w('')
w('## 1. 实测总览')
w('')
cnt = collections.Counter(r['status'] for r in rows)
cnt_id = collections.Counter(r['status'] for r in rows if r['id'])
# G-1 修正（GAP-056 同源问题）：本文件此前把 109 / 110 / 108 / 「1 份非规范」/ §11 行号锚点
# 写成字面量。CI 新鲜度断言首跑即抓到后果 —— F-4 恢复 `docs/API_REFERENCE.md` 后
# `total` 已变为 111，而索引正文仍写 110。凡本脚本单一数据源（spec-index.json）能推导的
# 数字，一律改为推导；跨文档常量（E-1 行数、ADR 条款号）保留但显式标注来源。
with_id = sum(1 for r in rows if r['id'])
unique_id = len(set(r['id'] for r in rows if r['id']))
non_spec = [r['file'] for r in rows if not r['id']]
dup_desc = '；'.join(f'`{i}` = {len(fs)} 个文件' for i, fs in d['duplicateIds']) or '无'
w('| 项 | 实测值 | 说明 |')
w('| --- | --- | --- |')
w(f'| Markdown 文件总数 | **{d["total"]}** | 含 **{len(non_spec)}** 份非规范（{", ".join("`" + f + "`" for f in non_spec)}，`id: null`） |')
w(f'| 带 GAQ 编号的行数 | **{with_id}** | 计划 F-2 原文称「109 条映射」，差额见本行实测值 |')
w(f'| 唯一编号数 | **{unique_id}** | {with_id} − {len(d["duplicateIds"])} = {unique_id}，差值来自重复编号（{dup_desc}） |')
w(f'| `status = Proposed` | **{cnt.get("Proposed", 0)}** | 全部规范均未批准 → 见 ADR-IMP-019 §2（以未批准规范作依据的结构性矛盾） |')
w(f'| `status` 未标注 | **{cnt.get(None, 0)}** | 无状态字段，无法参与生命周期判定 |')
w(f'| 编号重复 | **{len(d["duplicateIds"])}** 组 | {"；".join("`%s` = %s" % (i, " + ".join("`%s`" % f for f in fs)) for i, fs in d["duplicateIds"]) or "无"} |')
w(f'| 字节级相同 | **{len(d["byteIdentical"])}** 组 | 同上，sha256 前缀 `{list(byte.values())[0] if byte else "-"}` |')
w(f'| 编号/标题不一致 | **{len(d["titleMismatch"])}** 处 | 见 §4 |')
w('')
w(f'**编号系列分布**（{d["total"]} 行按 GAQ-XX 分组）：')
w('')
# 修正原缺陷：`(r['id'] or '（无编号）')[4:6]` 会把非规范行的键切成切片 `'）'`，
# 使 LABEL 查不到「非规范」而输出裸括号，且阶段列误显示为 M8。
pre = collections.Counter((r['id'][4:6] if r['id'] else '（无编号）') for r in rows)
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
w(f'## 2. 主索引表（{len(rows)} 行）')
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
byfile = {r['file']: r for r in rows}
grp = d['byteIdentical'][0][1] if d['byteIdentical'] else []
dup_id = d['duplicateIds'][0][0] if d['duplicateIds'] else '—'
w(f'## 3. 重复与字节级相同：`{dup_id}`')
w('')
w('| 文件 | sha256（前 16） | 处置 |')
w('| --- | --- | --- |')
h = list(byte.values())[0] if byte else '—'
for idx, f in enumerate(grp):
    if idx == 0:
        w(f'| `docs/{f}` | `{h}` | **权威副本**（编号序列在前） |')
    else:
        # `writing-block (76).md` → 引用式简称 `(76)`
        ref = re.search(r'\((\d+)\)\.md$', grp[0])
        tag = f'`({ref.group(1)})`' if ref else f'`{grp[0]}`'
        w(f'| `docs/{f}` | `{h}` | 标记为 {tag} 的**重复副本**；'
          f'**只标记不删除**（计划 `:364`；GAQ-13-02 §10.3 历史基线不可覆盖），删除留 M8 |')
w('')
g0 = byfile.get(grp[0]) if grp else None
w(f'两者 `bytes` / `lines` / `title` / `version` / `status` **完全一致**'
  f'（{g0["bytes"]:,} B / {g0["lines"]:,} 行，逐字段取自 spec-index.json），'
  '故判定为复制事故而非版本演进 —— 这是 ADR-IMP-019 §3 C3「未去重不得冻结」的直接依据。')
w('')
w(f'## 4. 编号/标题不一致清单（{len(tm)} 处）')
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
w(f'第一批成员逐条来自 **ADR-IMP-019 §6 第 1 条**表格（本脚本 `FIRST` 集合实测 **{len(FIRST)}** 份；'
  '计划原文称「共 22 份」，差额已由该 ADR §6 第 2 条并列展示并交 **G-2** 裁定，本索引不自行取一）。')
w('')
w('- **注 a**：`GAQ-10-05` 虽在第一批内，但受 ADR-IMP-019 §3 C3 阻塞（须先去重）。')
w('- **注 b**：`GAQ-00-01` 与 `GAQ-12-01` 受 §3 C4 / ADR-IMP-009、013、020 的「待修订」阻塞。')
w('- **注 c**：`GAQ-12-04`～`12-06`、`GAQ-03-02`～`03-06` 未出现在 ADR-IMP-019 §6 第 5 条的阶段枚举中，'
  '本表按主题就近推导（GAQ-03 → M2、GAQ-12 余下 → M8），**标注为推导值**，须由 G-2 确认。')
w('')
w('## 6. 与 ADR 的关系')
w('')
w('- **ADR-IMP-018**：本索引是其 §6 第 1 条的实施产物；重命名与去重归 M8。')
w(f'- **ADR-IMP-019**：其 §2 引用的量化口径来自本索引 §2 表 —— 带编号行实测 '
  f'`Proposed {cnt_id.get("Proposed", 0)} / 未标注 {cnt_id.get(None, 0)}`；'
  f'全部 {d["total"]} 行（含 {len(non_spec)} 份非规范）时为 '
  f'`Proposed {cnt.get("Proposed", 0)} / 未标注 {cnt.get(None, 0)}`。'
  f'ADR 正文写的是「90 / 20」，未标注侧的差额 = 新增的 `id: null` 非规范文件 '
  f'（`{", ".join(non_spec)}`），已列入 **G-2 待复核清单**，本索引不擅自回写 ADR。'
  '该来源是其「以未批准规范作依据」的问题陈述量化基础。')
w('- **ADR-IMP-013**：Gate 词表以 `GAQ-12-03`（`docs/writing-block (95).md`）为权威源。')
w('- **ADR-IMP-009/010/011/012**：分别在 `GAQ-00-01`、`GAQ-02-02`、`GAQ-02-03`、`GAQ-02-05` 行'
  '需要「现有实现」标注 —— 见下表。')
w('')
w('| 规范 | 现有实现（M0 实测，数字派生自 E-1/E-3 JSON） | 依据 |')
w('| --- | --- | --- |')
w(f'| GAQ-02-02 Pattern | `src/field/`（{dir_stat("field")}，运行时调用点 ❌） | ADR-IMP-010 §6 / §10 MR2 |')
w(f'| GAQ-02-03 Layout | `src/composition/`（{dir_stat("composition")}，❌ 纯导出） | ADR-IMP-011 §6 / §10 MR2 |')
w(f'| GAQ-02-05 Color | `src/material/color.ts`（{symbols_declared_in("src/material/color.ts")} 个导出符号） | ADR-IMP-012 §6 第 1 条 / §10 MR3 |')
w('| GAQ-04-* Renderer | 仅 `src/renderer/canvas2d.ts` 接入运行时 | module-inventory 的 `renderer` 行、GAP-004 |')
w('')
w(f'> ⚠ `css/`（{dir_stat("css")}，派生自 module-inventory.json）'
  f'在 **{with_id} 份带编号规范中无对应条目**（GAP-051）：本索引无法为其建立映射行，'
  '归类随 ADR-IMP-009 在 M1 完成。')
w('')
w('## 7. GAQ-00-01 §11 断链修正记录')
w('')
# 行号锚点必须现算：文档增删会让 `:615-627` 这类静态锚点失效（GAP-056）。
wb = open('docs/writing-block.md', encoding='utf-8').read().split('\n')
ANCHOR = 'docs/writing-block.md §11'
for i, ln in enumerate(wb):
    if ln.startswith('## 11.'):
        start = next((j + 1 for j in range(i, len(wb)) if wb[j].startswith('| 关联规范')), None)
        if start:
            end = start
            while end < len(wb) and wb[end].startswith('|'):
                end += 1
            ANCHOR = f'docs/writing-block.md:{start}-{end}'
        break
series = collections.Counter((r['id'] or '')[4:6] for r in rows if r['id'])
MAP = [
    ('原架构设计与规范 V1.0', 'GAQ-00-01', 'writing-block.md', '本文档自身即其后继'),
    ('核心语义模型与运行时规范 V1.1', 'GAQ-01-01', 'writing-block (1).md',
     f'GAQ-01 系列共 {series["01"]} 份'),
    ('几何规范 V1.2', 'GAQ-02-01', 'writing-block (8).md', 'Geometry Layer'),
    ('Field Specification V1.3', 'GAQ-02-02', 'writing-block (9).md', '现标题为 Pattern Layer；Field 归属待 ADR-IMP-009/010'),
    ('Composition Specification V1.4', 'GAQ-02-03', 'writing-block (10).md', '现标题为 Layout Layer；ADR-IMP-011'),
    ('Motion Specification V1.5', 'GAQ-02-04', 'writing-block (11).md', ''),
    ('Material Specification V1.6', 'GAQ-02-06', 'writing-block (13).md', 'Color 独立见 GAQ-02-05 / ADR-IMP-012'),
    ('Preset Specification V1.7', 'GAQ-07-02', 'writing-block (46).md', '总纲 GAQ-07-01'),
    ('CSS Variable Specification V1.8', '（无对应条目）', '—',
     f'GAP-051：`src/css/` 在 {with_id} 份带编号规范中无条目'),
    ('Renderer Contract V1.9', 'GAQ-04-01', 'writing-block (20).md',
     f'GAQ-04 系列共 {series["04"]} 份'),
    ('NPM Package Contract V2.0', 'GAQ-10-10', 'writing-block (82).md', '导出策略见 GAQ-10-05 / 去重见 §3'),
]
unmapped = [a for a, b, _, _ in MAP if b == '（无对应条目）']
w(f'`{ANCHOR}`（GAQ-00-01 §11「规范关联」）以纯文本列出 **{len(MAP)}** 份已在 `74467f5` '
  '移除的旧规范名，无任何可解析链接。F-2 已按**编号双写**方式重写该表（GAQ 编号 + 当前文件路径 + '
  '「历史继承」注记），映射关系如下：')
w('')
w('| 旧规范名（GAQ-00-01 §11 原文） | 现 GAQ 编号 | 当前文件 | 备注 |')
w('| --- | --- | --- | --- |')
for a, b, c, e in MAP:
    w(f'| {a} | {b} | `{c}` | {e or "—"} |')
w('')
w(f'**{len(MAP)} 行中 {len(MAP) - len(unmapped)} 行可映射到现存规范，'
  f'{len(unmapped)} 行（{"、".join(unmapped)}）无对应条目** —— 该缺口不掩盖，登记为 GAP-051。')
w('')

# newline='\n'：Windows 上文本模式会把 '\n' 翻成 CRLF，产出一个平台相关的派生文件。
# 后续 `prettier --write` 会按 endOfLine: lf 拉回来，但不能把正确性寄托于下游那一步。
open('docs/specs/INDEX.md', 'w', encoding='utf-8', newline='\n').write('\n'.join(out) + '\n')
print('rows written:', len(rows), '| first batch size:', len(FIRST), '| lines:', len(out))
