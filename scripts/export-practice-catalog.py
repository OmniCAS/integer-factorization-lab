"""Export actual scoped practices and unresolved methods, never fabricate runs."""
from __future__ import annotations
import argparse
import hashlib
import json
from math import prod
from pathlib import Path


def read(path): return json.loads(path.read_text())
def digest(path): return hashlib.sha256(path.read_bytes()).hexdigest()
def pretty(value): return json.dumps(value,ensure_ascii=False,indent=2)


def external_case(id,ids,n,factors,implementation,scope,command,software,wall=None,cpu=None,parameters=None):
    if prod(map(int,factors))!=int(n): raise ValueError('external acceptance product mismatch')
    return dict(id=id,title=id,algorithmIds=ids,outputType='factorization',inputs={'n':n},
                parameters=parameters or {},seed=None,scope=scope,implementation=implementation,
                synthetic=True,referenceAnswersUsed=False,status='completed',outputs={'factors':factors},
                validation={'passed':True,'exactProduct':True,'primality':'not claimed by this export'},
                timing={'wallSeconds':wall,'cpuSeconds':cpu,'scope':'Backend acceptance run, not the original-N performance table; missing measurements remain null'},
                replayCommand=command,software=software)


def main():
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('--project',type=Path,required=True);args=p.parse_args()
    repo=Path(__file__).resolve().parents[1]; project=args.project.resolve()
    def report_digest(path):
        raw=path.read_bytes();sha=hashlib.sha256(raw).hexdigest()
        cache=project/'reference/practice-report-snapshots';cache.mkdir(parents=True,exist_ok=True)
        target=cache/(sha+'.json')
        if not target.exists(): target.write_bytes(raw)
        return sha
    coverage=read(repo/'content/implementation-coverage.json');algorithms=read(repo/'content/algorithms.json')
    names={x['id']:x['title'] for x in algorithms}
    cases=[];method_notes={};evidence=[];explorations=[];core_probes=[]
    for name in ('local-practices.json','classical-practices.json','roca-practices.json','frontier-practices.json','harvey-practices.json'):
        file=project/'reports'/name
        if not file.exists(): continue
        document=read(file)
        evidence.append({'file':name,'sha256':report_digest(file)})
        for item in document.get('cases',[]):
            if item.get('status')=='completed' and not item.get('validation',{}).get('passed'):
                raise ValueError('completed case has not passed validation: '+item['id'])
            cases.append({**item,'evidenceFile':name,'evidenceSha256':report_digest(file)})
        for item in document.get('methods',[]): method_notes[item['id']]=item
        if document.get('parameterProbe'):
            probe=document['parameterProbe']
            if digest(repo/probe['sourcePath'])!=probe['sourceSha256']:
                raise ValueError('finite-core probe source changed')
            for attempt in probe['attempts']:
                factor=attempt.get('factor')
                if factor is not None and (not 1<int(factor)<int(attempt['inputs']['n']) or int(attempt['inputs']['n'])%int(factor)):
                    raise ValueError('finite-core probe divisor mismatch')
            core_probes.append({'algorithmId':'harvey-hittmeir',**probe})
        if document.get('boundedExploration'):
            probe=document['boundedExploration']
            if digest(repo/probe['sourcePath'])!=probe['sourceSha256']:
                raise ValueError('parameter-probe source changed')
            attempts=[]
            for attempt in probe['attempts']:
                output=attempt.get('output',{});factor=output.get('factor');stats=output.get('statistics',{})
                if factor is not None and (not 1<int(factor)<int(attempt['inputs']['n']) or int(attempt['inputs']['n'])%int(factor)):
                    raise ValueError('parameter probe returned an invalid divisor')
                attempts.append({key:attempt[key] for key in ('inputs','hardWallSeconds','wallSeconds','status','returncode')})
                attempts[-1].update(factor=factor,outcome='proper-factor' if factor is not None else 'no-factor-returned',
                                    lattice={key:stats.get(key) for key in ('rows','columns','unimodular_transformation_verified','hg_norm_sufficient')})
            explorations.append({'algorithmId':'boneh-durfee','sourcePath':probe['sourcePath'],
                                 'sourceSha256':probe['sourceSha256'],'scope':probe['kind'],'attempts':attempts})
    hs_file=project/'reports/hs09-practice.json'
    if hs_file.exists():
        hs=read(hs_file)
        cases.append(dict(id=hs['caseId'],title='HS09 author implementation: five-field random-bit reconstruction',
                          algorithmIds=[hs['algorithmId']],outputType='factorization',inputs=hs['inputs'],
                          parameters=hs['parameters'],seed='1',scope=hs['scope'],implementation=hs['code'],
                          synthetic=True,referenceAnswersUsed=False,status='completed' if hs['validation']['passed'] else hs['status'],
                          outputs=hs['outputs'],validation=hs['validation'],sourceEvidence=hs['sourceEvidence'],
                          replayCommand=hs['replayCommand'],sources=hs['sources'],observedAt=hs['observedAt'],
                          timing={'wallSeconds':hs['wallSeconds'],'cpuSeconds':hs['cpuSeconds'],
                                  'scope':'C++ subprocess spawn/run/reap; excludes build, fixture creation, Python imports and independent Python mask/primality validation'},
                          software={k:hs[k] for k in ('sourceArchiveSha256','binarySha256')},
                          qualification=hs['qualification'],logSha256=hs['logSha256'],
                          evidenceFile=hs_file.name,evidenceSha256=report_digest(hs_file)))
        evidence.append({'file':hs_file.name,'sha256':report_digest(hs_file)})
    provision=read(project/'reports/backend-provisioning.json')
    evidence.append({'file':'backend-provisioning.json','sha256':report_digest(project/'reports/backend-provisioning.json')})
    for backend in provision['backends']:
        software={key:backend.get(key) for key in ('id','source_url','reported_version','commit','binary_sha256','license')}
        if backend['id']=='gmp-ecm':
            for smoke in backend['smoke_checks']:
                method='williams-p-plus-1' if smoke['mode']=='pplus1' else 'pollard-p-minus-1' if smoke['mode'].startswith('pminus1') else 'ecm'
                case=external_case('gmp-'+smoke['mode'],[method],smoke['n'],[smoke['factor'],smoke['cofactor']],
                                  ['benchmarks/worker.py'], 'GMP-ECM actual small-factor acceptance; stage '+str(smoke['found_stage']),
                                  'printf "%s\\n" "$N" | "$ECM_BIN" '+' '.join(smoke['arguments']),software,
                                  parameters={'arguments':smoke['arguments'],'stageObserved':smoke['found_stage']})
                case['exitCode']=smoke['exit_code'];case['qualification']='Original acceptance did not record wall/CPU. Actual original-N measurements are linked separately.'
                case.update(evidenceFile='backend-provisioning.json',evidenceSha256=report_digest(project/'reports/backend-provisioning.json'),
                            implementationScope='Listed owned wrapper is the available replay integration; the recorded acceptance executed the upstream CLI directly, not this wrapper')
                cases.append(case)
        if backend['id']=='cado-nfs':
            smoke=backend['smoke']
            cases.append(external_case('cado-gnfs-complete',['gnfs'],smoke['n'],smoke['known_factors'],
                         ['integrations/adapter.py'],'Actual generic NFS full pipeline on a 29-digit synthetic N; not the 432-digit default-profile rejection',
                         '"$CADO_BIN" -t 1 --client-threads 1 --slaves 1 "$N" server.address=127.0.0.1 server.whitelist=127.0.0.1 server.ssl=no "workdir=$EXPERIMENT_DIR/cado-run"',
                         software,wall=smoke['wall_seconds'],parameters={'threads':1,'stagesObserved':smoke['stages_observed']}))
            cases[-1].update(evidenceFile='backend-provisioning.json',evidenceSha256=report_digest(project/'reports/backend-provisioning.json'),
                             implementationScope='Listed owned wrapper is the available replay integration; the recorded acceptance executed the upstream CLI directly, not this wrapper')
        if backend['id']=='yafu':
            file=project/'reports/yafu-seed1-practice-raw.json'
            if file.exists():
                for smoke in read(file)['checks']:
                    case=external_case('yafu-siqs-seed1-'+str(smoke['run']),['quadratic-sieve'],smoke['n'],smoke['factors'],
                           ['integrations/adapter.py'],'Actual main SIQS, 122-bit synthetic N above the tinyqs routing threshold; two runs check actual seed handling',
                           'printf "siqs(%s)\\n" "$N" | "$YAFU_BIN" -threads 1 -siqsT 30 -seed 1',software,
                           wall=smoke['wall_seconds'],parameters={'threads':1,'seed':'1','observedSessionSeeds':smoke['observed_session_seeds'],
                                                                  'observedSiqsLcgStates':smoke['observed_siqs_lcg_states']})
                    case.update(seed='1',evidenceFile=file.name,evidenceSha256=report_digest(file),
                                implementationScope='Listed owned wrapper is the available replay integration; the recorded acceptance executed the upstream CLI directly, not this wrapper')
                    cases.append(case)
                evidence.append({'file':file.name,'sha256':report_digest(file)})
    if len({x['id'] for x in cases})!=len(cases): raise ValueError('duplicate practice id')
    valid_ids=set(names)
    for case in cases:
        if not set(case['algorithmIds'])<=valid_ids: raise ValueError('unknown algorithm in practice')
        for item in case.get('sourceEvidence',[]):
            path=repo/item['path']
            if not path.is_file() or digest(path)!=item['sha256']:
                raise ValueError('practice source changed since execution: '+item['path'])
        if case['validation'].get('passed') and case['outputs'].get('factors') and case['inputs'].get('n'):
            if prod(map(int,case['outputs']['factors']))!=int(case['inputs']['n']): raise ValueError('practice product mismatch')
    methods=[]
    for row in coverage['rows']:
        matched=[x for x in cases if row['id'] in x['algorithmIds']]
        passed=[x for x in matched if x['status']=='completed' and x['validation'].get('passed')]
        note=method_notes.get(row['id'],{})
        methods.append({'id':row['id'],'name':names[row['id']],
                        'status':'scoped-practice-verified' if passed else 'not-reproduced',
                        'caseIds':[x['id'] for x in matched],'completedCaseCount':len(passed),
                        'scope':note.get('scope',row['reason']),
                        'gap':None if passed else note.get('gap',row['reason']),
                        'remainingImplementationGap':note.get('remainingGap'),
                        'sources':note.get('sources',row['sources']),
                        'originalInputApplicability':row['applicableTo2018']})
    result={'schemaVersion':1,'id':'algorithm-practices','observedAt':'2026-11-28',
            'summary':{'methods':len(methods),'methodsWithVerifiedPractice':sum(x['completedCaseCount']>0 for x in methods),
                       'verifiedCases':sum(x['status']=='completed' and x['validation'].get('passed',False) for x in cases),
                       'notReproduced':[x['id'] for x in methods if not x['completedCaseCount']]},
            'qualification':'Scoped synthetic practices are distinct from full paper reproductions, original-N runs, and general performance rankings. Missing practices are not counted as implemented.',
            'sourceReports':evidence,'methods':methods,'cases':cases,'parameterExploration':explorations,
            'finiteCoreParameterProbes':core_probes}
    encoded=pretty(result)+'\n'
    if any(token in encoded for token in ('/Users/','/home/','file://','BEGIN PRIVATE KEY')):
        raise ValueError('private path or credential material in public practice export')
    (repo/'content/algorithm-practices.json').write_text(encoded)
    lines=['# 算法实践：代码、样例与实际结果','',
           '实测整理日期：2026-11-28。每个成功案例均实际执行，并核对输出满足其输入条件下的精确等式；原题对照仍见[2018统一实测](benchmark-2018-comparison.md)。',
           f"31种方法中，{result['summary']['methodsWithVerifiedPractice']}种已有条件明确且验证通过的执行实践，共{result['summary']['verifiedCases']}个成功案例。尚未复现的条目逐项保留缺口，不能把来源链接或成本估算计为可运行求解器。",'',
           '合成例用于验证机制和工程入口，不形成一般性能排名：平台、输入、是否包含导入/启动/验证开销各不相同。未记录的时间保留为空，不能记作零。量子模拟、受限泄露攻击、消息恢复和成熟后端分别标明范围。','',
           '## 如何复跑','',
           '标准库小例使用Python≥3.10；下列命令以3.12为例。格实践另需固定的SymPy/FLINT依赖；外部后端需按各自版本与许可准备。路径变量由调用者指向本次project目录，N取当前案例inputs.n，不传入预期因子。','',
           '```sh','python3.12 -m practices --all --seconds 5 --output "$EXPERIMENT_DIR/standard-practices.json"',
           'python3.12 -m pip install -r algorithms/coppersmith-requirements.txt',
           'python3.12 -m practices --plugin algorithms.coppersmith_practices --case coppersmith-modn --seconds 5 --json','```','',
           '[运行器与字段说明](../practices/SCHEMA.md)、[成熟后端构建](../integrations/README.md)、[完整实践JSON](../content/algorithm-practices.json)。每例以下列独立命令复跑，源码文件可在站内阅读。','',
           '| 方法 | 已验证案例数 | 实践状态 |','|---|---:|---|']
    for method in methods:
        lines.append(f"| {method['name']} | {method['completedCaseCount']} | {'已有条件化实践；见具体范围' if method['completedCaseCount'] else '未复现；见下方缺口'} |")
    by_id={x['id']:x for x in cases}
    def time_label(value): return '未记录' if value is None else f'{value:.6f}'
    for method in methods:
        lines += ['', '## '+method['id'],'',method['name'],'',method['scope'],'']
        if method['gap']: lines += ['**当前未复现。** '+method['gap'],'']
        if method['remainingImplementationGap']:
            lines += ['**完整实现仍有缺口。** '+method['remainingImplementationGap'],'']
        for id in method['caseIds']:
            case=by_id[id];timing=case.get('timing',{})
            lines += ['### '+case['title'],'',case['scope'],'',
                      f"状态：`{case['status']}`；独立验证：`{case['validation'].get('passed')}`。外层墙钟秒：`{time_label(timing.get('wallSeconds'))}`；CPU秒：`{time_label(timing.get('cpuSeconds'))}`。计时范围：{timing.get('scope','见JSON原记录')}。",'',
                      '源码：'+'、'.join('['+path+'](../'+path+')' for path in case['implementation']), '',
                      '```sh',case['replayCommand'],'```','',
                      '实际输入、参数与输出：','', '```json',pretty({key:case.get(key) for key in ('inputs','parameters','outputs','validation')}),'```','']
            if case.get('qualification'): lines += [case['qualification'],'']
            if case.get('implementationScope'): lines += ['上述源码是仓库中的复跑适配入口；本例原始验收直接调用对应上游CLI，未把适配器源码登记为当时的执行源码。','']
            if case.get('attempts'):
                lines += ['#### 各次尝试与累计成本','',
                          '| 尝试 | 状态 | 墙钟秒 | 进程树CPU秒 | 阶段 |','|---|---|---:|---:|---|']
                for attempt in case['attempts']:
                    lines.append(f"| {attempt['id']} | {attempt['status']} | {time_label(attempt['wallSeconds'])} | {time_label(attempt['cpuSeconds'])} | {attempt.get('phase','未记录')} |")
                lines += ['',f"各次墙钟区间求和`{time_label(case.get('totalAttemptWallSeconds'))}`秒，进程树CPU求和`{time_label(case.get('totalAttemptCpuSeconds'))}`秒；这不是一次完整连续总时钟，不含安装与两次间隔。成功案例上方计时只对应成功的那次尝试。",'']
        if method['sources']:
            lines += ['来源：'+'、'.join('[原始来源'+str(i+1)+']('+url+')' for i,url in enumerate(method['sources'])),'']
        for probe in explorations:
            if probe['algorithmId']!=method['id']: continue
            lines += ['### 有限参数探测（含未找到因子的结果）','',
                      '以下单独保留参数探测，不并入成功案例计数；相同算法在一个有限参数组下返回空值，不证明所有参数均失败。', '',
                      '| m / t | 格维数 | 实际返回因子 | 外层墙钟秒 | 结论 |','|---|---:|---|---:|---|']
            for attempt in probe['attempts']:
                lines.append(f"| {attempt['inputs']['m']} / {attempt['inputs']['t']} | {attempt['lattice']['rows']} | {attempt['factor']} | {attempt['wallSeconds']:.6f} | {attempt['outcome']} |")
            lines += ['', '完整N/e/X/Y、源码指纹、限时和格验证标志见实践JSON的parameterExploration。','']
        for probe in core_probes:
            if probe['algorithmId']!=method['id']: continue
            lines += ['### 核心路径的有限参数探测','',
                      '各组使用不同小输入，只为检查实际走过的路径，不作算法排名，也不额外计入成功案例数。提前返回没有被标为完成批量碰撞。','',
                      '| N | m / m0 / beta | 实际路径 | Gauss向量数 | 调用bulk | 因子 | 墙钟秒 |','|---|---|---|---:|---|---|---:|']
            for attempt in probe['attempts']:
                i=attempt['inputs']
                lines.append(f"| {i['n']} | {i['m']} / {i['m0']} / {i['beta']} | {attempt['path']} | {attempt['gaussVectors']} | {attempt['bulkCalled']} | {attempt['factor']} | {time_label(attempt['wallSeconds'])} |")
            lines += ['','完整输入、5秒硬限与源码指纹保留在JSON的finiteCoreParameterProbes。','']
    (repo/'docs/algorithm-practices.md').write_text('\n'.join(lines))
    manifest=read(repo/'content/manifest.json');entry={'id':'algorithm-practices','title':'逐算法实践：源码与真实小例',
        'path':'docs/algorithm-practices.md','observedAt':'2026-11-28','summary':'按方法列出可复跑命令、实际输入输出、验证与尚未复现的缺口。'}
    protocol={'id':'practice-protocol','title':'小例执行器与结果规范','path':'practices/SCHEMA.md','summary':'独立子进程、硬墙钟、精确输入与输出验证、状态与时间范围。'}
    manifest['reports']=[x for x in manifest['reports'] if x['id'] not in (entry['id'],protocol['id'])]+[protocol,entry]
    (repo/'content/manifest.json').write_text(pretty(manifest)+'\n')
    print(json.dumps(result['summary']))


if __name__=='__main__': main()
