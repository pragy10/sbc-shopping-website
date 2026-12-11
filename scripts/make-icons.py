"""Generates the app icons and social preview image from the brand monogram.
Usage: python3 scripts/make-icons.py CormorantGaramond-Italic-600.ttf CormorantGaramond-600.ttf public/icons
"""
import sys
from PIL import Image, ImageDraw, ImageFont

ITALIC, REGULAR, OUT = sys.argv[1], sys.argv[2], sys.argv[3]
IVORY, BLUSH, WINE, WINE_DARK, GOLD, INK = (251, 248, 243), (244, 234, 227), (92, 26, 46), (59, 15, 29), (166, 128, 61), (43, 34, 36)


def monogram(size, bg=IVORY, letters=WINE, ring=True):
    s = size * 4  # draw large, then shrink for smooth edges
    img = Image.new("RGBA", (s, s), bg + (255,))
    d = ImageDraw.Draw(img)
    if ring:
        c, r1, r2 = s / 2, s * 0.40, s * 0.36
        d.ellipse([c - r1, c - r1, c + r1, c + r1], outline=GOLD, width=max(2, s // 90))
        d.ellipse([c - r2, c - r2, c + r2, c + r2], outline=GOLD, width=max(1, s // 260))
    f = ImageFont.truetype(ITALIC, int(s * 0.36))
    # Staggered letters: S raised on the left, B lowered on the right.
    d.text((s * 0.40, s * 0.45), "S", font=f, fill=letters, anchor="mm")
    d.text((s * 0.60, s * 0.59), "B", font=f, fill=letters, anchor="mm")
    return img.resize((size, size), Image.LANCZOS)


monogram(192).save(f"{OUT}/icon-192.png")
monogram(512).save(f"{OUT}/icon-512.png")
monogram(512, ring=False).save(f"{OUT}/icon-maskable-512.png")
monogram(64).save(f"{OUT}/favicon-64.png")
monogram(180).convert("RGB").save(f"{OUT}/apple-touch-icon.png")

# Social preview (shown when the home page link is shared)
W, H = 1200, 630
og = Image.new("RGB", (W, H), BLUSH)
og.paste(monogram(330, bg=BLUSH).convert("RGB"), (120, 150))
d = ImageDraw.Draw(og)
d.text((520, 200), "Sai Beads", font=ImageFont.truetype(REGULAR, 116), fill=WINE_DARK)
d.text((526, 338), "C  O  R  N  E  R", font=ImageFont.truetype(REGULAR, 34), fill=GOLD)
d.line([(526, 400), (640, 400)], fill=GOLD, width=2)
d.text((526, 425), "Timeless jewellery, made for you", font=ImageFont.truetype(ITALIC, 44), fill=INK)
og.save(f"{OUT}/og.jpg", quality=88)
print("icons written to", OUT)
