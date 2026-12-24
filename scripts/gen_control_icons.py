"""Authentic small-control derivatives; original game artwork stays untouched.

192px bounds cover 64px controls at 3x density; taller unit art uses 256px
for the scaled 76px Infantry/Cavalry controls. Castle art is never drawn above
32px and the red crystal never above 40px, so they use 96px and 120px.
Lossless WebP avoids adding compression artifacts after Lanczos downsampling.
Run explicitly; this never regenerates unrelated images or source evidence.
"""
from pathlib import Path
from PIL import Image

PUBLIC = Path(__file__).resolve().parents[1] / 'public'
SOURCES = [f'icons/castle-points/castle-{size}.png' for size in ('large', 'medium', 'small')]
SOURCES += [f'icons/unit_{unit}.webp' for unit in ('infantry', 'cavalry', 'archer', 'shield')]
SOURCES += ['icons/Red_Crystal.webp']
BOUNDS = {'unit_infantry': 256, 'unit_cavalry': 256, 'castle-large': 96, 'castle-medium': 96, 'castle-small': 96, 'Red_Crystal': 120}

for relative in SOURCES:
    source = PUBLIC / relative
    destination = source.parent / 'controls' / (source.stem.replace('Red_Crystal', 'red_crystal') + '.webp')
    destination.parent.mkdir(exist_ok=True)
    with Image.open(source) as original:
        resized = original.convert('RGBA')
        bound = BOUNDS.get(source.stem, 192)
        resized.thumbnail((bound, bound), Image.Resampling.LANCZOS)
        resized.save(destination, 'WEBP', lossless=True, method=6)
        print(f'{relative}: {original.size} -> {resized.size}; {source.stat().st_size} -> {destination.stat().st_size} bytes')
