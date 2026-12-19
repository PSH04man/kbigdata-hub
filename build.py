"""스토어에 올릴 zip 만들기: py -I build.py [폴더]  →  dist/kbigdata-hub-<버전>.zip
manifest.json 과 options.html 이 가리키는 파일만 담는다 (새 파일을 manifest 에 넣으면 자동으로 따라 들어감).
빠진 파일이 있으면 만들지 않고 멈춘다."""
import json, re, zipfile, pathlib, sys

root = pathlib.Path(__file__).resolve().parent
m = json.loads((root / "manifest.json").read_text(encoding="utf-8"))
files = {"manifest.json", m["background"]["service_worker"], m["action"]["default_popup"], "fonts/LICENSE.txt"}
files |= set(m["icons"].values()) | set(m["action"]["default_icon"].values())
for cs in m["content_scripts"]:
    files |= set(cs.get("js", [])) | set(cs.get("css", []))
for w in m.get("web_accessible_resources", []):
    files |= set(w["resources"])
popup = (root / m["action"]["default_popup"]).read_text(encoding="utf-8")
files |= set(re.findall(r'<(?:script[^>]*src|link[^>]*href)="([^":]+)"', popup))
# background.js 의 importScripts
files |= set(re.findall(r'importScripts\("([^"]+)"\)', (root / m["background"]["service_worker"]).read_text(encoding="utf-8")))

missing = sorted(f for f in files if not (root / f).is_file())
if missing:
    sys.exit("빠진 파일: " + ", ".join(missing))
out = (pathlib.Path(sys.argv[1]) if len(sys.argv) > 1 else root / "dist") / f"kbigdata-hub-{m['version']}.zip"  # 인자: 다른 폴더(시험용)
out.parent.mkdir(exist_ok=True)
with zipfile.ZipFile(out, "w", zipfile.ZIP_DEFLATED) as z:
    for f in sorted(files):
        z.write(root / f, f)  # 경로는 슬래시
print(out.name, len(files), "개:", ", ".join(sorted(files)))
