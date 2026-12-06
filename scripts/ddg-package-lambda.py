"""Assemble portable Python 3.13 Linux artifacts."""
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile

ROOT = Path(__file__).resolve().parents[1]
OUTPUT = ROOT / ".ddg-artifacts"

def archive(source, destination):
    with ZipFile(destination, "w", ZIP_DEFLATED) as package:
        for path in sorted(source.rglob("*")):
            if path.is_file() and "__pycache__" not in path.parts:
                package.write(path, path.relative_to(source).as_posix())

def main():
    OUTPUT.mkdir(exist_ok=True)
    with tempfile.TemporaryDirectory(prefix="layer-stage-", dir=OUTPUT) as stage:
        layer = Path(stage)
        target = layer / "python"
        subprocess.run([
            sys.executable, "-m", "pip", "--disable-pip-version-check", "install",
            "--platform", "manylinux_2_34_x86_64", "--platform", "manylinux_2_28_x86_64",
            "--platform", "manylinux2014_x86_64", "--implementation", "cp", "--python-version", "3.13",
            "--abi", "cp313", "--only-binary=:all:", "--no-compile", "--target", str(target),
            "-r", str(ROOT / "backend/requirements.txt"),
        ], check=True)
        shutil.copytree(ROOT / "backend/ddg_common", target / "ddg_common",
                        ignore=shutil.ignore_patterns("__pycache__"))
        destination = OUTPUT / "layer"
        if destination.exists():
            if destination.is_symlink() or destination.resolve().parent != OUTPUT.resolve():
                raise RuntimeError("Unexpected layer output path.")
            shutil.rmtree(destination)
        shutil.copytree(layer, destination)
        archive(destination, OUTPUT / "ddg-common-linux-x86_64.zip")
    for domain in sorted((ROOT / "backend/lambdas").iterdir()):
        if domain.is_dir():
            archive(domain, OUTPUT / (domain.name + "-linux-x86_64.zip"))
    subprocess.run([sys.executable, str(ROOT / "scripts/ddg-verify-lambda.py")], check=True)

if __name__ == "__main__":
    main()
