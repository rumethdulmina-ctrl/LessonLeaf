"""Reconstruct an offline SQLite file in a private directory. No network, no overwrite."""
from pathlib import Path
import sys, sqlite3, json, os, tempfile, contextlib

schema = Path(__file__).resolve().parent / "Main" / "drizzle"

def create_schema(db):
    for script in sorted(schema.glob("*.sql")):
        db.executescript(script.read_text(encoding="utf-8"))
    tables = [row[0] for row in db.execute(
        "SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'")]
    if len(tables) != 12:
        raise ValueError("Schema mismatch")
    return {name: [r[1] for r in db.execute('PRAGMA table_info("'+name+'")')] for name in tables}

def restore(snapshot, destination):
    destination = Path(destination).resolve()
    if Path(__file__).resolve().parent in destination.parents:
        raise ValueError("Choose a private folder outside the repository")
    if snapshot.get("version") != 1 or snapshot.get("source") != "LessonLeaf D1":
        raise ValueError("Unsupported export")
    tables = snapshot["tables"]
    fd = os.open(destination, os.O_EXCL | os.O_CREAT | os.O_WRONLY, 0o600)
    os.close(fd)
    try:
        with contextlib.closing(sqlite3.connect(destination)) as db, db:
            db.execute("PRAGMA foreign_keys=ON")
            db.execute("PRAGMA temp_store=MEMORY")
            expected = create_schema(db)
            if set(tables) != set(expected):
                raise ValueError("Missing or unknown tables")
            db.execute("BEGIN")
            db.execute("PRAGMA defer_foreign_keys=ON")
            # Migrations seed a test review and install counters. Import each saved row once.
            triggers = db.execute("SELECT name,sql FROM sqlite_master WHERE type='trigger'").fetchall()
            for trigger, _ in triggers:
                db.execute('DROP TRIGGER "' + trigger + '"')
            for name in reversed(expected):
                db.execute('DELETE FROM "' + name + '"')
            for name, cols in expected.items():
                table = tables[name]
                if table.get("issues") != [] or set(table["columns"]) != set(cols):
                    raise ValueError("Incomplete data")
                rows = table["rows"]
                if not all(set(row) == set(cols) for row in rows):
                    raise ValueError("Incomplete row")
                # SQL identifiers come only from the local schema.
                query = 'INSERT INTO "' + name + '" VALUES(' + ','.join('?' for k in cols) + ')'
                db.executemany(query, ([r[k] for k in cols] for r in rows))
                if db.execute('SELECT count(*) FROM "' + name + '"').fetchone()[0] != len(rows):
                    raise ValueError("Row counts differ")
            for _, sql in triggers:
                db.execute(sql)
            if db.execute("PRAGMA integrity_check").fetchall() != [("ok",)] or db.execute("PRAGMA foreign_key_check").fetchall():
                raise ValueError("Integrity checks failed")
    except BaseException:
        destination.unlink(missing_ok=True)
        raise

def self_test():
    with tempfile.TemporaryDirectory() as tmp, contextlib.closing(sqlite3.connect(":memory:")) as db:
        tables = {t: dict(columns=c, issues=[], rows=[]) for t,c in create_schema(db).items()}
        data = dict(source="LessonLeaf D1",version=1,tables=tables)
        tables["recordings"]["rows"].append(dict(owner="test-user", id="test-one",revision=1,body='{"label":"පරීක්ෂණය"}',updated=123))
        out = Path(tmp) / "offline.sqlite"
        restore(data, out)
        with contextlib.closing(sqlite3.connect(out)) as result:
            assert result.execute("SELECT COUNT(*) FROM improvements").fetchone()[0] == 0
            assert result.execute("SELECT COUNT(*) FROM sqlite_master WHERE type='trigger'").fetchone()[0] == 3
            assert result.execute("select body from recordings").fetchone()[0] == tables["recordings"]["rows"][0]["body"]
        try: restore(data,out)
        except FileExistsError: pass
        else: raise RuntimeError("Unsafe overwrite")
        tables["recordings"]["issues"].append(0)
        try: restore(data,Path(tmp)/"incomplete")
        except ValueError: pass
        else: raise RuntimeError("Incomplete input accepted")
        assert not (Path(tmp)/"incomplete").exists()
        print("Passed synthetic recovery, Unicode, completeness and overwrite checks")

if __name__ == "__main__":
    os.umask(0o077)
    if len(sys.argv) != 2:
        sys.exit("Supply --self-test or a new private output path and pipe the decrypted JSON into stdin")
    if sys.argv[1] == "--self-test":
        self_test()
    else:
        try: restore(json.load(sys.stdin),sys.argv[1])
        except Exception as e: sys.exit("Reconstruction stopped. Verify your backup, schema and destination. "+type(e).__name__)
        print("Offline database created. Store it securely.")
