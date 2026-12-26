#!/usr/bin/env python3
"""Rasterize Bebas Neue glyphs at 1000px and export ordered centerline strokes."""

from __future__ import annotations

import argparse
import json
import math
import string
from pathlib import Path

import numpy as np
from fontTools.ttLib import TTFont
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[1]
RASTER_SIZE = 1000
MARGIN = 64
CHARACTERS = (
    string.ascii_uppercase
    + string.ascii_lowercase
    + string.digits
    + " .,!?:;'-\u2019-+/%&()"
)


def thin_mask(mask: np.ndarray) -> np.ndarray:
    skeleton = mask.astype(bool, copy=True)
    changed = True
    while changed:
        changed = False
        for phase in (0, 1):
            padded = np.pad(skeleton, 1, constant_values=False)
            neighbors = [
                padded[:-2, 1:-1],
                padded[:-2, 2:],
                padded[1:-1, 2:],
                padded[2:, 2:],
                padded[2:, 1:-1],
                padded[2:, :-2],
                padded[1:-1, :-2],
                padded[:-2, :-2],
            ]
            count = np.sum(neighbors, axis=0)
            transitions = np.zeros_like(skeleton, dtype=np.uint8)
            for index, current in enumerate(neighbors):
                following = neighbors[(index + 1) % len(neighbors)]
                transitions += (~current & following).astype(np.uint8)

            remove = (
                skeleton
                & (count >= 2)
                & (count <= 6)
                & (transitions == 1)
            )
            north, _, east, _, south, _, west, _ = neighbors
            if phase == 0:
                remove &= ~(north & east & south)
                remove &= ~(east & south & west)
            else:
                remove &= ~(north & east & west)
                remove &= ~(north & south & west)

            if np.any(remove):
                skeleton[remove] = False
                changed = True
    return skeleton


def skeleton_graph(skeleton: np.ndarray):
    ys, xs = np.nonzero(skeleton)
    pixels = {(int(x), int(y)) for y, x in zip(ys, xs)}
    offsets = [
        (-1, -1), (0, -1), (1, -1),
        (-1, 0),             (1, 0),
        (-1, 1),  (0, 1),  (1, 1),
    ]

    def neighbors(point):
        x, y = point
        adjacent = []
        for dx, dy in offsets:
            candidate = (x + dx, y + dy)
            if candidate not in pixels:
                continue
            if dx and dy and ((x + dx, y) in pixels or (x, y + dy) in pixels):
                continue
            adjacent.append(candidate)
        return sorted(adjacent, key=lambda item: (item[1], item[0]))

    degrees = {point: len(neighbors(point)) for point in pixels}
    endpoints = {point for point, degree in degrees.items() if degree == 1}
    junctions = {point for point, degree in degrees.items() if degree >= 3}
    node_members: dict[tuple[str, int | tuple[int, int]], set[tuple[int, int]]] = {}
    node_for: dict[tuple[int, int], tuple[str, int | tuple[int, int]]] = {}

    for point in sorted(endpoints, key=lambda item: (item[1], item[0])):
        node = ("endpoint", point)
        node_members[node] = {point}
        node_for[point] = node

    remaining = set(junctions)
    junction_index = 0
    while remaining:
        seed = min(remaining, key=lambda item: (item[1], item[0]))
        cluster = {seed}
        stack = [seed]
        remaining.remove(seed)
        while stack:
            point = stack.pop()
            for adjacent in neighbors(point):
                if adjacent in remaining:
                    remaining.remove(adjacent)
                    cluster.add(adjacent)
                    stack.append(adjacent)
        node = ("junction", junction_index)
        junction_index += 1
        node_members[node] = cluster
        for point in cluster:
            node_for[point] = node

    def edge_key(first, second):
        return tuple(sorted((first, second)))

    visited = set()
    traced = []

    def trace(start, following):
        path = [start, following]
        visited.add(edge_key(start, following))
        previous, current = start, following
        while current not in node_for:
            options = [point for point in neighbors(current) if point != previous]
            if not options:
                return path, ("endpoint", current)
            next_point = options[0]
            key = edge_key(current, next_point)
            if key in visited:
                return path, node_for.get(next_point, ("cycle", next_point))
            visited.add(key)
            path.append(next_point)
            previous, current = current, next_point
        return path, node_for[current]

    for point, degree in degrees.items():
        if degree == 0:
            traced.append({"points": [point], "start": ("isolated", point), "end": ("isolated", point)})

    for node, members in node_members.items():
        for point in sorted(members, key=lambda item: (item[1], item[0])):
            for adjacent in neighbors(point):
                if node_for.get(adjacent) == node:
                    continue
                if edge_key(point, adjacent) in visited:
                    continue
                path, end_node = trace(point, adjacent)
                traced.append({"points": path, "start": node, "end": end_node})

    for point in sorted(pixels, key=lambda item: (item[1], item[0])):
        for adjacent in neighbors(point):
            if edge_key(point, adjacent) in visited:
                continue
            path = [point, adjacent]
            visited.add(edge_key(point, adjacent))
            previous, current = point, adjacent
            while current != point:
                options = [candidate for candidate in neighbors(current) if candidate != previous]
                if not options:
                    break
                next_point = options[0]
                key = edge_key(current, next_point)
                if key in visited:
                    break
                visited.add(key)
                path.append(next_point)
                previous, current = current, next_point
            traced.append({"points": path, "start": ("cycle", point), "end": ("cycle", point)})

    return traced


def path_length(points) -> float:
    return sum(
        math.hypot(second[0] - first[0], second[1] - first[1])
        for first, second in zip(points, points[1:])
    )


def orient_stroke(points):
    if len(points) < 2:
        return points, "down"

    xs = [point[0] for point in points]
    ys = [point[1] for point in points]
    vertical = max(ys) - min(ys) >= max(xs) - min(xs)

    if points[0] == points[-1] and len(points) > 3:
        ring = points[:-1]
        start = min(range(len(ring)), key=lambda index: (ring[index][1], ring[index][0]))
        forward = ring[start:] + ring[: start + 1]
        backward_ring = list(reversed(ring))
        backward_start = backward_ring.index(ring[start])
        backward = backward_ring[backward_start:] + backward_ring[: backward_start + 1]
        axis = 1 if vertical else 0
        if backward[1][axis] < forward[1][axis]:
            forward = backward
        points = forward + [forward[0]]
    elif (vertical and points[-1][1] < points[0][1]) or (
        not vertical and points[-1][0] < points[0][0]
    ):
        points = list(reversed(points))

    return points, "down" if vertical else "right"


def simplify(points, tolerance=1.2):
    if len(points) <= 2:
        return points

    closed = points[0] == points[-1]
    if closed:
        open_points = points[:-1]
        farthest = max(
            range(1, len(open_points)),
            key=lambda index: math.dist(open_points[0], open_points[index]),
        )
        first_half = simplify(open_points[: farthest + 1], tolerance)
        second_half = simplify([open_points[farthest], *open_points[farthest + 1 :], open_points[0]], tolerance)
        return first_half + second_half[1:]

    keep = {0, len(points) - 1}
    pending = [(0, len(points) - 1)]
    while pending:
        start, end = pending.pop()
        first, last = points[start], points[end]
        dx, dy = last[0] - first[0], last[1] - first[1]
        denominator = math.hypot(dx, dy)
        farthest_distance = 0.0
        farthest_index = None
        for index in range(start + 1, end):
            point = points[index]
            if denominator == 0:
                distance = math.dist(point, first)
            else:
                distance = abs(dy * point[0] - dx * point[1] + last[0] * first[1] - last[1] * first[0]) / denominator
            if distance > farthest_distance:
                farthest_distance = distance
                farthest_index = index
        if farthest_index is not None and farthest_distance > tolerance:
            keep.add(farthest_index)
            pending.extend(((start, farthest_index), (farthest_index, end)))
    return [points[index] for index in sorted(keep)]


def build_glyph(character, image_font, font_metrics, cmap, units_per_em, spur_limit):
    glyph_name = cmap.get(ord(character))
    if glyph_name is None:
        raise ValueError(f"The font does not contain U+{ord(character):04X} ({character!r}).")
    advance, left_bearing = font_metrics[glyph_name]
    scale = units_per_em / RASTER_SIZE

    if character == " ":
        return {
            "advance": advance,
            "leftBearing": left_bearing,
            "origin": [0, 0],
            "bounds": [0, 0],
            "strokes": [],
        }

    bounds = image_font.getbbox(character, anchor="ls")
    left, top, right, bottom = bounds
    canvas_size = (max(1, right - left + MARGIN * 2), max(1, bottom - top + MARGIN * 2))
    canvas = Image.new("L", canvas_size, 0)
    ImageDraw.Draw(canvas).text(
        (MARGIN - left, MARGIN - top),
        character,
        fill=255,
        font=image_font,
        anchor="ls",
    )
    bitmap = np.asarray(canvas) >= 128
    ys, xs = np.nonzero(bitmap)
    if not len(xs):
        return {
            "advance": advance,
            "leftBearing": left_bearing,
            "origin": [0, 0],
            "bounds": [0, 0],
            "strokes": [],
        }

    crop_left, crop_top = int(xs.min()), int(ys.min())
    crop_right, crop_bottom = int(xs.max()) + 1, int(ys.max()) + 1
    cropped = bitmap[crop_top:crop_bottom, crop_left:crop_right]
    skeleton = thin_mask(cropped)
    paths = skeleton_graph(skeleton)
    strokes = []

    for stroke in paths:
        points = stroke["points"]
        length = path_length(points)
        endpoint_to_junction = (
            stroke["start"][0] == "endpoint" and stroke["end"][0] == "junction"
        ) or (
            stroke["start"][0] == "junction" and stroke["end"][0] == "endpoint"
        )
        if endpoint_to_junction and length < spur_limit:
            continue
        points, direction = orient_stroke(points)
        points = simplify(points)
        strokes.append({
            "direction": direction,
            "length": round(length * scale, 2),
            "points": [
                [round(x * scale, 2), round(y * scale, 2)]
                for x, y in points
            ],
        })

    strokes.sort(key=lambda stroke: (
        min(point[0] for point in stroke["points"]),
        min(point[1] for point in stroke["points"]),
    ))
    for order, stroke in enumerate(strokes):
        stroke["order"] = order

    origin_x = (crop_left - MARGIN + left) * scale
    origin_y = (crop_top - MARGIN + top) * scale
    return {
        "advance": advance,
        "leftBearing": left_bearing,
        "origin": [round(origin_x, 2), round(origin_y, 2)],
        "bounds": [
            round((crop_right - crop_left) * scale, 2),
            round((crop_bottom - crop_top) * scale, 2),
        ],
        "strokes": strokes,
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--font",
        type=Path,
        default=ROOT / "public" / "fonts" / "BebasNeue-Regular.ttf",
        help="Bebas Neue TTF to rasterize",
    )
    parser.add_argument(
        "--output",
        type=Path,
        default=ROOT / "public" / "data" / "bebas-neue-strokes.json",
        help="output JSON path",
    )
    parser.add_argument(
        "--spur-limit",
        type=float,
        default=18,
        help="remove endpoint-to-junction spurs shorter than this many raster pixels",
    )
    args = parser.parse_args()

    if not args.font.is_file():
        parser.error(f"font file not found: {args.font}")

    ttfont = TTFont(args.font)
    units_per_em = ttfont["head"].unitsPerEm
    image_font = ImageFont.truetype(str(args.font), RASTER_SIZE)
    cmap = ttfont.getBestCmap()
    font_metrics = ttfont["hmtx"].metrics
    glyphs = {
        character: build_glyph(
            character,
            image_font,
            font_metrics,
            cmap,
            units_per_em,
            args.spur_limit,
        )
        for character in dict.fromkeys(CHARACTERS)
    }

    args.output.parent.mkdir(parents=True, exist_ok=True)
    document = {
        "font": "Bebas Neue",
        "fontFile": args.font.name,
        "rasterSize": RASTER_SIZE,
        "unitsPerEm": units_per_em,
        "axes": {"x": "right", "y": "down"},
        "strokeOrder": "left-to-right; each stroke starts downward or left-to-right",
        "metrics": {
            "ascent": ttfont["hhea"].ascent,
            "descent": ttfont["hhea"].descent,
        },
        "glyphs": glyphs,
    }
    args.output.write_text(
        json.dumps(document, ensure_ascii=False, separators=(",", ":")),
        encoding="utf-8",
    )
    stroke_count = sum(len(glyph["strokes"]) for glyph in glyphs.values())
    print(f"Wrote {len(glyphs)} glyphs and {stroke_count} strokes to {args.output}")


if __name__ == "__main__":
    main()
