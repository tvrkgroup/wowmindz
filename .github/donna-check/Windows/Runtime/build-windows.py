#!/usr/bin/env python3
# SPDX-License-Identifier: GPL-3.0-or-later
"""Rebuild offline Windows helpers from pinned upstream sources in an isolated Mac cache.

Run with Python 3.9+ on macOS. The Windows source bundle also contains the checked
binaries so the ordinary packaging path needs no cross compiler.
"""
from pathlib import Path
import argparse, hashlib, json, os, re, shutil, subprocess, sys, tempfile
root = Path(__file__).resolve().parent
sources = json.loads((root/'windows-sources.json').read_text())
engines = {'whisper': ('speech', ['whisper-cli']), 'llama': ('writer', ['llama-completion', 'llama-mtmd-cli'])}
run = subprocess.run

def sha(file):
    h = hashlib.sha256()
    with file.open('rb') as f:
        for buf in iter(lambda: f.read(1024*1024), b''):
            h.update(buf)
    return h.hexdigest()

def verified(cache, name):
    item = sources[name]
    archive = cache/name
    if not archive.is_file():
        part = cache/(name+'.pending')
        run(['curl','--proto','=https','--proto-redir','=https','-fsSL','--retry','3','--connect-timeout','22','--max-time','900','-o',str(part),item['url']], check=True)
        if sha(part) != item['sha256']:
            raise RuntimeError('Download mismatch for '+name)
        part.replace(archive)
    if archive.is_symlink() or sha(archive) != item['sha256']:
        raise RuntimeError('Check the cached '+name)
    return archive

def unpack(cache, build):
    for name in sources:
        src = verified(cache, name)
        dest = build
        extra = []
        if name == 'ninja-mac.zip':
            dest = build/'ninja'
        elif name.endswith('.cpp.tar.gz'):
            dest = build/name[:-7]
            extra = ['--strip-components','1']
        dest.mkdir(parents=True, exist_ok=True)
        run(['tar','-xf',str(src),'-C',str(dest),*extra],check=True)

def make(build, dest, jobs):
    tc = build/'llvm-mingw-20261215-ucrt-macos-universal'
    cmake = build/'cmake-4.5.2-macos-universal/CMake.app/Contents/bin/cmake'
    env = dict(os.environ)
    for name in ['SDKROOT','CFLAGS','CXXFLAGS','CMAKE_PREFIX_PATH','LDFLAGS','CPATH','LIBRARY_PATH','MACOSX_DEPLOYMENT_TARGET']:
        env.pop(name,None)
    env.update(PATH=os.pathsep.join([str(tc/'bin'),str(build/'ninja'),'/usr/bin','/bin']),SOURCE_DATE_EPOCH='1767225600',LC_ALL='C')
    common = '''BUILD_SHARED_LIBS GGML_OPENMP GGML_CCACHE GGML_NATIVE GGML_AVX GGML_AVX2
                GGML_F16C GGML_FMA GGML_BMI2 GGML_LLAMAFILE GGML_CUDA GGML_BLAS GGML_METAL
                GGML_CPU_KLEIDIAI'''.split()
    output = {}
    shutil.copyfile(root/'voice.manifest',build/'voice.manifest')
    (build/'voice.rc').write_text('1 24 "voice.manifest"\n')
    for arch,proc in [('x64-avx2','x86_64'),('x64','x86_64'),('arm64','aarch64')]:
        fast=arch=='x64-avx2'
        vector={'GGML_AVX','GGML_AVX2','GGML_FMA','GGML_F16C','GGML_BMI2'} if fast else set()
        triple = proc+'-w64-mingw32'
        cc = str(tc/'bin'/triple)+'-'
        manifest = build/('voice-'+arch+'.o')
        run([cc+'windres','-i','voice.rc','-O','coff','-o',str(manifest)],check=True,env=env,cwd=build)
        prefix = '-ffile-prefix-map='+str(build)+'=DonnaVoiceKit'
        flags = '-O2 -DNDEBUG -D_WIN32_WINNT=0x0A00 -DWINVER=0x0A00 '+prefix
        if fast:flags=flags.replace('-O2','-O3')
        for src,(sub,tools) in engines.items():
            folder = build/('build-'+src+'-'+arch)
            # llama.cpp already embeds common/win-app.manifest with the UTF-8 code page.
            extra_manifest = ' '+str(manifest) if src=='whisper' else ''
            options = (['-DLLAMA_OPENSSL=OFF','-DLLAMA_BUILD_TESTS=OFF','-DLLAMA_BUILD_TOOLS=ON',
                        '-DLLAMA_BUILD_SERVER=OFF','-DLLAMA_BUILD_EXAMPLES=OFF'] if src == 'llama' else
                       ['-DWHISPER_BUILD_TESTS=OFF','-DWHISPER_BUILD_EXAMPLES=ON','-DWHISPER_BUILD_SERVER=OFF',
                        '-DWHISPER_CURL=OFF','-DWHISPER_SDL2=OFF'])
            run([str(cmake),'-S',str(build/(src+'.cpp')),'-B',str(folder),'-G','Ninja',
                 '-DCMAKE_SYSTEM_NAME=Windows','-DCMAKE_SYSTEM_PROCESSOR='+proc,
                 '-DCMAKE_C_COMPILER='+cc+'clang','-DCMAKE_CXX_COMPILER='+cc+'clang++','-DCMAKE_RC_COMPILER='+cc+'windres',
                 '-DCMAKE_FIND_ROOT_PATH='+str(tc/triple),'-DCMAKE_FIND_ROOT_PATH_MODE_PROGRAM=NEVER',
                 '-DCMAKE_FIND_ROOT_PATH_MODE_LIBRARY=ONLY','-DCMAKE_FIND_ROOT_PATH_MODE_INCLUDE=ONLY',
                 '-DCMAKE_FIND_ROOT_PATH_MODE_PACKAGE=ONLY','-DCMAKE_BUILD_TYPE=Release',
                 '-DCMAKE_EXE_LINKER_FLAGS=-static -Wl,--no-insert-timestamp -Wl,--gc-sections -s'+extra_manifest,
                 '-DCMAKE_C_FLAGS_RELEASE='+flags,'-DCMAKE_CXX_FLAGS_RELEASE='+flags,
                 '-DGGML_SSE42=ON',*['-D'+key+('=ON' if key in vector else '=OFF') for key in common],*options],env=env,check=True,cwd=build)
            run([str(cmake),'--build',str(folder),'--parallel',str(jobs),'--target',*tools],env=env,check=True,cwd=build)
            for tool in tools:
                name = tool+'.exe'
                exe = folder/'bin'/name
                headers = subprocess.check_output([str(tc/'bin/llvm-objdump'),'-p',str(exe)],text=True,env=env)
                imports = set(re.findall(r'DLL Name:\s*(\S+)',headers.lower(),re.I))
                if 'kernel32.dll' not in imports or any(d not in {'advapi32.dll','kernel32.dll','ws2_32.dll'} and not re.fullmatch(r'api-ms-win-crt-[a-z0-9-]+\.dll',d) for d in imports):
                    raise RuntimeError('Check runtime imports '+str(sorted(imports)))
                if bytes(str(build),'utf8') in exe.read_bytes():
                    raise RuntimeError('Unexpected local build path')
                if b'UTF-8</activeCodePage>' not in exe.read_bytes():
                    raise RuntimeError('Missing UTF-8 resource')
                target = ('x64/avx2' if fast else arch)+'/'+sub+'/'+name
                (dest/target).parent.mkdir(parents=True,exist_ok=True)
                shutil.copyfile(exe,dest/target)
                output[target]={'sha256':sha(exe),'imports':sorted(imports)}
    (dest/'helpers.json').write_text(json.dumps(output,sort_keys=True,indent=2)+'\n')
    shutil.copyfile(tc/'LICENSE.TXT',dest/'LLVM.txt')
    for name in ['MinGW-w64','MinGW-w64-runtime','winpthreads']:
        shutil.copyfile(tc/'x86_64-w64-mingw32/share/mingw32'/('COPYING.'+name+'.txt'),dest/(name+'.txt'))

if __name__ == '__main__':
    ap=argparse.ArgumentParser(description=__doc__)
    ap.add_argument('--cache',type=Path,default=Path.home()/'.cache/donna-desk-win-build')
    ap.add_argument('--out',type=Path,required=True)
    ap.add_argument('--jobs',type=int,default=3,choices=range(1,17))
    a=ap.parse_args()
    if sys.platform!='darwin':
        ap.error('The pinned cross compiler runs on macOS.')
    a.cache.mkdir(parents=True,exist_ok=True)
    a.out.mkdir(parents=True,exist_ok=False)
    with tempfile.TemporaryDirectory(prefix='DonnaVoiceWin-',dir='/private/tmp') as folder:
        build=Path(folder)
        unpack(a.cache.resolve(),build)
        make(build,a.out.resolve(),a.jobs)
