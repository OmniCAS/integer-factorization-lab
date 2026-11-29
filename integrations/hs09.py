"""Replay the authors' HS09 RSA bit-reconstruction experiment, with fixed input.

The upstream BSD-3-Clause source is installed separately; it is not relicensed
under this repository's MIT license. The patch only controls RNG seeding,
exports the public mask, and checks terminal candidates by multiplication.
"""
from __future__ import annotations

import argparse
from datetime import datetime, timezone
import hashlib
import json
import math
import os
from pathlib import Path
import re
import resource
import signal
import subprocess
import time

SOURCE_URL = 'https://hovav.net/ucsd/dist/rsabits-1.0.tar.gz'
SOURCE_SHA256 = 'ff2e0ace12856611d9892fad796b7c0e8a8258c8bb28beb07ca744f479a7361d'


def patch_source(source):
    text = source.replace('\r\n', '\n')
    if text.count('if (soln.key.p == key.p)') != 2:
        raise ValueError('unexpected upstream terminal validation')
    text = text.replace('if (soln.key.p == key.p)',
                        'if (soln.key.p > 1 && soln.key.p < pub.N && pub.N % soln.key.p == 0)')
    text = text.replace('found = 1;\n          break;',
                        'found = 1;\n          cout << "verified_factor: " << soln.key.p << endl;\n          break;')
    if text.count('verified_factor:') != 2:
        raise ValueError('unexpected upstream candidate output')
    text = text.replace('if (do_seed)\n    seed();',
                        'if (do_seed)\n    seed();\n  else\n    SetSeed(to_ZZ(1));')
    marker = 'degrade_rsa_key(mask, key, delta);'
    if text.count(marker) != 1:
        raise ValueError('unexpected upstream mask generation')
    text = text.replace(marker, marker + '\n' + '\n'.join(
        '  cout << "leak_mask_' + field + ': " << mask.' + field + ' << endl;'
        for field in ('p', 'q', 'd', 'dp1', 'dq1')))
    return text


def fixture():
    # Public synthetic fixture. These values never enter the original-N runs.
    p = (1 << 127) - 1
    q = (1 << 128) - 159
    e = 17
    d = pow(e, -1, (p - 1) * (q - 1))
    return {'bits': 256, 'n': p*q, 'e': e, 'p': p, 'q': q,
            'd': d, 'dp1': d % (p-1), 'dq1': d % (q-1)}


def replay(binary, directory, seconds=10, cpu=None):
    if not math.isfinite(seconds) or seconds <= 0 or seconds > 60:
        raise ValueError('seconds must be in (0, 60]')
    binary = Path(binary).resolve()
    directory = Path(directory).resolve()
    directory.mkdir(parents=True, exist_ok=False)
    data = fixture()
    key = directory / 'synthetic-key.txt'
    key.write_text('\n'.join(str(data[k]) for k in ('bits','n','e','p','q','d','dp1','dq1'))+'\n')
    command = [str(binary), '-e', str(data['e']), '-i', str(key), '-f', '0.5', '-s', '-w', '100000', '-t', '-v']
    def limits():
        resource.setrlimit(resource.RLIMIT_AS, (4*1024**3, 4*1024**3))
        os.nice(19)
        if cpu is not None:
            os.sched_setaffinity(0, {cpu})
    started = time.monotonic()
    before = resource.getrusage(resource.RUSAGE_CHILDREN)
    with (directory/'stdout.log').open('wb') as out, (directory/'stderr.log').open('wb') as err:
        process = subprocess.Popen(command, stdin=subprocess.DEVNULL, stdout=out, stderr=err,
                                   start_new_session=True, preexec_fn=limits)
        status = 'returned'
        try:
            code = process.wait(timeout=seconds)
        except subprocess.TimeoutExpired:
            status = 'timeout'
            os.killpg(process.pid, signal.SIGKILL)
            code = process.wait()
    wall = time.monotonic() - started
    after = resource.getrusage(resource.RUSAGE_CHILDREN)
    stdout = (directory/'stdout.log').read_text(errors='replace')
    found = [int(x) for x in re.findall(r'^verified_factor: ([0-9]+)$', stdout, re.M)]
    masks = {k:int(v) for k,v in re.findall(r'^leak_mask_(\w+): ([0-9]+)$', stdout, re.M)}
    valid = code == 0 and any(1 < p < data['n'] and data['n']%p == 0 for p in found)
    known_bits_match = False
    prime_check = None
    if valid:
        recovered_p, recovered_q = found[0], data['n']//found[0]
        recovered_d = pow(data['e'], -1, (recovered_p-1)*(recovered_q-1))
        recovered = {'p':recovered_p, 'q':recovered_q, 'd':recovered_d,
                     'dp1':recovered_d%(recovered_p-1), 'dq1':recovered_d%(recovered_q-1)}
        known_bits_match = len(masks)==5 and all(recovered[k]&mask==data[k]&mask for k,mask in masks.items())
        try:
            from flint import fmpz
            prime_check = bool(fmpz(recovered_p).is_prime() and fmpz(recovered_q).is_prime())
        except ImportError:
            pass
        valid = valid and known_bits_match
    if status == 'returned' and not valid:
        status = 'upstream_error'
    result = {
        'schemaVersion':1,'algorithmId':'random-private-bits','caseId':'hs09-authors-mask-half',
        'observedAt':datetime.now(timezone.utc).isoformat(),
        'scope':'Author HS09 five-field reconstruction, synthetic damaged key; 50% mask, not a test of the 27% threshold',
        'implementation':'Author C++/NTL source with terminal product-check, mask-output and deterministic-seed patch',
        'sources':['https://hovav.net/ucsd/papers/hs09.html', SOURCE_URL],
        'sourceArchiveSha256':SOURCE_SHA256,'binarySha256':hashlib.sha256(binary.read_bytes()).hexdigest(),
        'code':['integrations/hs09.py'],
        'sourceEvidence':[{'path':'integrations/hs09.py','sha256':hashlib.sha256(Path(__file__).read_bytes()).hexdigest()}],
        'replayCommand':'python3.12 -m integrations.hs09 --binary "$HS09_PREFIX/rsa-fixed" --work-dir "$EXPERIMENT_DIR/hs09-run" --cpu 3 --seconds 10 --output "$EXPERIMENT_DIR/hs09.json"',
        'inputs':{'n':str(data['n']),'e':str(data['e']),
                  'leaks':{k:{'mask':str(mask),'value':str(data[k]&mask)} for k,mask in masks.items()}},
        'fixtureTruth':{k:str(v) for k,v in data.items()},
        'parameters':{'knownFraction':0.5,'ntlSeed':'1','panicWidth':100000,'memoryMiB':4096,'cpu':cpu,'seconds':seconds},
        'status':status,'exitCode':code,'wallSeconds':wall,
        'cpuSeconds':after.ru_utime+after.ru_stime-before.ru_utime-before.ru_stime,
        'outputs':{'factors':[str(found[0]), str(data['n']//found[0])] if valid else []},
        'validation':{'passed':valid,'exactProduct':valid,'knownBitsMatch':known_bits_match,
                      'rigorousPrimeCheck':prime_check,'leakFields':sorted(masks),
                      'knownBitCount':sum(mask.bit_count() for mask in masks.values()),
                      'privateFieldBitCount':sum(data[k].bit_length() for k in ('p','q','d','dp1','dq1')),
                      'terminalSelectionUses':'candidate p divides public N; not equality with the hidden fixture p'},
        'logSha256':{name:hashlib.sha256((directory/name).read_bytes()).hexdigest() for name in ('stdout.log','stderr.log')},
        'qualification':'Full fixture is available only to generate masked test input and validate. Only masked bits constrain search. No runtime/security-threshold extrapolation.'}
    (directory/'result.json').write_text(json.dumps(result,indent=2)+'\n')
    return result


def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('--patch-source',type=Path)
    p.add_argument('--binary',type=Path)
    p.add_argument('--work-dir',type=Path)
    p.add_argument('--seconds',type=float,default=10)
    p.add_argument('--cpu',type=int)
    p.add_argument('--output',type=Path)
    args=p.parse_args()
    if args.patch_source:
        raw=args.patch_source.read_text()
        args.patch_source.write_text(patch_source(raw))
        return
    if not args.binary or not args.work_dir:
        p.error('--binary and --work-dir are required')
    result=replay(args.binary,args.work_dir,args.seconds,args.cpu)
    if args.output: args.output.write_text(json.dumps(result,indent=2)+'\n')
    else: print(json.dumps(result,indent=2))


if __name__=='__main__': main()
