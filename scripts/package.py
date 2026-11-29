"""Package the extension without bundling repository, test or user-export files."""
from pathlib import Path
import json
import zipfile

root = Path(__file__).resolve().parents[1]
source = root / "extension"
manifest = json.loads((source / "manifest.json").read_text(encoding="utf-8"))
output = root / "dist" / f"rexo-instagram-comment-exporter-v{manifest['version']}.zip"
output.parent.mkdir(exist_ok=True)
with zipfile.ZipFile(output, "w", zipfile.ZIP_DEFLATED) as archive:
    for file in sorted(source.rglob("*")):
        if file.is_file():
            archive.write(file, file.relative_to(source))
with zipfile.ZipFile(output) as archive:
    assert "manifest.json" in archive.namelist()
    assert archive.testzip() is None
print(output)
