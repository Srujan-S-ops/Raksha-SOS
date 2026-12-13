"""Raksha logo (Kolam): one unbroken line drawn round four dots, like the kolam drawn at a doorstep.
Geometry in a 256 x 256 box centred at (128,128). One path, even-odd fill: the line's outer edge,
its inner edge, the four dots. No strokes, real holes."""
import math, os, sys
ROOT = sys.argv[1] if len(sys.argv) > 1 else "."
COMPONENT = sys.argv[2] if len(sys.argv) > 2 else os.path.join(ROOT, "components/RakshaLogo.tsx")
def f(v): return f'{v:.2f}'.rstrip('0').rstrip('.')
C = 128
LOBE = 45.18      # loop centres, from the middle (concept 8: notches 56 out on the diagonals)
LINE = 40         # loop radius of the line's centre
W = 16            # line thickness
DOT_AT, DOT = 34, 11
ANG = [-90, 0, 90, 180]                     # top, right, bottom, left: clockwise on screen
def pt(a, r, c=(C, C)): t = math.radians(a); return (c[0] + r*math.cos(t), c[1] + r*math.sin(t))
LC = [pt(a, LOBE) for a in ANG]              # loop centres
def _notches():
    """Where neighbouring loops meet (the line turns inward there)."""
    out = []
    for i, a in enumerate(ANG):
        (x1, y1), (x2, y2) = LC[i], LC[(i+1) % 4]
        mx, my = (x1+x2)/2, (y1+y2)/2; half = math.hypot(x2-x1, y2-y1)/2
        h = math.sqrt(LINE*LINE - half*half); ux, uy = mx-C, my-C; n = math.hypot(ux, uy)
        out.append((mx + ux/n*h, my + uy/n*h))
    return out
N = _notches()
def ang(c, p): return math.atan2(p[1]-c[1], p[0]-c[0])
def arc(c, r, p, q, cw):
    span = (ang(c, q) - ang(c, p)) % (2*math.pi) if cw else (ang(c, p) - ang(c, q)) % (2*math.pi)
    return f'A{f(r)} {f(r)} 0 {1 if span > math.pi else 0} {1 if cw else 0} {f(q[0])} {f(q[1])}'
def unit(a, b): d = math.hypot(b[0]-a[0], b[1]-a[1]); return ((b[0]-a[0])/d, (b[1]-a[1])/d)
def outer_edge():
    R = LINE + W/2; pts = []
    for i in range(4):                       # where neighbouring outer circles cross
        (x1, y1), (x2, y2) = LC[i], LC[(i+1) % 4]
        mx, my = (x1+x2)/2, (y1+y2)/2; half = math.hypot(x2-x1, y2-y1)/2
        h = math.sqrt(R*R - half*half); ux, uy = mx-C, my-C; n = math.hypot(ux, uy)
        pts.append((mx + ux/n*h, my + uy/n*h))
    d = f'M{f(pts[3][0])} {f(pts[3][1])}'
    for i in range(4): d += arc(LC[i], R, pts[(i-1) % 4], pts[i], True)
    return d + 'Z'
def inner_edge():
    R, J = LINE - W/2, W/2
    pin = [(LC[i][0] + R*unit(LC[i], N[(i-1) % 4])[0], LC[i][1] + R*unit(LC[i], N[(i-1) % 4])[1]) for i in range(4)]
    pout = [(LC[i][0] + R*unit(LC[i], N[i])[0], LC[i][1] + R*unit(LC[i], N[i])[1]) for i in range(4)]
    d = f'M{f(pin[0][0])} {f(pin[0][1])}'
    for i in range(4):
        d += arc(LC[i], R, pin[i], pout[i], True)
        d += arc(N[i], J, pout[i], pin[(i+1) % 4], False)   # round turn at the notch
    return d + 'Z'
def circle(cx, cy, r):
    return f'M{f(cx)} {f(cy - r)}A{r} {r} 0 1 1 {f(cx)} {f(cy + r)}A{r} {r} 0 1 1 {f(cx)} {f(cy - r)}Z'
MARK = outer_edge() + inner_edge() + ''.join(circle(*pt(a, DOT_AT), DOT) for a in ANG)
EXTENT = LOBE + LINE + W/2
RED = '#D4283A'
def w(path, s): os.makedirs(os.path.dirname(path), exist_ok=True); open(path, 'w', encoding='utf-8', newline='\n').write(s)
fin = os.path.join(ROOT, 'design/logo/final')
svg = lambda body, title: f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256"><title>{title}</title>{body}</svg>\n'
w(f'{fin}/raksha-mark.svg', svg(f'<path fill-rule="evenodd" fill="#000" d="{MARK}"/>', 'Raksha'))
w(f'{fin}/raksha-mark-red.svg', svg(f'<path fill-rule="evenodd" fill="{RED}" d="{MARK}"/>', 'Raksha'))
w(f'{fin}/raksha-mark-white.svg', svg(f'<path fill-rule="evenodd" fill="#fff" d="{MARK}"/>', 'Raksha'))
def scaled(k): t = 128 * (1 - k); return f'<g transform="translate({f(t)} {f(t)}) scale({k})"><path fill-rule="evenodd" fill="#fff" d="{MARK}"/></g>'
# App icons: white kolam on red (kolam is drawn in white rice flour); the mark ~60% of the tile.
w(f'{fin}/raksha-icon-square.svg', svg(f'<rect width="256" height="256" fill="{RED}"/>{scaled(0.86)}', 'Raksha app icon'))
w(f'{fin}/raksha-icon-rounded.svg', svg(f'<rect width="256" height="256" rx="58" fill="{RED}"/>{scaled(0.86)}', 'Raksha app icon'))
w(f'{fin}/raksha-icon-circle.svg', svg(f'<circle cx="128" cy="128" r="128" fill="{RED}"/>{scaled(0.86)}', 'Raksha app icon'))
w(f'{fin}/raksha-favicon.svg', svg(f'<rect width="256" height="256" rx="56" fill="{RED}"/>{scaled(1.06)}', 'Raksha'))

w(COMPONENT, f'''"use client";
import React from 'react';

/**
 * Raksha mark: a kolam, one unbroken line drawn round four dots, like the drawing at a doorstep
 * that guards a home. One shape in the current colour (real holes, no white fill), so it reads on
 * light and dark. Source artwork: design/logo/final/raksha-mark.svg. The view box is cropped to
 * the mark, so it fills whatever size it is given.
 */
export const RAKSHA_MARK_PATH =
  '{MARK}';

export default function RakshaLogo({{ className = "w-12 h-12", color = "currentColor" }}: {{ className?: string, color?: string }}) {{
  return (
    <svg className={{className}} viewBox="{f(128 - EXTENT - 4)} {f(128 - EXTENT - 4)} {f(2 * EXTENT + 8)} {f(2 * EXTENT + 8)}" xmlns="http://www.w3.org/2000/svg" aria-hidden>
      <path d={{RAKSHA_MARK_PATH}} fill={{color}} fillRule="evenodd" />
    </svg>
  );
}}
''')

res = os.path.join(ROOT, 'android/app/src/main/res')
s = 31 / EXTENT; tx = 54 - 128 * s      # the mark's edge 31dp from the centre, inside the 33dp safe radius
w(f'{res}/drawable/ic_launcher_mark.xml', f'''<?xml version="1.0" encoding="utf-8"?>
<!-- Raksha mark (kolam) for the launcher icon: foreground and themed-icon layer. Source: design/logo/final. -->
<vector xmlns:android="http://schemas.android.com/apk/res/android"
    android:width="108dp" android:height="108dp" android:viewportWidth="108" android:viewportHeight="108">
    <group android:translateX="{f(tx)}" android:translateY="{f(tx)}" android:scaleX="{s:.5f}" android:scaleY="{s:.5f}">
        <path android:fillColor="#FFFFFFFF" android:fillType="evenOdd" android:pathData="{MARK}"/>
    </group>
</vector>
''')
w(f'{res}/values/ic_launcher_background.xml', f'''<?xml version="1.0" encoding="utf-8"?>
<resources>
    <color name="ic_launcher_background">{RED}</color>
</resources>
''')
s2 = 11 / EXTENT; t2 = 12 - 128 * s2
w(f'{res}/drawable/ic_stat_raksha.xml', f'''<?xml version="1.0" encoding="utf-8"?>
<!-- Status-bar icon: the Raksha mark (kolam) as a white silhouette. -->
<vector xmlns:android="http://schemas.android.com/apk/res/android"
    android:width="24dp" android:height="24dp" android:viewportWidth="24" android:viewportHeight="24">
    <group android:translateX="{f(t2)}" android:translateY="{f(t2)}" android:scaleX="{s2:.5f}" android:scaleY="{s2:.5f}">
        <path android:fillColor="#FFFFFFFF" android:fillType="evenOdd" android:pathData="{MARK}"/>
    </group>
</vector>
''')
print('ok', len(MARK))
