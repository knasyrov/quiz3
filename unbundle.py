"""Разрезает bundle.txt на файлы. Запуск: python unbundle.py [bundle.txt]"""
import re
import sys
from pathlib import Path

src = Path(sys.argv[1] if len(sys.argv) > 1 else "bundle.txt")
text = src.read_text(encoding="utf-8")

pattern = re.compile(r"^===== FILE: (.+?) =====\s*$", re.MULTILINE)
matches = list(pattern.finditer(text))

if not matches:
    raise SystemExit("Не найдено ни одного разделителя '===== FILE: ... ====='")

for i, m in enumerate(matches):
    rel_path = m.group(1).strip()
    start = m.end()
    end = matches[i + 1].start() if i + 1 < len(matches) else len(text)
    content = text[start:end].strip("\n") + "\n"
    target = Path(rel_path)
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_text(content, encoding="utf-8")
    print(f"  ✓ {rel_path} ({len(content)} байт)")

print(f"\nГотово: {len(matches)} файлов восстановлено.")