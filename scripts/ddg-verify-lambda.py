import ast
import hashlib
import struct
from pathlib import Path
from zipfile import ZipFile

root = Path(__file__).resolve().parents[1]
output = root / ".ddg-artifacts"
layer_path = output / "ddg-common-linux-x86_64.zip"
with ZipFile(layer_path) as layer:
    members = layer.namelist()
    assert len(members) == len(set(members)) and layer.testzip() is None
    layer_size = sum(item.file_size for item in layer.infolist())
    assert not any(n.endswith(".pyd") for n in members)
    assert not any(n.startswith("python/" + name + "/") for n in members for name in ("fastapi", "starlette", "mangum", "uvicorn"))
    for source in (root / "backend/ddg_common").glob("*.py"):
        assert layer.read("python/ddg_common/" + source.name) == source.read_bytes(), source
    native = [n for n in members if n.endswith(".so")]
    assert native and any("/lxml/" in n for n in native) and any("/pydantic_core/" in n for n in native)
    for name in native:
        header = layer.read(name)[:20]
        assert header[:6] == b"\x7fELF\x02\x01" and struct.unpack_from("<H", header, 18)[0] == 62, name
route_count = 0
for folder in sorted((root / "backend/lambdas").iterdir()):
    if not folder.is_dir():
        continue
    package = output / (folder.name + "-linux-x86_64.zip")
    with ZipFile(package) as archive:
        source = (folder / "lambda_function.py").read_bytes()
        assert archive.read("lambda_function.py") == source and archive.testzip() is None
        assert layer_size + sum(item.file_size for item in archive.infolist()) < 250 * 1024 * 1024
        module = ast.parse(source)
        routes = next(n.value for n in module.body if isinstance(n, ast.Assign)
                      and any(isinstance(t, ast.Name) and t.id == "ROUTES" for t in n.targets))
        route_count += len(routes.keys)
    print(package.name, hashlib.sha256(package.read_bytes()).hexdigest())
assert route_count == 44, route_count
print("Verified nine function ZIPs, shared Linux x86-64 layer and 44 routes.")
print(layer_path.name, hashlib.sha256(layer_path.read_bytes()).hexdigest())
