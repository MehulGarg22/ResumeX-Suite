import sys
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile


source, archive = map(Path, sys.argv[1:])
with ZipFile(archive, "w", ZIP_DEFLATED, compresslevel=6) as output:
    for entry in sorted(source.rglob("*")):
        if entry.is_file():
            output.write(entry, entry.relative_to(source).as_posix())
