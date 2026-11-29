"""Build the pinned BSD HS09 experiment and LGPL NTL in a caller-owned prefix.

Requires Python >=3.12, a C++ compiler, make and GMP development headers.
No system package or service is changed. Third-party sources stay in work-dir.
"""
from __future__ import annotations
import argparse
import hashlib
import json
import os
from pathlib import Path
import signal
import subprocess
import tarfile
import urllib.request
from .hs09 import SOURCE_URL, SOURCE_SHA256, patch_source

NTL_URL='https://libntl.org/ntl-11.6.0.tar.gz'
NTL_SHA256='bc0ef9aceb075a6a0673ac8d8f47d5f8458c72fe806e4468fbd5d3daff056182'


def download(url,path,expected):
    with urllib.request.urlopen(url,timeout=45) as response:
        raw=response.read(16*1024*1024+1)
    if len(raw)>16*1024*1024 or hashlib.sha256(raw).hexdigest()!=expected:
        raise ValueError('source archive size/hash mismatch')
    path.write_bytes(raw)


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--work-dir',type=Path,required=True)
    parser.add_argument('--prefix',type=Path,required=True)
    parser.add_argument('--jobs',type=int,choices=(1,2),default=2)
    parser.add_argument('--cpu',help='Optional comma-separated Linux logical CPUs')
    args=parser.parse_args()
    work=args.work_dir.resolve();prefix=args.prefix.resolve()
    work.mkdir(parents=True,exist_ok=False);prefix.mkdir(parents=True,exist_ok=True)
    cpus={int(x) for x in args.cpu.split(',')} if args.cpu else None
    if cpus is not None and not cpus<=os.sched_getaffinity(0):
        raise ValueError('requested build CPUs not available')
    def setup():
        os.nice(19)
        if cpus: os.sched_setaffinity(0,cpus)
    def run(argv,cwd,name):
        with (work/(name+'.log')).open('wb') as stream:
            child=subprocess.Popen(argv,cwd=cwd,stdout=stream,stderr=subprocess.STDOUT,
                                   preexec_fn=setup,start_new_session=True)
            try: code=child.wait(timeout=900)
            except subprocess.TimeoutExpired:
                os.killpg(child.pid,signal.SIGKILL);child.wait();raise
        if code: raise RuntimeError(name+' failed; see its build log')
    for name,url,digest in [('hs09.tar.gz',SOURCE_URL,SOURCE_SHA256),('ntl.tar.gz',NTL_URL,NTL_SHA256)]:
        archive=work/name;download(url,archive,digest)
        with tarfile.open(archive) as tar: tar.extractall(work,filter='data')
    source=work/'rsabits/rsa.C';source.write_text(patch_source(source.read_text()))
    ntl=work/'ntl-11.6.0/src'
    run(['./configure','PREFIX='+str(prefix),'NTL_GMP_LIP=on','SHARED=off',
         'NTL_THREADS=off','NTL_THREAD_BOOST=off','CXXFLAGS=-O2'],ntl,'configure-ntl')
    run(['make','-j'+str(args.jobs)],ntl,'build-ntl')
    run(['make','install'],ntl,'install-ntl')
    binary=prefix/'rsa-fixed'
    run(['g++','-O2','-I'+str(prefix/'include'),str(source),'-L'+str(prefix/'lib'),
         '-lntl','-lgmp','-lm','-o',str(binary)],work,'build-hs09')
    receipt={'hs09SourceSha256':SOURCE_SHA256,'ntlSourceSha256':NTL_SHA256,
             'ntlVersion':'11.6.0','patchedSourceSha256':hashlib.sha256(source.read_bytes()).hexdigest(),
             'binarySha256':hashlib.sha256(binary.read_bytes()).hexdigest(),
             'hs09License':'BSD-3-Clause; upstream copyright notice retained',
             'ntlLicense':'LGPL-2.1-or-later','jobs':args.jobs,'cpu':sorted(cpus) if cpus else None}
    (work/'build-receipt.json').write_text(json.dumps(receipt,indent=2)+'\n')
    print(json.dumps(receipt))


if __name__=='__main__': main()
