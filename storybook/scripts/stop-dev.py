#!/usr/bin/env python
"""停掉占用 6006 端口的 storybook dev server（改 `.storybook/main.ts` 后必须重启才生效）。

用 python 而不是 PowerShell 的 Get-NetTCPConnection：netstat 的输出编码在中文
Windows 上是 GBK，这里显式按 GBK 解码，避免端口/ PID 解析错位。
"""

from __future__ import annotations

import re
import subprocess
import sys

PORT = 6006


def listeners() -> set[str]:
    out = subprocess.check_output(["netstat", "-ano", "-p", "TCP"], text=True, encoding="gbk", errors="ignore")
    pids: set[str] = set()
    for line in out.splitlines():
        if f":{PORT}" not in line or "LISTENING" not in line.upper():
            continue
        m = re.search(r"(\d+)\s*$", line.strip())
        if m:
            pids.add(m.group(1))
    return pids


def main() -> int:
    pids = listeners()
    if not pids:
        print(f"port {PORT}: no listener")
        return 0
    for pid in pids:
        # /T 连带子进程（storybook CLI -> vite worker），否则端口不会释放
        subprocess.run(["taskkill", "/PID", pid, "/T", "/F"], check=False)
    left = listeners()
    print("killed:", ", ".join(sorted(pids)), "| still listening:", ", ".join(sorted(left)) or "无")
    return 0 if not left else 1


if __name__ == "__main__":
    sys.exit(main())
