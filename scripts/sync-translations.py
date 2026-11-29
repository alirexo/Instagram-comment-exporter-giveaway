"""Refresh the packaged UI dictionary from the editable JSON translation source."""
from pathlib import Path
import json

root = Path(__file__).resolve().parents[1] / "extension"
messages = json.loads((root / "translations.json").read_text(encoding="utf-8"))
for key, values in messages.items():
    if not isinstance(values.get("fa"), str) or not isinstance(values.get("en"), str):
        raise ValueError(f"Both language strings are required: {key}")
file = root / "i18n.js"
source = file.read_text(encoding="utf-8")
marker = ";\nlet language="
start = source.index(marker)
file.write_text("const messages=" + json.dumps(messages, ensure_ascii=False, indent=2) + source[start:], encoding="utf-8")
print(f"Synced {len(messages)} translation keys.")
