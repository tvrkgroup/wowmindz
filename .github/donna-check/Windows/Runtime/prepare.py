#!/usr/bin/env python3
# SPDX-License-Identifier: GPL-3.0-or-later
"""Stage only verified offline inference assets. Nothing is fetched at application launch."""
from pathlib import Path
from hashlib import sha256
import sys,os,json,subprocess as sp,tarfile,shutil,tempfile,zipfile,re
root=Path(__file__).resolve().parent
cache=Path(os.getenv('DONNA_MODELS_CACHE',str(Path.home()/'.cache/donna-desk-voice')))
cache.mkdir(exist_ok=True,parents=True)
manifest=json.loads((root/'pinned.json').read_text())
def digest(p):
    h=sha256()
    with p.open('rb') as source:
        for b in iter(lambda:source.read(2**20),b''):h.update(b)
    return h.hexdigest()
def asset(name):
    p=cache/name; rec=manifest[name]
    if not p.exists():
        temp=cache/(name+'.part')
        sp.run(['curl','-fLsS','--proto','=https','--proto-redir','=https','--max-time','2400','--retry','3','-o',str(temp),rec['url']],check=True)
        if digest(temp)!=rec['sha256']:raise RuntimeError('Download verification failed for '+name)
        temp.replace(p)
    if p.is_symlink() or not p.is_file() or digest(p)!=rec['sha256']:raise RuntimeError('Cache verification failed for '+name)
    return p
def cp(src,dest):
    dest.parent.mkdir(exist_ok=True,parents=True)
    shutil.copyfile(src,dest)
def sign(file):
    sp.run(['codesign','--force','--timestamp=none','--strip-disallowed-xattrs','--sign','-',str(file)],check=True,stderr=sp.PIPE)
def mac(contents):
    folder=contents/'Helpers'
    folder.mkdir(parents=True,exist_ok=True)
    framework=contents/'Frameworks/whisper.framework'
    with tempfile.TemporaryDirectory() as tmp:
        tmp=Path(tmp)
        with tarfile.open(asset('llama-b13368-bin-macos-arm64.tar.gz')) as tg:
            allowed={'llama-completion','libllama-completion-impl.dylib','libllama.1.dylib','libllama-common.1.dylib'}|{'libggml'+suffix+'.1.dylib' for suffix in ['','-metal','-cpu','-base','-rpc','-blas']}
            allowed.update(['libmtmd.1.dylib','llama-mtmd-cli'])
            for name in sorted(allowed):
                # Follow only an archive-internal link to a versioned dylib.
                member=tg.getmember('llama-b13368/'+name)
                if member.issym():
                    if not re.fullmatch(r'lib[\w.-]+\.dylib',member.linkname):raise ValueError('Unexpected native library')
                    member=tg.getmember('llama-b13368/'+member.linkname)
                if not member.isfile():raise ValueError('Expected native binary')
                f=folder/name
                with tg.extractfile(member) as src, f.open('wb') as dst:shutil.copyfileobj(src,dst)
                f.chmod(0o755);sign(f)
        src='build-apple/whisper.xcframework/macos-arm64_x86_64/whisper.framework/Versions/A/'
        with zipfile.ZipFile(asset('whisper-b5907-xcframework.zip')) as z:
            for key in z.namelist():
                if key.startswith(src+'Headers/') and key.endswith('.h'):
                    (tmp/Path(key).name).write_bytes(z.read(key))
            fw=framework/'Versions/A'
            (fw/'Resources').mkdir(exist_ok=True,parents=True)
            (fw/'Resources/Info.plist').write_bytes(z.read(src+'Resources/Info.plist'))
            (tmp/'whisper').write_bytes(z.read(src+'whisper'))
            sp.run(['lipo',str(tmp/'whisper'),'-thin','arm64','-output',str(fw/'whisper')],check=True)
            (fw/'whisper').chmod(0o755)
            for path,dest in [('Versions/Current','A'),('Resources','Versions/Current/Resources'),('whisper','Versions/Current/whisper')]:
                f=framework/path
                if not f.is_symlink():f.symlink_to(dest)
                elif os.readlink(f)!=dest:raise ValueError('Unrecognised framework')
            sign(framework)
        helper=folder/'DonnaListen'
        sp.run(['xcrun','clang++','-std=c++17','-O2','-arch','arm64','-mmacosx-version-min=14.0','-I'+str(tmp),'-F'+str(framework.parent),'-framework','whisper','-Wl,-rpath,@executable_path/../Frameworks',str(root.parent/'Desk/DonnaListen.cpp'),'-o',str(helper)],check=True)
        sign(helper)
def windows(output,arch):
    for sub,archive in [('writer','llama-b13368-bin-win-cpu-'+arch+'.zip'),('speech','whisper-bin-'+('win-cpu-arm64' if arch=='arm64' else 'x64')+'.zip')]:
        directory=output/sub
        directory.mkdir(parents=True,exist_ok=True)
        with zipfile.ZipFile(asset(archive)) as z:
            for key in z.namelist():
                name=Path(key).name
                executable=name in (['whisper-cli.exe'] if sub=='speech' else ['llama-completion.exe','llama-mtmd-cli.exe'])
                if not re.fullmatch(r'(?:ggml(?:-cpu(?:-[\w-]+)?|-base)?|libomp(?:140\.aarch64)?|llama(?:-completion-impl|-common)?|whisper|mtmd)\.dll',name,re.I) and not executable:continue
                (directory/name).write_bytes(z.read(key))
        required={'ggml.dll','ggml-base.dll'}
        if sub=='speech':
            required.update(['whisper-cli.exe','whisper.dll'])
            if arch=='arm64':required.add('libomp140.aarch64.dll')
        else:
            required.update(['llama-completion.exe','llama-mtmd-cli.exe','llama.dll','llama-completion-impl.dll','llama-common.dll','mtmd.dll','libomp.dll'])
        for file in sorted(required):
            if not (directory/file).is_file():raise RuntimeError('Missing '+sub+'/'+file)
        if not any(directory.glob('ggml-cpu*.dll')):raise RuntimeError('Missing CPU library for '+sub)
if __name__=='__main__':
    _,target,folder=sys.argv
    output=Path(folder).absolute()
    if target=='mac':
        mac(output)
        output=output/'Resources/VoiceKit'
    elif target in ['arm64','x64']:windows(output,target)
    else:raise ValueError('Unsupported target')
    for item in ['speech.bin','writer.gguf','vision.gguf']:cp(asset(item),output/item)
    cp(root/'DonnaReview.cjs',output/'DonnaReview.cjs')
    cp(root/'Cities.tsv',output/'Cities.tsv')
    for p in (root/'legal').glob('*.txt'):cp(p,output/'Notices'/p.name)
    cp(root/'pinned.json',output/'Notices/versions.json')
    print('Offline inference resources verified for',target)
