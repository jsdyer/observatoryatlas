"""Rebuild the optional basemap from Natural Earth 1:50m provinces (pyshp)."""
from math import radians, cos, sin, log, tan, pi
from pathlib import Path
import sys

def tangent(angle):
    return tan(pi / 4 + angle / 2)


# A spherical Lambert conformal conic, shared with web/model.mjs.
a, b = map(radians, (49, 77))
n = log(cos(a) / cos(b)) / log(tangent(b) / tangent(a))
factor = cos(a) * tangent(a)**n / n


def project(lon, lat):
    radius = 6371 * factor / tangent(radians(lat))**n
    theta = n * radians(lon + 94)
    return round(radius * sin(theta)), round(radius * cos(theta))


def main(source):
    import shapefile
    shapes = []
    with shapefile.Reader(source) as layer:
        for record in layer.iterShapeRecords():
            if record.record.adm0_a3 != 'CAN':
                continue
            paths = []
            shape = record.shape
            ends = list(shape.parts) + [len(shape.points)]
            for start, end in zip(ends, ends[1:]):
                points = [project(*p) for p in shape.points[start:end]]
                if max(y for x, y in points) < 2600:
                    continue
                paths.append('M' + ' '.join(f'{x},{y}' for x, y in points) + 'Z')
            if paths:
                shapes.append(f'<path id="{record.record.postal}" d="{"".join(paths)}"/>')
    assert len(shapes) >= 10
    svg = ['<svg xmlns="http://www.w3.org/2000/svg" viewBox="-2500 2600 5600 2900" fill="#253d66" stroke="#5172a1" stroke-width="7" stroke-linejoin="round" fill-rule="evenodd">',
           '<title>Southern Canada, generalized from Natural Earth 1:50m Admin 1</title>', *shapes, '</svg>']
    (Path(__file__).resolve().parents[1] / 'web/canada.svg').write_text('\n'.join(svg)+'\n')


if __name__ == '__main__':
    main(sys.argv[1])
