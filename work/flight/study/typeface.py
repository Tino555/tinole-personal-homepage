"""Rebuild with python3 typeface.py /path/to/SourceHanSerifCN-Regular.otf (fonttools[woff])."""
from hashlib import sha256
from pathlib import Path
import sys
from unicodedata import normalize

here = Path(__file__).resolve().parent
font = here / 'orbit-song.woff2'
coverage = here / 'orbit-song.glyphs'
source = 'https://github.com/adobe-fonts/source-han-serif/blob/release/SubsetOTF/CN/SourceHanSerifCN-Regular.otf'
checksum = '3754ea669c530e2473354f8f6d9f79680a44d7e26ec7d00eeabee4a7e0753c5d'


def characters():
    # Include UI copy, CSS symbols, dynamic labels, and Latin names in credits.
    files = [here / 'outline.html', here / 'atlas.css', here / 'lake.css', *here.glob('*.js')]
    chars = {chr(i) for i in range(32, 127)}
    for path in files:
        chars.update(c for c in path.read_text(encoding='utf-8') if ord(c) >= 128)
    return chars


def required(available):
    # Some names use letters such as ć, present in the CN font as c + U+0301.
    # Keep the original spelling in the DOM and let the browser shape the pair.
    chars = characters()
    return (chars & available) | set(normalize('NFD', ''.join(chars - available)))


def webfont():
    data = font.read_bytes()
    digest, glyphs = coverage.read_text(encoding='utf-8').split('\n', 1)
    available = set(glyphs)
    missing = required(available) - available
    if missing or digest != sha256(data).hexdigest():
        raise ValueError(f'Rebuild orbit-song.woff2 using typeface.py and {source}. Missing: {"".join(sorted(missing))}')
    return data


def make(path):
    from fontTools import subset
    from fontTools.ttLib import TTFont

    if sha256(path.read_bytes()).hexdigest() != checksum:
        raise ValueError(f'Expected Source Han Serif CN Regular 2.003 from {source}')
    face = TTFont(path, recalcTimestamp=False)
    available = set(map(chr, face.getBestCmap()))
    wanted = required(available)
    missing = wanted - available
    if missing:
        raise ValueError(f'Unsupported glyphs: {missing}')
    options = subset.Options()
    options.name_IDs = [0, 5, 7, 8, 9, 10, 14]
    sub = subset.Subsetter(options=options)
    sub.populate(text=''.join(sorted(wanted)))
    sub.subset(face)
    # The OFL reserves "Source". Rename both OpenType and CFF names, including
    # the individual CID font dictionaries, while keeping the Adobe credits.
    cff = face['CFF '].cff
    ps_name = 'TinoleSong-Regular'
    cff.fontNames[0] = ps_name
    top = cff[0]
    top.FullName = 'Tinole Song Regular'
    top.FamilyName = 'Tinole Song'
    for fd in top.FDArray:
        fd.FontName = ps_name + '-' + fd.FontName.rsplit('-', 1)[-1]
    names = face['name']
    notice = ('Web subset of Adobe Source Han Serif CN Regular 2.003. ' + source +
              '\n' + names.getDebugName(10))
    for key, value in {1:'Tinole Song', 2:'Regular', 3:'Tinole Song 2.003', 4:'Tinole Song',
                       6:ps_name, 10:notice, 13:(here / 'song.LICENSE').read_text(encoding='utf-8')}.items():
        names.setName(value, key, 3, 1, 0x409)
    face.flavor = 'woff2'
    face.save(font)
    actual = set(map(chr, TTFont(font).getBestCmap()))
    assert wanted <= actual
    coverage.write_text(sha256(font.read_bytes()).hexdigest() + '\n' + ''.join(sorted(actual)) + '\n', encoding='utf-8')
    print(len(actual), 'characters,', len(webfont()), 'bytes')


if __name__ == '__main__':
    make(Path(sys.argv[1]))
