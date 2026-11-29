import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const python=process.env.PYTHON||'python3';
// All fixtures and ZIP checks stay in memory. No system temp files, installs,
// spreadsheet package or alternate content source are needed by these tests.
const harness=String.raw`
import copy, importlib.util, io, json, posixpath, re, sys, zipfile
from pathlib import Path
import xml.etree.ElementTree as ET
spec=importlib.util.spec_from_file_location('algorithm_workbook',Path('scripts/export-algorithm-workbook.py'))
w=importlib.util.module_from_spec(spec);spec.loader.exec_module(w)
NS={'s':w.MAIN,'r':w.REL,'p':w.PKG,'ct':w.CT}
def decode(text):
    # Decode once: escaped literal _x0041_ must stay literal, not become A.
    return re.sub(r'_x([0-9a-fA-F]{4})_',lambda m:chr(int(m.group(1),16)),text or '')
def texts(sheet):
    return [decode(c.find('s:is/s:t',NS).text) for c in sheet.findall('.//s:c',NS)]
def archive_check(blob):
    z=zipfile.ZipFile(io.BytesIO(blob));assert z.testzip() is None
    assert len(z.namelist())==len(set(z.namelist()))
    roots={name:ET.fromstring(z.read(name)) for name in z.namelist()}
    assert '[Content_Types].xml' in roots and '_rels/.rels' in roots
    assert 'xl/styles.xml' in roots and 'docProps/core.xml' in roots and 'docProps/app.xml' in roots
    for name,element in roots.items():
        if not name.endswith('.rels'):continue
        base='' if name=='_rels/.rels' else posixpath.dirname(posixpath.dirname(name))
        ids=[]
        for relation in element:
            ids.append(relation.attrib['Id'])
            target=relation.attrib['Target']
            if relation.attrib.get('TargetMode')=='External':
                assert target.startswith(('https://','http://'))
            else:
                resolved=posixpath.normpath(posixpath.join(base,target))
                assert resolved in roots,(name,resolved)
        assert len(ids)==len(set(ids))
    for override in roots['[Content_Types].xml'].findall('ct:Override',NS):
        assert override.attrib['PartName'].lstrip('/') in roots
    book=roots['xl/workbook.xml'];registered=book.findall('s:sheets/s:sheet',NS)
    assert len(registered)==36
    names=[item.attrib['name'] for item in registered]
    assert names[0]=='总目录' and len({n.casefold() for n in names})==36
    assert all(w.utf16_length(n)<=31 and not re.search(r'[\[\]:*?/\\]',n) and not n.startswith("'") and not n.endswith("'") for n in names)
    assert len({item.attrib['sheetId'] for item in registered})==36
    relations={r.attrib['Id']:r.attrib for r in roots['xl/_rels/workbook.xml.rels']}
    worksheets=[]
    for i,item in enumerate(registered,1):
        relation=relations[item.attrib['{'+w.REL+'}id']]
        sheet=roots[posixpath.normpath(posixpath.join('xl',relation['Target']))]
        worksheets.append(sheet)
        cells=sheet.findall('.//s:c',NS)
        assert cells and all(c.attrib['t']=='inlineStr' for c in cells)
        assert not sheet.findall('.//s:f',NS)
        assert all(c.find('s:is/s:t',NS).attrib.get('{'+w.XML+'}space')=='preserve' for c in cells)
        assert all(w.utf16_length(t)<=32767 for t in texts(sheet))
        view=sheet.find('s:sheetViews/s:sheetView',NS)
        assert view.attrib['showGridLines']=='0'
        pane=view.find('s:pane',NS);assert pane.attrib['state']=='frozen'
        assert pane.attrib['topLeftCell']==('A6' if i==1 else 'A4')
        assert len(sheet.findall('s:cols/s:col',NS))==6
        setup=sheet.find('s:pageSetup',NS)
        assert setup.attrib['orientation']=='landscape' and setup.attrib['fitToWidth']=='1'
        assert all(float(row.attrib['ht'])<=409.5 for row in sheet.findall('s:sheetData/s:row',NS))
        assert sheet.find('s:mergeCells',NS) is not None
        relname='xl/worksheets/_rels/sheet%d.xml.rels'%i
        external={r.attrib['Id']:r.attrib for r in roots.get(relname,[])}
        for link in sheet.findall('s:hyperlinks/s:hyperlink',NS):
            if 'location' in link.attrib:
                target=link.attrib['location'];assert target.endswith("'!A1")
                assert target[1:-4].replace("''","'") in names,target
            else:assert link.attrib['{'+w.REL+'}id'] in external
    assert len(book.findall('s:definedNames/s:definedName',NS))==36
    styles=roots['xl/styles.xml'];assert int(styles.find('s:cellXfs',NS).attrib['count'])==9
    assert styles.find("s:fills/s:fill/s:patternFill/s:fgColor[@rgb='FF173F35']",NS) is not None
    assert all(x.find('s:alignment',NS).attrib['wrapText']=='1' for x in styles.findall('s:cellXfs/s:xf',NS))
    return z,roots,worksheets,names
def fixture():
    guides=[];metadata={};methods={};cases={};coverage={}
    for i in range(35):
        identifier='method-%02d'%i
        g={'id':identifier,'title':"重复长标题'_[]:*?/\\"+'数学算法😀'*8,'chapter':'第一章 · 算术','kind':'素性判断' if i>=31 else '整数分解',
           'intuition':'=HYPERLINK("https://example.org","文本而非公式")\n  保留空白  ',
           'math':[{'label':'精确关系','formula':'+SUM(1,2)\nN='+('9'*432)+'\n_x0041_\r保留回车','explanation':'纯文本公式：N=pq。'}],
           'steps':[{'title':'步骤标题','body':'-1 与 @command 都必须是字符串。'}],
           'example':{'input':'N=15','walkthrough':['输入不是已知因子','验证整除'],'result':'3 × 5','verification':'3*5=15'},
           'correctness':'精确等式回验。','complexityNote':'成本以输入位数为尺度。','pitfalls':['只是受限机制。'],
           'relatedIds':['method-%02d'%((i+1)%35)],'sourceUrls':['https://example.org/paper?x=1&y=2'],'reviewedAt':'2026-11-28'}
        guides.append(g)
        metadata[identifier]={'id':identifier,'maturity':'理论与实现分开','implementation':None,'implementationScope':'没有完整渐近求解器。',
                             'inputConditions':'公开整数与指定条件','checkedAt':'2026-11-26'}
        if i==0:
            coverage[identifier]={'implementationLabel':'有限核心 · 小例已验','reason':'完整外层尚未实现。','routes':[{'path':'algorithms/harvey_hittmeir_core.py'}]}
            methods[identifier]={'status':'scoped-practice-verified','completedCaseCount':1,'scope':'仅合成小例','caseIds':['message-example'],
                                 'remainingImplementationGap':'未实现完整外层。'}
            cases['message-example']={'id':'message-example','title':'恢复消息而非因子','algorithmIds':[identifier],'outputType':'message',
                                      'scope':'无需分解的消息恢复','validation':{'factorizationComplete':False}}
        elif i==1:
            methods[identifier]={'status':'not-reproduced','completedCaseCount':0,'scope':'理论声明','gap':'未发布实现与权重。','caseIds':[]}
        if i>=31:
            metadata[identifier].update({'_primality':True,'name':'素性方法','guarantee':'证书/完成条件','mechanism':'完整执行后判定','limit':'可能未完成'})
    return {'guides':guides,'metadata':metadata,'methods':methods,'cases':cases,'coverage':coverage,'practiceQualification':'受限实践'}
`;
function run(code){
 const p=spawnSync(python,['-c',harness+'\n'+code],{cwd:root,encoding:'utf8',maxBuffer:8*1024*1024});
 assert.equal(p.status,0,`${p.error?.message||''}\n${p.stderr}\n${p.stdout}`);
 return p.stdout.trim();
}

test('XLSX standard OOXML package, 36 sheets, navigation, formatting and freeze panes',()=>{
 run(String.raw`
c=fixture();blob=w.workbook_bytes(c);z,roots,sheets,names=archive_check(blob)
toc=sheets[0];assert len(toc.findall('s:hyperlinks/s:hyperlink',NS))==35
for sheet in sheets[1:]:
    assert any(x.attrib.get('location')=="'总目录'!A1" for x in sheet.findall('s:hyperlinks/s:hyperlink',NS))
    assert '#/experiment' not in ''.join(texts(sheet))
assert any('#/lab' in ''.join(texts(sheet)) for sheet in sheets[1:])
edge=w.sheet_names([{'id':'edge','title':'x'*27+"'tail"}])[0]
assert not edge.endswith("'") and w.utf16_length(edge)<=31
assert all(i.date_time==(1980,1,1,0,0,0) for i in z.infolist())
print('OOXML and navigation passed')
`);
});

test('guide text is exact, long integers and formula-like values remain inline strings',()=>{
 run(String.raw`
c=fixture();c['guides'][0]['correctness']='保留长文本。'*9000
z,roots,sheets,names=archive_check(w.workbook_bytes(c))
for guide,sheet in zip(c['guides'],sheets[1:]):
    joined=''.join(texts(sheet))
    bodies=''.join(decode(cell.find('s:is/s:t',NS).text) for cell in sheet.findall('.//s:c',NS) if cell.attrib['r'].startswith('B'))
    def leaves(value):
        if isinstance(value,dict):
            for item in value.values():yield from leaves(item)
        elif isinstance(value,list):
            for item in value:yield from leaves(item)
        elif isinstance(value,str):yield value
    for source in leaves(guide):assert source in joined or source in bodies,(guide['id'],source[:80])
assert '_x005F_x0041_' in z.read('xl/worksheets/sheet2.xml').decode()
assert '否；完成案例不等于完成分解' in ''.join(texts(sheets[1]))
assert '未发布实现与权重。' in ''.join(texts(sheets[2]))
assert '未实现完整外层。' in ''.join(texts(sheets[1]))
assert not any(b'/Users/' in z.read(n) or b'/home/' in z.read(n) for n in z.namelist())
print('Exact source and text-only safety passed')
`);
});

test('workbook bytes are deterministic and website hyperlinks require an explicit base URL',()=>{
 run(String.raw`
c=fixture();first=w.workbook_bytes(c);assert first==w.workbook_bytes(c)
z,roots,sheets,names=archive_check(first)
default_urls=[r.attrib['Target'] for name,element in roots.items() if name.endswith('.rels') for r in element if r.attrib.get('TargetMode')=='External']
assert all('/#/algorithm/' not in u for u in default_urls)
z,roots,sheets,names=archive_check(w.workbook_bytes(c,'https://example.org/lab/'))
urls=[r.attrib['Target'] for name,element in roots.items() if name.endswith('.rels') for r in element if r.attrib.get('TargetMode')=='External']
assert sum(u.startswith('https://example.org/lab/#/algorithm/') for u in urls)==35
for bad in ['javascript:alert(1)','file:///private/source','https://user:password@example.org/','https://example.org/#bad']:
    try:w.workbook_bytes(c,bad)
    except ValueError:pass
    else:raise AssertionError('unsafe base URL accepted')
for bad in ['/Users/private/research','/home/private/research','bad'+chr(0)+'text']:
    d=copy.deepcopy(c);d['guides'][0]['intuition']=bad
    try:w.workbook_bytes(d)
    except ValueError:pass
    else:raise AssertionError('private/invalid text accepted')
print('Determinism and link boundary passed')
`);
});

test('guide schema rejects incomplete coverage and broken related IDs',()=>{
 run(String.raw`
c=fixture();w.normalize_guides(c['guides'][:31],31,'fixture')
for bad in [[],c['guides'][:30]]:
    try:w.normalize_guides(bad,31,'fixture')
    except ValueError:pass
    else:raise AssertionError('incomplete catalog accepted')
d=copy.deepcopy(c);del d['guides'][0]['example']['verification']
try:w.normalize_guides(d['guides'][:31],31,'fixture')
except ValueError:pass
else:raise AssertionError('incomplete example accepted')
try:w.repository_link('../private/source')
except ValueError:pass
else:raise AssertionError('private relative path accepted')
d=copy.deepcopy(c);d['guides'][0]['relatedIds']=['nonexistent']
try:w.workbook_bytes(d)
except ValueError:pass
else:raise AssertionError('unknown related guide accepted')
print('Schema boundaries passed')
`);
});

const guidesReady=['algorithm-guides.json','primality-guides.json'].every(name=>fs.existsSync(path.join(root,'content',name)));
test('real shared catalogs provide exactly 31+4 guide sheets and preserve implementation/practice qualifications',{skip:!guidesReady},()=>{
 run(String.raw`
c=w.load_catalog(Path('content'));assert len(c['guides'])==35
z,roots,sheets,names=archive_check(w.workbook_bytes(c))
assert len(c['methods'])==31
for guide,sheet in zip(c['guides'],sheets[1:]):
    joined=''.join(texts(sheet));identifier=guide['id']
    for key in ['title','intuition','correctness','complexityNote','reviewedAt']:assert guide[key] in joined
    for key in ['scope','gap','remainingImplementationGap']:
        value=c['methods'].get(identifier,{}).get(key)
        if value:assert value in joined
    for key in ['guarantee','limit','mechanism']:
        value=c['metadata'][identifier].get(key)
        if value and c['metadata'][identifier].get('_primality'):assert value in joined
    assert '#/algorithm/'+identifier in joined
assert set(g['id'] for g in c['guides'])==set(c['metadata'])
print('Shared 35-guide workbook passed')
`);
});
