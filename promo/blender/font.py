"""나뉘어 배포되는 Bagel Fat One(OFL) 웹폰트 조각을 Blender 에서 쓸 TTF 하나로 합친다."""
import glob, sys
from fontTools.ttLib import TTFont
from fontTools.fontBuilder import FontBuilder
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.pens.recordingPen import DecomposingRecordingPen

out = sys.argv[1]
glyphs, widths, cmap, base = {".notdef": TTGlyphPen(None).glyph()}, {".notdef": (500, 0)}, {}, None
for path in sorted(glob.glob("node_modules/@fontsource/bagel-fat-one/files/*-400-normal.woff")):
    font = TTFont(path)
    base = base or font
    shapes = font.getGlyphSet()
    for code, name in font.getBestCmap().items():
        if code in cmap:
            continue
        rec = DecomposingRecordingPen(shapes)
        shapes[name].draw(rec)
        pen = TTGlyphPen(None)
        rec.replay(pen)
        new = f"u{code:05X}"
        glyphs[new], widths[new], cmap[code] = pen.glyph(), font["hmtx"][name], new
fb = FontBuilder(base["head"].unitsPerEm, isTTF=True)
fb.setupGlyphOrder(list(glyphs))
fb.setupCharacterMap(cmap)
fb.setupGlyf(glyphs)
fb.setupHorizontalMetrics(widths)
fb.setupHorizontalHeader(ascent=base["hhea"].ascent, descent=base["hhea"].descent)
fb.setupNameTable({"familyName": "Bagel Fat One", "styleName": "Regular"})
fb.setupOS2(sTypoAscender=base["hhea"].ascent, sTypoDescender=base["hhea"].descent, usWinAscent=base["hhea"].ascent, usWinDescent=-base["hhea"].descent)
fb.setupPost()
fb.save(out)
print(len(cmap), "자")
