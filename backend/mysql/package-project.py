#!/usr/bin/env python3
"""Create a portable source ZIP from an explicit, secret-free allowlist."""
from pathlib import Path
from shutil import copyfile
import zipfile

ROOT = Path(__file__).resolve().parents[2]
OUTPUT = ROOT / "public/downloads/kuwait-operations.zip"
FILES = [
    "package.json", "package-lock.json", "SETUP.md", "DOWNLOAD_README.md",
    "vite.config.ts", "tsconfig.json", "eslint.config.js", "components.json",
    "prisma.config.ts", ".prettierrc", ".prettierignore", ".gitignore",
    ".gitattributes", ".env.example",
]
DIRECTORIES = [
    "frontend/src", "backend/mysql",
    "public/brand", "docs", ".figma/make", "prisma",
]
BLOCKED_PARTS = {".git", "node_modules", "__pycache__", ".codeta-private", ".wrangler", ".tmp"}

def allowed(path):
    relative = path.relative_to(ROOT)
    return (
        path.is_file() and not path.is_symlink()
        and not any(part in BLOCKED_PARTS for part in relative.parts)
        and (not path.name.startswith(".env") or relative.as_posix() == ".env.example")
        and not path.name.startswith("codeta_db_")
        and not path.name.endswith((".zip", ".log", ".pyc", ".pem", ".key", ".p12", ".sqlite"))
        and "credentials" not in path.name.lower()
    )

paths = [ROOT / name for name in FILES]
for name in DIRECTORIES:
    folder = ROOT / name
    if folder.exists():
        paths.extend(folder.rglob("*"))
paths = sorted({path for path in paths if allowed(path)})
OUTPUT.parent.mkdir(parents=True, exist_ok=True)
with zipfile.ZipFile(OUTPUT, "w", compression=zipfile.ZIP_DEFLATED, compresslevel=9) as archive:
    for path in paths:
        archive.write(path, Path("kuwait-taxi-operations") / path.relative_to(ROOT))
with zipfile.ZipFile(OUTPUT) as archive:
    invalid = archive.testzip()
    if invalid:
        raise SystemExit(f"Archive validation failed: {invalid}")
if (ROOT / "dist/client").is_dir():
    built_download = ROOT / "dist/client/downloads/kuwait-operations.zip"
    built_download.parent.mkdir(parents=True, exist_ok=True)
    copyfile(OUTPUT, built_download)
print(f"Created {OUTPUT.relative_to(ROOT)} ({OUTPUT.stat().st_size:,} bytes, {len(paths)} source files).")
print("Excluded populated environment files, credentials, database contents, dependencies, builds and Git history.")
