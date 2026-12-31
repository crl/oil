"""Check the film deliverables and make a portable, UTF-8 offline archive."""
import csv
import hashlib
import json
import os
import re
import subprocess
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
os.chdir(ROOT)
OUT = Path('outputs')
PREFIX = 'Miguo/'
MOVIE = OUT / 'Miguo-Full-Process.mp4'
COMPARE = OUT / 'Miguo-Comparison.mp4'
AUDIO = Path('assets/reference-audio.m4a')
ARCHIVE = OUT / 'Miguo-Project.zip'
DRAFT = OUT / 'film' / 'archive.tmp'
MANIFEST = OUT / 'film' / 'manifest.sha256'


def table(path):
    with path.open(encoding='utf-8-sig') as f:
        return list(csv.reader(f))[1:]


def probe(file):
    return json.loads(subprocess.check_output(
        ['ffprobe', '-v', 'error', '-show_streams', '-show_chapters', '-of', 'json', str(file)]))


def aac_hash(file):
    return subprocess.check_output(['ffmpeg', '-nostdin', '-v', 'error', '-i', str(file),
        '-map', '0:a:0', '-c:a', 'copy', '-f', 'hash', '-hash', 'sha256', '-']).strip()


def digest(reader):
    h = hashlib.sha256()
    for data in iter(lambda: reader.read(1024*1024), b''):
        h.update(data)
    return h.hexdigest()


def check_av(file, frames, width=1920, height=1080):
    metadata = probe(file)
    video = next(x for x in metadata['streams'] if x['codec_type'] == 'video')
    audio = next(x for x in metadata['streams'] if x['codec_type'] == 'audio')
    assert (video['width'], video['height']) == (width, height), file
    assert video['r_frame_rate'] == '60/1' and int(video['nb_frames']) == frames, file
    for s in (video, audio):
        assert abs(float(s['duration']) - frames / 60) < .0011, file
        assert abs(float(s['start_time'])) < .0001, file
    return metadata['chapters']


def validate():
    shots = table(OUT / '镜头时间表.csv')
    chapters = table(OUT / 'film' / 'chapter-check.csv')
    assert len(shots) == 56 and len(chapters) == 8
    assert len(table(OUT / 'film' / 'luma.csv')) == 3399
    assert len(table(OUT / 'film' / 'shot-report.csv')) == len(shots)
    last = 0
    for i, row in enumerate(shots):
        assert int(row[0]) == i + 1 and int(row[1]) == last + 1
        last = int(row[2])
    assert last == 3399
    reference = check_av(MOVIE, last)
    counterpart = check_av(COMPARE, last, 1920, 610)
    assert len(reference) == len(counterpart) == len(chapters)
    assert aac_hash(AUDIO) == aac_hash(MOVIE) == aac_hash(COMPARE)
    files = []
    end = 0
    for row, full, split in zip(chapters, reference, counterpart):
        name, first, stop, length, _, _, decoded = row
        assert int(first) == end + 1 and int(stop) - end == int(length) == int(decoded)
        for entry in (full, split):
            assert abs(float(entry['start_time']) - end / 60) < .001
            assert abs(float(entry['end_time']) - int(stop) / 60) < .001
        end = int(stop)
        path = OUT / '分段' / name
        check_av(path, int(length))
        files.append(path)
    assert end == last
    html = (OUT / '逐镜对照.html').read_text(encoding='utf8')
    assert COMPARE.name in html and MOVIE.name in html
    assert all(row[-1] in html for row in shots)
    print('Verified 56 contiguous shot ranges, 3399 frames, 8 parts and matching full-film AAC.')
    return files


def package():
    files = validate() + [Path('README.md'), Path('package.json'), Path('package-lock.json'),
        Path('dist/index.html'), MOVIE, COMPARE, OUT / 'Miguo-Shots.jpg', OUT / 'Miguo.glb',
        OUT / '逐镜对照.html', OUT / '镜头时间表.csv', OUT / 'anime-meadow.zip',
        OUT / 'film' / 'all.jpg', OUT / 'film' / 'chapter-check.csv',
        OUT / 'film' / 'luma.csv', OUT / 'film' / 'shot-report.csv',
        OUT / 'film' / 'chapters.ffmeta']
    for pose in ['front', 'profile', 'back']:
        files.append(OUT / ('avatar-' + pose + '.png'))
    for folder in ['assets','src','scripts','skills/anime-meadow']:
        files.extend(p for p in Path(folder).rglob('*') if p.is_file()
            and not any(x.startswith('.') or x=='__pycache__' for x in p.parts))
    files = sorted(set(files))
    for link in re.findall(r'\]\(([^)]+)\)', Path('README.md').read_text(encoding='utf8')):
        if '://' not in link and not link.endswith('/'):
            assert Path(link) in files, 'Missing file in archive: ' + link
    lines = []
    with zipfile.ZipFile(DRAFT, 'w', allowZip64=True) as z:
        for f in files:
            assert f.stat().st_size and not f.is_symlink()
            with f.open('rb') as data:
                lines.append(digest(data) + '  ' + f.as_posix())
            mode = zipfile.ZIP_STORED if f.suffix in ('.zip','.mp4','.m4a','.png','.jpg') else zipfile.ZIP_DEFLATED
            z.write(f, PREFIX + f.as_posix(), compress_type=mode)
        MANIFEST.write_text('\n'.join(lines) + '\n', encoding='utf8')
        z.write(MANIFEST, PREFIX+'SHA256SUMS.txt')
    with zipfile.ZipFile(DRAFT) as z:
        assert len(z.namelist()) == len(files) + 1
        for line in z.read(PREFIX+'SHA256SUMS.txt').decode('utf8').splitlines():
            expected, name = line.split('  ', 1)
            with z.open(PREFIX + name) as data:
                assert digest(data) == expected, name
    DRAFT.replace(ARCHIVE)
    print('Reopened and verified', len(files), 'files in', ARCHIVE, ARCHIVE.stat().st_size)


if __name__ == '__main__':
    if not __debug__:
        raise SystemExit('Run this integrity check with Python assertions enabled.')
    package()
