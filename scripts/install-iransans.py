"""Install user-supplied IRANSans WOFF2 files and their appropriate license locally."""
from pathlib import Path
import argparse
import shutil

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("--regular", type=Path, required=True)
parser.add_argument("--bold", type=Path, required=True)
parser.add_argument("--license", type=Path, required=True)
args = parser.parse_args()
for font in [args.regular, args.bold]:
    if not font.is_file() or font.read_bytes()[:4] != b"wOF2":
        parser.error(f"A valid WOFF2 file is required: {font}")
if not args.license.is_file() or args.license.stat().st_size == 0:
    parser.error("Supply the license text covering your intended embedding/distribution.")
root = Path(__file__).resolve().parents[1] / "extension" / "fonts"
destination = root / "IRANSans"
destination.mkdir(exist_ok=True)
shutil.copyfile(args.regular, destination / "IRANSans-Regular.woff2")
shutil.copyfile(args.bold, destination / "IRANSans-Bold.woff2")
shutil.copyfile(args.license, destination / "FontLicense.txt")
(root / "iransans.css").write_text(
    "@font-face{font-family:IRANSans;src:url('IRANSans/IRANSans-Regular.woff2') format('woff2');font-weight:400;font-display:swap}\n"
    "@font-face{font-family:IRANSans;src:url('IRANSans/IRANSans-Bold.woff2') format('woff2');font-weight:600 900;font-display:swap}\n",
    encoding="utf-8",
)
print("Licensed files copied locally. Verify license scope before distributing and rebuild the package.")
