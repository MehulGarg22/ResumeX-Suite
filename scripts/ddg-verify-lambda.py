import hashlib
import struct
from pathlib import Path
from zipfile import ZipFile


root = Path(__file__).resolve().parent.parent
package = root / ".ddg-artifacts/ddg-lambda-linux-x86_64.zip"
with ZipFile(package) as archive:
    paths = archive.namelist()
    assert len(paths) == len(set(paths)), "Duplicate archive members"
    assert archive.testzip() is None, "Archive CRC check failed"
    assert sum(item.file_size for item in archive.infolist()) < 250 * 1024 * 1024, "Unpacked package exceeds Lambda limit"
    for path in (root / "backend/ddg").glob("*.py"):
        assert archive.read(f"ddg/{path.name}") == path.read_bytes(), f"Stale package source: {path.name}"
    native = [name for name in paths if name.endswith(".so")]
    assert native and not any(name.endswith(".pyd") for name in paths), "Expected Linux native modules"
    for name in native:
        with archive.open(name) as binary:
            header = binary.read(20)
        assert header[:6] == b"\x7fELF\x02\x01" and struct.unpack_from("<H", header, 18)[0] == 62, f"Unexpected native architecture: {name}"
    assert any(name.startswith("pydantic_core/") for name in native), "Missing pydantic-core Linux extension"
    assert any(name.startswith("lxml/") for name in native), "Missing lxml Linux extension"
    print(f"DDG package verified: {len(paths)} files, {len(native)} Linux x86-64 extensions")
with package.open("rb") as stream:
    print(hashlib.file_digest(stream, "sha256").hexdigest())
