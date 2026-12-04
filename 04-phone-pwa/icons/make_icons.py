"""Рисует значки приложения (белая галочка на зелёном). Запуск: python3 make_icons.py"""
import struct
import zlib
from pathlib import Path

GREEN, WHITE = bytes((47, 111, 94)), bytes((255, 255, 255))
CHECK = [((0.26, 0.52), (0.43, 0.69)), ((0.43, 0.69), (0.75, 0.34))]


def distance(x, y, a, b):
    dx, dy = b[0] - a[0], b[1] - a[1]
    t = max(0.0, min(1.0, ((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy)))
    return ((x - a[0] - t * dx) ** 2 + (y - a[1] - t * dy) ** 2) ** 0.5


def chunk(kind, data):
    return struct.pack(">I", len(data)) + kind + data + struct.pack(">I", zlib.crc32(kind + data))


def png(size):
    rows = b"".join(
        b"\x00" + b"".join(
            WHITE if any(distance((x + 0.5) / size, (y + 0.5) / size, a, b) < 0.055 for a, b in CHECK) else GREEN
            for x in range(size))
        for y in range(size))
    header = struct.pack(">IIBBBBB", size, size, 8, 2, 0, 0, 0)
    return b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", header) + chunk(b"IDAT", zlib.compress(rows, 9)) + chunk(b"IEND", b"")


if __name__ == "__main__":
    for size in (192, 512):
        (Path(__file__).parent / f"icon-{size}.png").write_bytes(png(size))
