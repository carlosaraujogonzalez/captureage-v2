"""Optional, local cross-check of modern 1v1 DE bodies using mgz 1.8.51."""
import json
import struct
import sys
from mgz import fast


def extract(path):
    clock = 0
    checks = 0
    orders = []
    camera = []
    first_tcs = {}
    with open(path, "rb") as source:
        offset, = struct.unpack("<I", source.read(4))
        source.seek(offset)
        fast.meta(source)
        while True:
            op, data = fast.operation(source)
            if op == fast.Operation.POSTGAME:
                if clock != data["world_time"]:
                    raise ValueError("El reloj final no coincide")
                break
            if op == fast.Operation.SYNC:
                clock += data[0]
                if data[2]:
                    if clock != data[2]["current_time"]:
                        raise ValueError("Reloj de sincronización incoherente")
                    checks += 1
            if op == fast.Operation.VIEWLOCK:
                if not camera or camera[-1][1:] != data:
                    camera.append((clock, *data))
            if op != fast.Operation.ACTION:
                continue
            action, payload = data
            player = payload.get("player_id")
            if action == fast.Action.DE_QUEUE and payload.get("unit_id") == 83 and payload.get("object_ids"):
                first_tcs.setdefault(player, payload["object_ids"][0])
            field = {101: "technology_id", 102: "building_id", 105: "building_id",
                     122: "resource_id", 123: "resource_id", 129: "unit_id"}.get(action.value)
            orders.append((clock, player, action.value, payload.get(field),
                           payload.get("x"), payload.get("y")))
    return dict(duration=clock, checks=checks, orders=orders, camera=camera, firstTCs=first_tcs)


if __name__ == "__main__":
    print(json.dumps(extract(sys.argv[1])))
