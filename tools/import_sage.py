"""Pack one extracted SAGE Parquet match for the local web spectator.

No game installation, executables, string tables or game assets are read.
Schema source: https://huggingface.co/datasets/Siewart/sage
"""

import argparse
import gzip
import json
from pathlib import Path

import numpy as np
import pyarrow.compute as pc
import pyarrow.parquet as pq

WINDOW = "sage:windowId"
STATS = (
    "food",
    "wood",
    "gold",
    "stone",
    "population",
    "civilianPop",
    "militaryPop",
    "currentAge",
    "victoryPoints",
    "razings",
)


def read(folder, table, columns):
    return pq.read_table(folder / (table + ".parquet"), columns=columns).to_pylist()


def fog(folder, times, size, player_ids):
    """Sparse tile changes. The lower bits are for current sight, not past exploration."""
    path = folder / "fow.parquet"
    if not path.exists():
        return None
    mask = sum(1 << player for player in player_ids)
    last = np.zeros(size * size, dtype=np.uint16)
    by_time = {}
    for batch in pq.ParquetFile(path).iter_batches(size * size, columns=["time", "x", "y", "visibilityMask"]):
        ms, x, y, values = (column.to_numpy() for column in batch.columns)
        indexes = y.astype(np.int64) * size + x
        if len(ms) != size * size or ms[0] != ms[-1] or not np.array_equal(indexes, np.arange(size * size)):
            raise ValueError("Expected a complete row-major visibility grid per sample")
        current = (values & mask).astype(np.uint16)
        changed = np.flatnonzero(current != last)
        by_time.setdefault(int(ms[0]), []).extend(
            np.column_stack((changed, current[changed])).ravel().tolist()
        )
        last = current
    if set(by_time) != set(times):
        raise ValueError("Visibility and world timestamps do not match")
    return by_time


def scene_objects(folder, count, size):
    """Exclude effects, duplicate building parts, contained objects and stale fog copies."""
    fields = [
        WINDOW,
        "id",
        "ownerId",
        "type",
        "masterId",
        "refMasterId",
        "worldX",
        "worldY",
        "hp",
        "state",
        "heldAttributeAmount",
        "linkedOwnerId",
        "insideObjId",
        "doppleFlag",
        "sage:ductType",
    ]
    groups = {r["id"]: r["objectGroup"] for r in read(folder, "masters", ["id", "objectGroup"])}
    previous, current, window = {}, {}, 0

    def delta():
        upserts = []
        for obj, row in current.items():
            if previous.get(obj) != row:
                upserts.extend((obj, *row))
        return upserts, sorted(previous.keys() - current.keys())

    for b in pq.ParquetFile(folder / "entities.parquet").iter_batches(65536, columns=fields):
        live = pc.or_(
            pc.equal(b.column("sage:ductType"), "Created"), pc.equal(b.column("sage:ductType"), "Updated")
        )
        b = b.filter(live)
        cols = {k: b.column(k).to_numpy(zero_copy_only=False) for k in fields[:-1]}
        kind, state = cols["type"], cols["state"]
        mask = ((kind == 10) | (kind == 70) | (kind == 80)) & (
            (state == 0) | (state == 2) | ((kind == 10) & (state == 3))
        )
        mask &= ~cols["doppleFlag"] & (cols["insideObjId"] <= 0) & ~(cols["linkedOwnerId"] > 0)
        rows = (cols[k][mask].tolist() for k in fields[:11])
        for w, obj, owner, kind, master, ref, x, y, hp, state, amount in zip(*rows):
            if w < window or w >= count:
                raise ValueError("Entity windows must be ordered and contiguous")
            while w > window:
                if not current:
                    raise ValueError("Missing entity window")
                yield delta()
                previous, current, window = current, {}, window + 1
            if not (0 <= x < size and 0 <= y < size and 0 <= owner <= 8):
                continue
            group = groups.get(master, groups.get(ref, -1))
            if kind == 10 and group not in (7, 8, 15, 32):
                continue
            # A negative building class denotes a foundation, not a finished structure.
            category = group if kind == 10 else -80 if kind == 80 and state == 0 else kind
            value = amount if kind == 10 else hp
            current[obj] = (owner, category, ref, round(x * 32), round(y * 32), round(value), master)
    if window != count - 1 or not current:
        raise ValueError("Incomplete entity timeline")
    yield delta()


def pack(folder, output, title, name):
    terrain = read(folder, "map", ["x", "y", "terrainType", "elevationLevel"])
    size = max(t["x"] for t in terrain) + 1
    terrain.sort(key=lambda t: (t["y"], t["x"]))
    if (
        size > 512
        or len(terrain) != size * size
        or any((t["x"], t["y"]) != (i % size, i // size) for i, t in enumerate(terrain))
    ):
        raise ValueError("Expected a complete square map")
    world = sorted(read(folder, "world", [WINDOW, "time"]), key=lambda r: r[WINDOW])
    times = [r["time"] for r in world]
    if len(times) < 2 or times != sorted(set(times)) or [r[WINDOW] for r in world] != list(range(len(times))):
        raise ValueError("Invalid world timeline")
    players, stats = {}, [{} for _ in times]
    for r in read(
        folder, "players", [WINDOW, "id", "name", "color", "civilization", "startX", "startY", *STATS]
    ):
        p = r["id"]
        if not 1 <= p <= 8:
            continue
        players.setdefault(
            p,
            {
                "id": p,
                "name": r["name"],
                "civ": r["civilization"],
                "color": r["color"],
                "x": r["startX"],
                "y": r["startY"],
            },
        )
        stats[r[WINDOW]][p] = [int(r[k]) if r[k] is not None else None for k in STATS]
    ids = sorted(players)
    visibility = fog(folder, times, size, ids)
    events = []
    for r in read(
        folder,
        "events",
        ["worldTime", "worldX", "worldY", "objectPlayerId", "subjectPlayerId", "sage:modelType"],
    ):
        a, b = r["subjectPlayerId"], r["objectPlayerId"]
        if r["sage:modelType"] == "death" and a in players and b in players and a != b:
            x, y = r["worldX"], r["worldY"]
            if x is not None and y is not None and 0 <= x < size and 0 <= y < size:
                events.append([r["worldTime"], a, b, round(x, 2), round(y, 2)])
    payload = {
        "version": 1,
        "title": title or folder.name,
        "map": name,
        "size": size,
        "players": [players[p] for p in ids],
        "terrain": [t["terrainType"] for t in terrain],
        "elevation": [t["elevationLevel"] for t in terrain],
        "visibility": visibility is not None,
        "fights": sorted(events),
        "frames": [],
    }
    for w, (upserts, removed) in enumerate(scene_objects(folder, len(times), size)):
        payload["frames"].append(
            [
                times[w],
                [stats[w][p] for p in ids],
                upserts,
                removed,
                visibility[times[w]] if visibility else [],
            ]
        )
    raw = json.dumps(payload, ensure_ascii=False, allow_nan=False, separators=(",", ":")).encode()
    output.write_bytes(gzip.compress(raw, compresslevel=7, mtime=0))
    print(
        len(times),
        "samples,",
        len(events),
        "enemy death events,",
        len(raw),
        "bytes before compression,",
        output.stat().st_size,
        "bytes stored",
    )


if __name__ == "__main__":
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("folder", type=Path)
    cli.add_argument("output", type=Path)
    cli.add_argument("--title")
    cli.add_argument("--map", default="Mapa")
    args = cli.parse_args()
    pack(args.folder, args.output, args.title, args.map)
