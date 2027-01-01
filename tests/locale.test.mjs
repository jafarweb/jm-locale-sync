import test from 'node:test';
import assert from 'node:assert/strict';
import { parseCatalog, compareCatalogs, reportCsv, placeholders } from '../dist/locale.mjs';
import { spawnSync } from 'node:child_process';
const compare=(a,b)=>compareCatalogs(JSON.stringify(a),JSON.stringify(b));
test('nested keys use collision-free JSON pointer paths',()=>assert.deepEqual([...parseCatalog('{"a/b":{"~x":"1"},"a":{"b":"2"},"a.b":"3","":"4"}').keys()],['/a~1b/~0x','/a/b','/a.b','/']));
test('duplicate key rejected after escape decoding',()=>assert.throws(()=>parseCatalog('{"a":"x","\\u0061":"y"}'),/Duplicate/));
test('same key allowed under independent namespaces',()=>assert.equal(parseCatalog('{"a":{"x":"1"},"b":{"x":"2"}}').size,2));
test('invalid JSON rejected',()=>{for(const x of ['{','{"a":"x",}','{} {}','{"a":"\\q"}','{"a":"x" "b":"y"}','[]','{"a":2}','{"a":null}','{"a":[]}','{"a":"\n"}'])assert.throws(()=>parseCatalog(x),x);});
test('escaped strings, BOM and whitespace',()=>assert.equal(parseCatalog('\ufeff  {"a":"line\\nquote\\""} \n').get('/a'),'line\nquote"'));
test('prototype-like names remain ordinary paths',()=>assert.deepEqual([...parseCatalog('{"__proto__":{"constructor":"ok"}}')],[['/__proto__/constructor','ok']]));
test('missing extra and blank keys are distinct',()=>{const r=compare({a:'A',b:'B',c:'C',d:''},{a:'AA',b:'  ',d:'',e:'E'});assert.deepEqual(r.counts,{missing:1,extra:1,blank:1,placeholder:0});assert.equal(r.coverage,50);});
test('same placeholders reordered and repeated are okay',()=>assert.equal(compare({a:'{one} {{two}}'},{a:'{{two}} {one} {one}'}).findings.length,0));
test('changed name and delimiter reported',()=>{const r=compare({a:'{one} {{two}}'},{a:'{{one}} {three}'});assert.deepEqual(r.findings,[{kind:'placeholder',key:'/a',missing:['{one}','{{two}}'].sort(),extra:['{{one}}','{three}'].sort()}]);});
test('triple braces not recognized',()=>assert.deepEqual(placeholders('{{{x}}}'),[]));
test('empty catalogs have no numeric coverage',()=>assert.equal(compare({},{}).coverage,null));
test('input length and depth are bounded',()=>{assert.throws(()=>parseCatalog(' '.repeat(1048577)),/at most/);assert.throws(()=>parseCatalog('{"a":'.repeat(50)+'"x"'+'}'.repeat(50)),/depth/);});
test('entry limit is bounded',()=>assert.throws(()=>parseCatalog(JSON.stringify(Object.fromEntries(Array.from({length:20001},(_,i)=>[i,'x'])))),/entry count/));
test('report excludes translation values',()=>assert.ok(!JSON.stringify(compare({a:'SENSITIVE_VALUE'},{a:'private'})).includes('SENSITIVE_VALUE')));
test('CLI example returns correct results and CI status',()=>{const p=spawnSync(process.execPath,['cli.mjs','examples/en.json','examples/ar.json','--json','--fail-on-findings'],{encoding:'utf8'});assert.equal(p.status,1);const r=JSON.parse(p.stdout);assert.equal(r.sourceKeys,6);assert.equal(r.matched,3);assert.equal(r.findings.length,4);});
test('CLI input error returns 2',()=>assert.equal(spawnSync(process.execPath,['cli.mjs','does-not-exist.json','examples/ar.json']).status,2));
const source={files:{
  zero:'No files',one:'One file',two:'Two files',
  few:'{count} files in Drive X for {user}',many:'{count} files',other:'{count} files'
}};
const arabic={files:{
  zero:'لا ملفات',one:'ملف واحد',two:'ملفان',
  few:'لدى {user} عدد {count} ملفات في Drive X',many:'{count} ملفًا',other:'{count} ملف'
}};
test('Arabic plural keys match with reordered placeholders in mixed-direction text',()=>{
  const r=compare(source,arabic);
  assert.equal(r.matched,6);
  assert.deepEqual(r.findings,[]);
});
test('missing Arabic plural form and renamed placeholder have separate paths',()=>{
  const {two,...files}=arabic.files;
  files.few=files.few.replace('{user}','{owner}');
  const r=compare(source,{files});
  assert.equal(r.matched,4);
  assert.deepEqual(r.findings,[
    {kind:'missing',key:'/files/two'},
    {kind:'placeholder',key:'/files/few',missing:['{user}'],extra:['{owner}']}
  ]);
});
test('CSV quotes multiline keys and exports only findings and tokens',()=>{
  const report=compare({'a,"b"\nc':'Hello {name}'},{'a,"b"\nc':'Hi {user}'});
  assert.equal(reportCsv(report),'kind,key,missing,extra\r\n"placeholder","/a,""b""\nc","{name}","{user}"\r\n');
});
test('CSV neutralizes formula prefixes without changing the JSON report',()=>{
  for(const key of ['=1+1','+1','-1','@SUM(A1)','\ttext','\rtext','\ntext','  =1']){
    const report={findings:[{kind:'missing',key}]};
    assert.equal(reportCsv(report),`kind,key,missing,extra\r\n"missing","'${key}","",""\r\n`);
    assert.equal(report.findings[0].key,key);
  }
});
