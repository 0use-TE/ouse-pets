"""把双宠桌面、精灵图和音效打包为可以直接打开的一个 HTML 文件。"""
import base64
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
BASE = ROOT / 'pets/jimi/pet'


def data(path):
    mime = 'audio/mpeg' if path.suffix == '.mp3' else 'image/png'
    return 'data:' + mime + ';base64,' + base64.b64encode(path.read_bytes()).decode('ascii')


def desktop(asset=data):
    """离线版内嵌素材，Pages 版通过同一入口生成相对资源地址。"""
    def inline(match):
        source = (BASE / match[1]).read_text(encoding='utf8')
        source = re.sub(r'(sprites/[\w-]+\.png|sounds/[\w-]+\.mp3)', lambda m: asset(BASE / m[1]), source)
        return '<script' + match[2] + '>' + source + '</script>'

    page = (ROOT / 'index.html').read_text(encoding='utf8')
    page = re.sub(r'<base [^>]+>\n', '', page)
    page = re.sub(r'<link rel="stylesheet" href="([^"]+)">', lambda m: '<style>' +
                  (BASE / m[1]).read_text(encoding='utf8') + '</style>', page)
    page = page.replace('../faces/happy.png', asset(BASE / '../faces/happy.png'))
    page = page.replace('../../koude/assets/koude.png', asset(ROOT / 'pets/koude/assets/koude.png'))
    return re.sub(r'<script src="([^"]+)"([^>]*)></script>', inline, page)


if __name__ == '__main__':
    target = ROOT / 'dist/小小同桌.html'
    target.parent.mkdir(exist_ok=True)
    target.write_text(desktop(), encoding='utf8', newline='\n')
    print(target)
