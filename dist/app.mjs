import { compareCatalogs, reportCsv, LIMITS } from './locale.mjs';
const $ = id => document.getElementById(id);
const words = {
 en:{eyebrow:'LOCALIZATION WORKBENCH',title:'Translations, in sync.',intro:'Compare two JSON language catalogs before you ship. Find gaps and broken placeholders without uploading your files.',workspace:'Compare catalogs',private:'Browser-local · no network requests for your data',sample:'Load example',source:'Reference JSON',target:'Translation JSON',upload:'Open file',compare:'Compare files',swap:'Swap',clear:'Clear',results:'Comparison report',export:'Export JSON',csv:'Export CSV',findings:'Findings',filter:'Filter findings',all:'All findings',missing:'Missing',extra:'Extra',blank:'Blank',placeholder:'Placeholder',limits:'Supports nested JSON objects with string values and simple {name} or {{name}} placeholders. Does not verify translation quality or ICU message syntax.',contribute:'Contribute or report a bug',coverage:'Coverage',matched:'Matched keys',sourceKeys:'Reference keys',total:'Findings',initial:'Paste two catalogs or load an example to begin.',changed:'Inputs changed. Compare again to refresh results.',complete:'Comparison complete.',none:'No findings in this filter.',error:'Could not compare:',fileError:'Could not open file:',missingTokens:'Missing tokens',extraTokens:'Unexpected tokens',limited:'Showing the first 500 findings; export for the complete report.'},
 ar:{eyebrow:'مساحة عمل الترجمة',title:'ترجماتك، بتناسق كامل.',intro:'قارن ملفي ترجمة JSON قبل النشر. اكتشف المفاتيح الناقصة والمتغيرات غير المتطابقة دون رفع ملفاتك.',workspace:'مقارنة ملفات الترجمة',private:'محلي داخل المتصفح · لا تُرسل بياناتك عبر الشبكة',sample:'تحميل مثال',source:'ملف المصدر JSON',target:'ملف الترجمة JSON',upload:'فتح ملف',compare:'قارن الملفات',swap:'تبديل',clear:'مسح',results:'تقرير المقارنة',export:'تصدير JSON',csv:'تصدير CSV',findings:'الملاحظات',filter:'تصفية الملاحظات',all:'كل الملاحظات',missing:'مفقود',extra:'زائد',blank:'فارغ',placeholder:'متغير',limits:'يدعم كائنات JSON المتداخلة ذات القيم النصية ومتغيرات {name} أو {{name}} البسيطة. لا يتحقق من جودة الترجمة أو صيغة ICU.',contribute:'ساهم أو أبلغ عن مشكلة',coverage:'نسبة التطابق',matched:'مفاتيح سليمة',sourceKeys:'مفاتيح المصدر',total:'الملاحظات',initial:'ألصق ملفي ترجمة أو حمّل المثال للبدء.',changed:'تغيّرت البيانات. أعد المقارنة لتحديث النتائج.',complete:'اكتملت المقارنة.',none:'لا توجد ملاحظات ضمن هذا التصنيف.',error:'تعذرت المقارنة:',fileError:'تعذر فتح الملف:',missingTokens:'متغيرات مفقودة',extraTokens:'متغيرات زائدة',limited:'يعرض أول 500 ملاحظة؛ صدّر التقرير لعرضها جميعاً.'}
};
const examples = [
 {nav:{home:'Home',settings:'Settings',logout:'Sign out'},welcome:'Hello {name}!',cart:'You have {{count}} items',empty:'No results found'},
 {nav:{home:'الرئيسية',settings:'الإعدادات'},welcome:'مرحباً {user}!',cart:'لديك {{count}} عناصر',empty:'',legacy:'قديم'}
];
let language='en', report=null, statusKey='initial', errorDetail='', errorKind=false;
const t=k=>words[language][k];
function status(key, detail='', isError=false){statusKey=key;errorDetail=detail;errorKind=isError;$('status').textContent=t(key)+(detail?' '+detail:'');$('status').classList.toggle('error',isError);}
function make(tag, className, content){const el=document.createElement(tag);if(className)el.className=className;if(content!==undefined)el.textContent=content;return el;}
const csv=make('button','',t('csv'));
csv.type='button';
csv.dataset.i18n='csv';
$('export').after(csv);
function render(){
 $('metrics').replaceChildren();
 const data=[['coverage',report?.coverage==null?'—':report.coverage+'%'],['matched',report?.matched??'—'],['sourceKeys',report?.sourceKeys??'—'],['total',report?.findings.length??'—']];
 for(const [k,v] of data){const cell=make('div','metric');cell.append(make('strong','',v),make('span','',t(k)));$('metrics').append(cell);}
 $('findings').replaceChildren();$('export').disabled=csv.disabled=!report;
 const filtered=report?.findings.filter(f=>$('filter').value==='all'||f.kind===$('filter').value)??[];
 if(!filtered.length){$('findings').append(make('li','empty',t(report?'none':'initial')));return;}
 for(const f of filtered.slice(0,500)){const li=make('li','finding'), body=make('div');body.append(make('bdi','key',f.key));if(f.kind==='placeholder'){const detail=[];if(f.missing.length)detail.push(t('missingTokens')+': '+f.missing.join(', '));if(f.extra.length)detail.push(t('extraTokens')+': '+f.extra.join(', '));body.append(make('bdi','detail',detail.join(' · ')));}li.append(make('span','tag '+f.kind,t(f.kind)),body);$('findings').append(li);}
 if(filtered.length>500)$('findings').append(make('li','empty',t('limited')));
}
function invalidate(key='changed'){report=null;status(key);render();}
function compare(){try{report=compareCatalogs($('source').value,$('target').value);status('complete');}catch(e){report=null;status('error',e.message,true);}render();}
function sample(){for(const [i,id] of ['source','target'].entries())$(id).value=JSON.stringify(examples[i],null,2);$('filter').value='all';compare();}
for(const id of ['source','target']){
 $(id).addEventListener('input',()=>invalidate());
 $(id+'-file').addEventListener('change',async e=>{const f=e.target.files[0];if(!f)return;const old=$(id).value;try{if(f.size>LIMITS.characters)throw new Error('File exceeds 1 MiB.');const text=await f.text();if($(id).value!==old)return;$(id).value=text;invalidate();}catch(err){status('fileError',err.message,true);}finally{e.target.value='';}});
}
$('compare').addEventListener('click',compare);$('sample').addEventListener('click',sample);$('swap').addEventListener('click',()=>{[$('source').value,$('target').value]=[$('target').value,$('source').value];invalidate();});$('clear').addEventListener('click',()=>{$('source').value='';$('target').value='';invalidate('initial');});$('filter').addEventListener('change',render);
function download(content,type,filename){
 const url=URL.createObjectURL(new Blob([content],{type}));
 const a=make('a','');a.href=url;a.download=filename;a.click();
 setTimeout(()=>URL.revokeObjectURL(url),1000);
}
$('export').addEventListener('click',()=>{if(report)download(JSON.stringify(report,null,2),'application/json','locale-report.json');});
csv.addEventListener('click',()=>{if(report)download(reportCsv(report),'text/csv;charset=utf-8','locale-report.csv');});
$('language').addEventListener('click',()=>{language=language==='en'?'ar':'en';document.documentElement.lang=language;document.documentElement.dir=language==='ar'?'rtl':'ltr';$('language').textContent=language==='en'?'العربية':'English';document.querySelectorAll('[data-i18n]').forEach(el=>{el.textContent=t(el.dataset.i18n);});for(const id of ['source','target'])$(id).setAttribute('aria-label',t(id));status(statusKey,errorDetail,errorKind);render();});
sample();
