#!/usr/bin/env python3
"""Writes flower.html: a pressed red cosmos drawn as SVG (rendered offline in Chrome)."""
import math, random

random.seed(7)
CX, CY = 200, 200
N = 8
out = []

def P(x, y):
    return f"{x:.1f} {y:.1f}"

petals = []
for i in range(N):
    ang = math.radians(-90 + i * 360 / N + random.uniform(-11, 11))
    L = random.uniform(140, 186)
    Wd = random.uniform(76, 104)
    petals.append((ang, L, Wd, random.random()))
# draw order: random-ish so overlaps vary
order = list(range(N))
random.shuffle(order)

def petal_path(ang, L, Wd, seed):
    rnd = random.Random(seed)
    c, s = math.cos(ang), math.sin(ang)
    def T(u, v):  # u along the petal, v across
        return (CX + u * c - v * s, CY + u * s + v * c)
    base = 10
    w = Wd / 2
    # outline: base → right side → toothed tip → left side → base
    pts = []
    right = [(base, 9), (L * 0.22, w * 0.55), (L * 0.52, w * 0.9), (L * 0.8, w * 1.0)]
    left = [(L * 0.8, -w * 1.0), (L * 0.52, -w * 0.9), (L * 0.22, -w * 0.55), (base, -9)]
    # tip: 4-5 teeth across from +w to -w at u≈L
    teeth = rnd.choice([3, 3, 4])
    tip = []
    for k in range(teeth * 2 + 1):
        t = k / (teeth * 2)
        v = w * 0.95 * (1 - 2 * t)
        bulge = math.cos((t - 0.5) * math.pi) ** 0.6
        u = L * (0.9 + 0.1 * bulge)
        if k % 2 == 1:  # notch
            u -= rnd.uniform(3, 8)
        else:
            u += rnd.uniform(-2, 2)
        tip.append((u, v))
    d = f"M{P(*T(base, 0))}"
    # smooth sides with quadratic segments
    seq = right + tip + left
    d += f" L{P(*T(*right[0]))}"
    for a, b in zip(seq[1:-1:1], seq[2::1]):
        pass
    # simple polyline-ish with curves between side points, straight between teeth
    def curve(p0, p1):
        mx, my = (p0[0] + p1[0]) / 2, (p0[1] + p1[1]) / 2
        return f" Q{P(*T(*p0))} {P(*T(mx, my))}"
    for k in range(1, len(right)):
        d += curve(right[k - 1], right[k])
    d += f" L{P(*T(*right[-1]))}"
    prev = right[-1]
    for k in range(len(tip)):
        # rounded scallops between the notches
        cur = tip[k]
        if k % 2 == 0:
            d += f" Q{P(*T(cur[0] + 3, (prev[1] + cur[1]) / 2))} {P(*T(*cur))}"
        else:
            d += f" L{P(*T(*cur))}"
        prev = cur
    d += f" L{P(*T(*left[0]))}"
    for k in range(1, len(left)):
        d += curve(left[k - 1], left[k])
    d += f" L{P(*T(*left[-1]))} Z"
    # veins: from base fanning to the tip
    veins = []
    nv = 7
    for k in range(nv):
        t = (k / (nv - 1)) * 2 - 1
        v_end = t * w * 0.8
        u_end = L * (0.86 - 0.08 * abs(t))
        mid = (L * 0.5, t * w * 0.55 + rnd.uniform(-3, 3))
        veins.append(f"M{P(*T(base + 4, t * 2))} Q{P(*T(*mid))} {P(*T(u_end, v_end))}")
    # one fold crease on some petals
    fold = None
    if rnd.random() < 0.45:
        vv = rnd.uniform(-0.4, 0.4) * w
        fold = f"M{P(*T(L * 0.35, vv * 0.4))} Q{P(*T(L * 0.62, vv))} {P(*T(L * 0.88, vv * 1.2))}"
    return d, veins, fold

paths = []
for i in order:
    ang, L, Wd, sd = petals[i]
    d, veins, fold = petal_path(ang, L, Wd, int(sd * 1e6))
    paths.append((d, veins, fold, ang, L))

# stamens
stamens = []
r2 = random.Random(3)
for k in range(150):
    a = r2.uniform(0, 2 * math.pi)
    rr = 24 * math.sqrt(r2.random())
    x, y = CX + rr * math.cos(a), CY + rr * math.sin(a)
    col = r2.choice(['#2a0a07', '#3c120a', '#3c120a', '#5a2410', '#7a3a14', '#9a6a2a', '#c0923e'])
    stamens.append(f'<circle cx="{x:.1f}" cy="{y:.1f}" r="{r2.uniform(1.4, 3.0):.1f}" fill="{col}" />')

petal_svg = []
for idx, (d, veins, fold, ang, L) in enumerate(paths):
    petal_svg.append(f'<path d="{d}" fill="url(#gp)" fill-opacity="0.9" />')
    petal_svg.append(f'<path d="{d}" fill="none" stroke="#4a0710" stroke-opacity="0.45" stroke-width="1" />')
    petal_svg.append('<g fill="none" stroke="#5c0a14" stroke-linecap="round" stroke-opacity="0.32" stroke-width="0.9">' + ''.join(f'<path d="{v}" />' for v in veins) + '</g>')
    if fold:
        petal_svg.append(f'<path d="{fold}" fill="none" stroke="#e7a0a4" stroke-opacity="0.35" stroke-width="1.6" filter="url(#hair)" />')
        petal_svg.append(f'<path d="{fold}" fill="none" stroke="#3a050b" stroke-opacity="0.3" stroke-width="1" transform="translate(1 1.5)" filter="url(#hair)" />')

html = f'''<!doctype html>
<html><head><meta charset="utf-8" /><meta name="viewport" content="width=device-width, initial-scale=1" />
<style>html,body{{margin:0;padding:0;background:transparent}} html.p body{{background:#f1ece3}} svg{{display:block}}</style>
<script>
  if (location.hash.includes('preview')) document.documentElement.classList.add('p');
  if (location.hash.includes('shadow')) addEventListener('DOMContentLoaded', () => {{
    const svg = document.getElementById('f');
    const g = document.createElementNS('http://www.w3.org/2000/svg', 'g');
    g.setAttribute('filter', 'url(#shadowify)');
    [...svg.childNodes].filter((n) => n.nodeName !== 'defs').forEach((n) => g.appendChild(n));
    svg.appendChild(g);
  }});
</script></head><body>
<svg id="f" width="400" height="400" viewBox="0 0 400 400" xmlns="http://www.w3.org/2000/svg">
<defs>
  <radialGradient id="gp" gradientUnits="userSpaceOnUse" cx="{CX}" cy="{CY}" r="190">
    <stop offset="0" stop-color="#3a040c" />
    <stop offset="0.16" stop-color="#5c0912" />
    <stop offset="0.45" stop-color="#86101d" />
    <stop offset="0.8" stop-color="#9c1624" />
    <stop offset="1" stop-color="#83111d" />
  </radialGradient>
  <radialGradient id="ctr" cx="0.4" cy="0.38" r="0.7">
    <stop offset="0" stop-color="#5a2a12" />
    <stop offset="1" stop-color="#1e0505" />
  </radialGradient>
  <filter id="crinkle" x="-5%" y="-5%" width="110%" height="110%" color-interpolation-filters="sRGB">
    <feTurbulence type="fractalNoise" baseFrequency="0.05 0.05" numOctaves="4" seed="21" result="n" />
    <feDiffuseLighting in="n" surfaceScale="2.4" diffuseConstant="0.6" lighting-color="#ffffff" result="l">
      <feDistantLight azimuth="225" elevation="52" />
    </feDiffuseLighting>
    <feBlend in="l" in2="SourceGraphic" mode="soft-light" result="m" />
    <feComposite in="m" in2="SourceAlpha" operator="in" />
  </filter>
  <filter id="wobble" x="-5%" y="-5%" width="110%" height="110%">
    <feTurbulence type="fractalNoise" baseFrequency="0.035" numOctaves="2" seed="9" result="w" />
    <feDisplacementMap in="SourceGraphic" in2="w" scale="7" xChannelSelector="R" yChannelSelector="G" />
  </filter>
  <filter id="hair" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="0.6" /></filter>
  <filter id="soft" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="2.2" /></filter>
  <filter id="stam" x="-20%" y="-20%" width="140%" height="140%" color-interpolation-filters="sRGB">
    <feTurbulence type="fractalNoise" baseFrequency="0.5" numOctaves="2" seed="2" result="n" />
    <feDiffuseLighting in="n" surfaceScale="2" diffuseConstant="0.7" lighting-color="#fff" result="l"><feDistantLight azimuth="225" elevation="45" /></feDiffuseLighting>
    <feBlend in="l" in2="SourceGraphic" mode="soft-light" result="m" />
    <feComposite in="m" in2="SourceAlpha" operator="in" />
  </filter>
  <filter id="shadowify" x="-10%" y="-10%" width="120%" height="120%">
    <feFlood flood-color="#261a12" result="c" />
    <feComposite in="c" in2="SourceAlpha" operator="in" result="s" />
    <feGaussianBlur in="s" stdDeviation="2" />
  </filter>
</defs>
<clipPath id="petals">{''.join(f'<path d="{d}" />' for d, *_ in paths)}</clipPath>
<g filter="url(#wobble)">
  <g filter="url(#crinkle)">
    {''.join(petal_svg)}
    <!-- light through the thin petals near their tips, a darker blush toward the heart -->
    <circle cx="{CX}" cy="{CY}" r="64" fill="#2a0308" opacity="0.32" filter="url(#soft)" clip-path="url(#petals)" />
  </g>
  <g filter="url(#stam)">
    <circle cx="{CX}" cy="{CY}" r="27" fill="url(#ctr)" />
    {''.join(stamens)}
  </g>
</g>
</svg></body></html>'''
open('/private/tmp/claude-501/s/408596669595/scratchpad/flower/flower.html', 'w').write(html)
print('ok', len(html))
