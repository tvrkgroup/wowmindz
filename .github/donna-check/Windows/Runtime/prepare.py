#!/usr/bin/env python3
# SPDX-License-Identifier: GPL-3.0-or-later
"""Stage only verified offline inference assets. Nothing is fetched at application launch."""
from pathlib import Path
from hashlib import sha256
import sys,os,json,subprocess as sp,shutil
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
def windows(output,arch):
    kit=root/'windows-kit'
    files=json.loads((kit/'helpers.json').read_text())
    names=['speech/whisper-cli.exe','writer/llama-completion.exe','writer/llama-mtmd-cli.exe']
    if arch=='x64':names+=['avx2/'+name for name in names]
    for sub in ['speech','writer','avx2']:
        target=output/sub
        if target.exists() and any(target.iterdir()):
            raise RuntimeError('Use a fresh '+sub+' folder when staging the static helpers.')
    for name in names:
        key=arch+'/'+name
        binary=kit/key
        if binary.is_symlink() or not binary.is_file() or digest(binary)!=files[key]['sha256']:
            raise RuntimeError('Rebuild or re-extract the offline helper '+key)
        cp(binary,output/name)
    for item in ['helpers.json','MinGW-w64-runtime.txt','MinGW-w64.txt','winpthreads.txt','LLVM.txt']:
        cp(kit/item,output/'Notices'/item)
    cp(root/'windows-sources.json',output/'Notices/windows-sources.json')

if __name__=='__main__':
    _,target,folder=sys.argv
    output=Path(folder).absolute()
    if target not in ('arm64','x64'):raise ValueError('Unsupported Windows architecture')
    windows(output,target)
    for item in ['speech.bin','writer.gguf','vision.gguf']:cp(asset(item),output/item)
    cp(root/'DonnaReview.cjs',output/'DonnaReview.cjs')
    cp(root/'Cities.tsv',output/'Cities.tsv')
    for p in (root/'legal').glob('*.txt'):cp(p,output/'Notices'/p.name)
    cp(root/'pinned.json',output/'Notices/versions.json')
    print('Offline inference resources verified for',target)
