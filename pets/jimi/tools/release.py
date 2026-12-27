"""在 release/v<版本>/ 中准备 GitHub 附件，不覆盖正在运行的便携版。"""
from hashlib import sha256
import json
from pathlib import Path
from shutil import copyfile
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

ROOT = Path(__file__).resolve().parents[1]


def archive(path, files):
    """只打包明确列出的文件，避免包含临时文件、日志或用户存档。"""
    with ZipFile(path, 'w') as z:
        for name, data in files.items():
            info = ZipInfo(name)
            info.create_system = 3
            info.external_attr = (0o100755 if name.endswith('.exe') else 0o100644) << 16
            z.writestr(info, data, compress_type=ZIP_DEFLATED, compresslevel=9)


def main():
    config = json.loads((ROOT / 'src-tauri/tauri.conf.json').read_text(encoding='utf-8'))
    version = json.loads((ROOT / 'package.json').read_text(encoding='utf-8'))['version']
    if config['version'] != version:
        raise SystemExit('Windows 和网页版本号不一致')

    release = ROOT / 'release'
    target = ROOT / 'src-tauri/target/release'
    setup = target / 'bundle/nsis' / f"{config['productName']}_{version}_x64-setup.exe"
    exe = (target / 'jimi-pet.exe').read_bytes()
    if b'nativeHitOK' in exe:
        raise SystemExit('检测到测试程序，请先构建 Windows 正式版')

    out = release / f'v{version}'
    out.mkdir(parents=True, exist_ok=True)
    installer = out / f'Ouse-Pets-{version}-windows-x64-setup.exe'
    portable = out / f'Ouse-Pets-{version}-windows-x64-portable.zip'
    offline = out / f'Ouse-Pets-{version}-offline.zip'

    credits = (ROOT / 'build/windows/CREDITS.txt').read_bytes()
    copyfile(setup, installer)
    archive(portable, {
        '小小同桌.exe': exe,
        'Windows使用说明.md': (ROOT / 'windows/README.md').read_bytes(),
        'CREDITS.txt': credits,
    })
    archive(offline, {
        '小小同桌.html': (ROOT.parents[1] / 'dist/小小同桌.html').read_bytes(),
        'CREDITS.txt': credits,
    })

    sums = ''.join(f'{sha256(p.read_bytes()).hexdigest()}  {p.name}\n'
                   for p in (installer, portable, offline))
    (out / 'SHA256SUMS.txt').write_text(sums, encoding='ascii', newline='\n')
    print(out)
    print(sums, end='')


if __name__ == '__main__':
    main()
