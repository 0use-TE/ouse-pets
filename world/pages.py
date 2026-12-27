"""生成 GitHub Pages 的双宠入口和实际使用的静态素材。"""
from hashlib import sha256
from pathlib import Path

from standalone import ROOT, desktop


def build(site: Path):
    assets = site / 'assets'
    assets.mkdir(parents=True, exist_ok=True)
    urls = {}

    def publish(path):
        # 资源按内容更新缓存。所有路径都相对于当前项目，支持 /ouse-pets/ 子目录。
        content = path.read_bytes()
        name = path.name
        url = f'assets/{name}?v={sha256(content).hexdigest()[:12]}'
        if name in urls and urls[name] != url:
            raise ValueError(f'同名素材冲突：{path}')
        (assets / name).write_bytes(content)
        urls[name] = url
        return url

    page = desktop(publish)
    boot = (ROOT / 'world/pages-storage.js').read_text(encoding='utf8')
    early = (f'<script>\n{boot}</script>\n'
             f'<link rel="preload" href="{urls["koude.png"]}" as="image" fetchpriority="high">')
    page = page.replace('<meta charset="utf-8">', '<meta charset="utf-8">\n' + early, 1)
    if not boot.strip() or boot not in page:
        raise ValueError('未加载在线版存档隔离脚本')
    if '<base ' in page or '<script src=' in page or '<link rel="stylesheet"' in page:
        raise ValueError('网页仍依赖源码路径')
    (site / 'index.html').write_text(page, encoding='utf8', newline='\n')
    credits = (ROOT / 'pets/jimi/README.md').read_text(encoding='utf8').split('## 素材说明', 1)[1]
    (site / 'CREDITS.txt').write_text(
        credits.strip() + '\n\n扣嘚动作图（koude.png）由 imagegen 生成。\n',
        encoding='utf8', newline='\n')
    print(f'{site / "index.html"} · {len(urls)} 个素材')


if __name__ == '__main__':
    build(ROOT / '_site')
