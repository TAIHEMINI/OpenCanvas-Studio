/* A production plan belongs to its analysis group and travels with canvas revisions. */
let productionGroupId = '', productionTab = 'design';
const productionPreview = new WeakMap();
const productionStatuses = ['待办','制作中','待审','完成'];
const productionCopy = {
  concept:['设计概念', (title, words) => `《${title}》从${words[0] || '核心意象'}出发，将${words[1] || '造型特征'}转化为视觉符号，通过${words[2] || '色彩与材质'}建立系列识别。`],
  story:['角色故事', (title, words) => `《${title}》的角色原型是${words[0] || '【原型】'}，最容易认出的特征是${words[1] || '【造型特征】'}。当【场景】发生时，它会【独特动作】。`],
  identity:['标志释义',(title, words) => `${title}以${words[0] || '品牌原型'}为母形，提取${words[1] || '轮廓与负形'}，将${words[2] || '识别特征'}延展到标志、包装与空间应用。`],
  process:['过程说明',(_, words) => `从${words[0] || '原型'}采集到轮廓提炼，再到${words[1] || '细节'}的多轮调整，依次展示草图、过程稿和定稿。`],
};
function productionSeed(group,board=BOARD) {
  const notes = board.nodes.filter(n=>n.archiveId===group.id && n.analysisTopic);
  const terms = new Map(), tasks = [], anchors=new Set(), motifs=new Set();
  const segmenter = typeof Intl.Segmenter==='function' ? new Intl.Segmenter('zh-CN',{granularity:'word'}) : null;
  const skip = /^(先从|官方|真实|特征|元素|辨认|提炼|仍要|涉及|保留|必须|锁住|设计|通过|需要|包括|说明|形象|作品|制作|不得|至少|可以|内容|要求|展示|部分|品牌|进行|建议|明确|主要|作为|参赛|创作|完整|以及|过程|提交|其他|使用|应用|不少于|体现|不同|必须|相关|注意|符合|文件|保持|以上|提供|禁止|方式|根据|基础|阶段|表现|独立|结合|单独|活动|本次|标准|名称|方向|统一|数量|不能|一个|原创|设计师|评审|评分)$/;
  for (const n of notes) {
    const [facts,advice] = n.text.split('**原文依据**')[0].split('**制作建议**');
    const lines = facts.split('\n').map(s=>s.replace(/^-\s*/,'').trim()).filter(Boolean);
    if (['方向','必交','加分','评分'].includes(n.analysisTopic)) {
      const raw = lines.join(' ').replace(/(?:避免|避开|禁用|不得|不可|禁止|不建议)[^。；\n]*/g,'');
      if(n.analysisTopic==='方向'){
        for(const m of (n.title+' '+raw).matchAll(/(?:认出是|原料[“「]?|从真实|围绕|以[“「])([\u4e00-\u9fffA-Za-z]{2,8}?)(?:提炼|[”」]|为|作为|的|[ ，。]|$)/g)) anchors.add(m[1]);
        for(const m of n.text.split('**原文依据**').pop().matchAll(/[“「《]([^“”「」《》\n，。]{2,8})[”」》]/g)) anchors.add(m[1]);
      }
      for(const m of raw.matchAll(/拟人化|几何化|符号化|轮廓|剪影|肌理|层叠|亲和|潮酷|治愈|国潮|萌趣|年轻化|佐餐|三视图|表情包|包装|陈列|插画|标志|字体|色彩|材质|纹样|图腾|水墨|渐变|留白/g))motifs.add(m[0]);
      const words = segmenter ? Array.from(segmenter.segment(raw),v=>v.segment) : raw.match(/[\u4e00-\u9fff]{2,5}/g)||[];
      for (const word of words) if (/^[\u4e00-\u9fffA-Za-z]{2,9}$/.test(word) && !skip.test(word))
        terms.set(word,(terms.get(word)||0)+(n.analysisTopic==='方向'?4:1));
    }
    const next = advice?.trim() || n.analysisWork?.[0]?.check;
    const rows = ['方向','评分'].includes(n.analysisTopic) && next ? [next] : lines;
    for (const text of rows) tasks.push({id:studioNodeId(),source:n.id,topic:n.analysisTopic,text,
      ref:n.analysisSources?.map(r=>r.location).join('、')||'',status:'待办',owner:'',due:''});
  }
  const archiveTerms = board.nodes.find(n=>n.archiveId===group.id && n.analysisKeywords)?.analysisKeywords || [];
  const keywords = [...new Set([...anchors,...archiveTerms.filter(term=>!/^\d|^[<>≥≤]/.test(term)),...motifs,...[...terms].sort((a,b)=>b[1]-a[1]).map(pair=>pair[0])])].filter(t=>![...anchors].some(a=>a!==t&&a.includes(t))).slice(0,10).join('、');
  const title = (getCurrentContest()?.title||group.title.replace(/^资料分析 · /,'')).replace(/【.*?】|\.[^.]+$/g,'').slice(0,24);
  return {tasks,keywords,title,layout:'spread',images:[],copy:'concept',lead:'',prompt:''};
}
function openProductionDesk(nodeId, tab = nodeId ? 'tasks' : 'design') {
  const from = nodeId && studioNode(nodeId);
  productionGroupId = from?.archiveId || from?.id || '';
  productionTab=tab;
  toggleDrawer('production',true);
}
function productionWords(plan) {
  return plan.keywords.split(/[,，、\s;；]+/).filter(Boolean);
}
function productionLead(plan) {
  return plan.lead || (plan.keywords.trim() ? productionCopy[plan.copy][1](plan.title,productionWords(plan)) : '');
}
const creationSizes = [
  [2560,1440,'竞赛横板'],[1920,1080,'演示横板'],[1440,2560,'竖版海报'],[1080,1440,'图文竖版'],[1600,1600,'方形展示']
];
function productionSuggestion(task) {
  const text=task.text;
  if (/三视图|正[侧背]面/.test(text)) return 'views';
  if (/表情|九宫格/.test(text)) return 'grid';
  if (/过程|草图|演变|步骤/.test(text)) return 'sequence';
  if (/周边|衍生|系列应用/.test(text)) return 'gallery';
  if (/对比|对照|前后/.test(text)) return 'compare';
  if (/包装|样机|细节/.test(text)) return 'wide';
  if (/主视觉|海报|封面/.test(text)) return 'hero';
  return 'spread';
}
function productionSize(plan) {
  return storyValidSize(plan.width,plan.height)?[plan.width,plan.height]:[2560,1440];
}
function productionPrompt(plan) {
  const [w,h]=productionSize(plan);
  const constraints = plan.tasks.filter(t=>t.topic==='合规').map(t=>t.text).join('\n');
  return `${[plan.title,plan.keywords].filter(Boolean).join('，')}。${STUDIO_LAYOUTS[plan.layout][0]}，${w===h?"方形":w>h?"横向":"纵向"} ${w} × ${h} px。先做构图小样，主体轮廓清晰，色彩与比例保持一致，预留标题空间，不生成文字、水印和标志。`+
    (constraints?'\n\n制作前人工核对\n'+constraints:'');
}
function renderProductionDesk(force=false) {
  const panel=document.getElementById('dpane-production');
  if (!BOARD) return;
  const board=BOARD, top=panel.scrollTop;
  const groups=board.nodes.filter(n=>n.fileboxArchive?.analysis);
  const group=productionGroupId==='free' ? null : groups.find(n=>n.id===productionGroupId)||groups[0];
  const saved=group ? group.productionPlan : board.storyboard?.draft;
  const assets=board.nodes.filter(n=>n.type==='image' && n.img && !n.archiveId);
  const linked=saved?.tasks.map(t=>t.artifacts?.map(id=>{
    const node=studioNode(id);
    return node ? (node.title||node.text?.slice(0,14)||id) : null;
  }));
  const linkState=JSON.stringify(linked);
  if (!force && panel._links===linkState && panel._source===(group||board) && panel.dataset.tab===productionTab &&
      panel._plan===saved && panel._images===assets.length && panel._groups===groups.length) return;
  panel._links=linkState;
  panel._source=group||board; panel._plan=saved; panel.dataset.tab=productionTab;
  panel._images=assets.length; panel._groups=groups.length;
  const plan=saved || (group ? productionPreview.get(group)||productionSeed(group) :
    {tasks:[],keywords:'',title:(board.name||'我的作品').slice(0,24),layout:'spread',images:[],copy:'concept',lead:''});
  if(group) productionPreview.set(group,plan);
  function change(fn, redraw=true) {
    if (board!==BOARD || (group && !board.nodes.includes(group))) return;
    pushHistory();
    if(group) group.productionPlan=plan;
    else (board.storyboard ||= {}).draft=plan;
    panel._plan=plan;
    panel.querySelector('#prod-save-plan')?.remove();
    fn();
    saveDebounced();
    if(redraw) renderProductionDesk(true);
  }
  const opt=(key,label,value)=>`<option value="${esc(key)}" ${key===value?'selected':''}>${esc(label)}</option>`;
  const required=plan.tasks.filter(t=>t.topic!=='加分'), done=required.filter(t=>t.status==='完成').length;
  const today=new Date(), date=new Date(today-today.getTimezoneOffset()*60000).toISOString().slice(0,10);
  const late=t=>t.status!=='完成' && t.due && t.due<date;
  const next=required.filter(t=>t.status!=='完成').sort((a,b)=>(a.due||'9999').localeCompare(b.due||'9999'))[0];
  const picks=plan.images.filter(id=>assets.some(n=>n.id===id));
  const showTasks=productionTab==='tasks' && group;
  const activeTask=plan.tasks.find(t=>t.id===plan.focusTask);
  const missing=linked?.filter(ids=>ids?.includes(null)).length||0;
  panel.innerHTML=`<nav>${[['design','快速制版'],['copy','关键词与文案'],['tasks','任务']].map(([key,label])=>`<button data-prod-tab="${key}" aria-pressed="${productionTab===key}">${label}</button>`).join('')}</nav>
    ${groups.length?`<select aria-label="资料来源" id="prod-group">${groups.map(g=>opt(g.id,g.title.replace(/^资料分析 · /,''),group?.id)).join('')}${opt('free','自由创作',group?.id||'free')}</select>`:''}
    ${showTasks&&!saved?'<button id="prod-save-plan">保存建议任务到项目看板</button>':''}
    ${showTasks?`
    <section class="prod-meter"><strong>核心进度　${done} / ${required.length}</strong><span>${plan.tasks.filter(late).length} 项逾期</span>
    <progress value="${done}" max="${required.length||1}"></progress>
    <div>${next?'下一步　'+esc(next.text.slice(0,68)):'核心任务已完成，可检查加分项与交稿包'}</div></section>`:''}
    ${missing?`<small role="status">${missing} 项任务的关联对象已删除，请在任务中核对。</small>`:''}
    <div class="prod-body"></div>`;
  const $=s=>panel.querySelector(s);
  if($('#prod-save-plan')) $('#prod-save-plan').onclick=()=>change(()=>{});
  if($('#prod-group')) $('#prod-group').onchange=e=>{productionGroupId=e.target.value; renderProductionDesk(true)};
  panel.querySelectorAll('[data-prod-tab]').forEach(btn=>btn.onclick=()=>{productionTab=btn.dataset.prodTab;renderProductionDesk(true);panel.scrollTop=0});
  const body=$('.prod-body');
  if(productionTab==='tasks' && !group){
    body.innerHTML='<p>选择一份已解析的简章来管理任务，或在文件框右键选择「解析归档」。</p><button>查看官方资料</button>';
    body.querySelector('button').onclick=()=>openProjectMaterials();
  }
  if(showTasks){
    body.innerHTML=`<div class="prod-buttons"><button id="prod-download">导出任务表</button><button id="prod-import">回传 Excel</button>
      <input hidden id="prod-xlsx" type="file" accept=".xlsx"></div>
      <small>本项目所有方案 · 可改状态、负责人和计划日期</small><div id="prod-diff"></div>
      <form class="prod-buttons"><input aria-label="新增任务" placeholder="添加自定义任务" maxlength="300" required><button>添加</button></form>
      ${plan.tasks.map((t,i)=>`<article data-task="${i}" class="${late(t)?'overdue':t.status==='完成'?'done':''}">
      <div class="prod-buttons"><button class="prod-locate" ${!t.source?'disabled':''}>${esc(t.topic)} ${esc(t.ref)} ${t.source?'↗':''}</button>
      <select aria-label="状态">${productionStatuses.map(s=>opt(s,s,t.status)).join('')}</select>
      <button aria-label="移除任务" class="prod-remove">×</button></div>
      <div>${esc(t.text)}</div><div class="prod-buttons"><input placeholder="负责人" aria-label="负责人" maxlength="40" value="${esc(t.owner)}">
      <input aria-label="计划日期" type="date" value="${esc(t.due)}"></div>
      <div class="prod-links"><button type="button" data-create>据此制版</button><button type="button" data-attach title="关联画布上选中的展板、图片、文字或文件">＋ 关联所选</button>
      ${(t.artifacts||[]).map((id,j)=>{
        const node=studioNode(id);
        return `<span><button data-jump="${j}" ${node?'':'disabled'}>${node?'↗ '+esc(node.title||node.text?.slice(0,14)||'画布对象'):'原对象已删除'}</button><button data-detach="${j}" aria-label="解除关联">×</button></span>`;
      }).join('')}</div></article>`).join('')}`;
    body.querySelectorAll('article').forEach((row,i)=>{
      const task=plan.tasks[i];
      row.querySelector('select').onchange=e=>change(()=>task.status=e.target.value);
      row.querySelector('.prod-locate').onclick=()=>focusWorkspaceNode(task.source);
      row.querySelector('[data-create]').onclick=()=>change(()=>{
        plan.focusTask=task.id;productionTab='design';panel.scrollTop=0;
        requestAnimationFrame(()=>panel.scrollTop=0);
      });
      row.querySelector('[data-attach]').onclick=()=>{
        const ids=[...SELECTED].filter(id=>id!==group.id && studioNode(id) && !task.artifacts?.includes(id));
        if (!ids.length) return toast('请先在画布选中尚未关联的展板或素材');
        change(()=>{ task.artifacts=[...(task.artifacts||[]),...ids] });
      };
      row.querySelectorAll('[data-jump]').forEach(btn=>btn.onclick=()=>focusWorkspaceNode(task.artifacts[btn.dataset.jump]));
      row.querySelectorAll('[data-detach]').forEach(btn=>btn.onclick=()=>change(()=>task.artifacts.splice(Number(btn.dataset.detach),1)));
      row.querySelector('.prod-remove').onclick=()=>change(()=>plan.tasks.splice(i,1));
      row.querySelectorAll('input').forEach((field,j)=>field.onchange=()=>change(()=>task[j?'due':'owner']=field.value.trim(),false));
    });
    $('form').onsubmit=e=>{
      e.preventDefault();
      const text=$('form input').value.trim();
      if(text)change(()=>plan.tasks.unshift({id:studioNodeId(),topic:'自定',text,status:'待办',owner:'',due:''}));
    };
    $('#prod-download').onclick=async()=>{
      if (!group.productionPlan) change(()=>{},false);
      await productionDownload();
    };
    $('#prod-import').onclick=()=>$('#prod-xlsx').click();
    $('#prod-xlsx').onchange=e=>{productionImport(e.target.files[0],$('#prod-diff'));e.target.value=''};
  }
  const titleField=`<input id="prod-title" aria-label="作品名" placeholder="作品名" maxlength="24" value="${esc(plan.title)}">`;
  const leadField=`<textarea id="prod-lead" aria-label="展板短文案" maxlength="120" rows="${productionTab==='design'?2:5}" placeholder="${esc(productionLead({...plan,lead:''})||'写一句创作想法（可选）')}">${esc(plan.lead)}</textarea>`;
  if(productionTab==='copy'){
    body.innerHTML=`<label>作品名${titleField}</label>
      <label>关键词 · 用顿号分隔，前三个用于文案<textarea rows="3" id="prod-words">${esc(plan.keywords)}</textarea></label>
      ${group?'<button id="prod-refine">从分析卡重新提炼关键词</button>':''}
      <label>文案模板<select id="prod-copy">${Object.entries(productionCopy).map(([key,[name]])=>opt(key,name,plan.copy)).join('')}</select></label>
      <label>展板短文案 · 草稿需核对${leadField}</label>
      <button id="prod-apply">按模板重写短文案</button>
      <label>视觉提示词与限制<textarea id="prod-prompt" rows="7" readonly>${esc(productionPrompt(plan))}</textarea></label>
      <button id="prod-prompt-copy">复制提示词与限制</button>`;
    if(group) $('#prod-refine').onclick=()=>change(()=>plan.keywords=productionSeed(group).keywords);
    $('#prod-apply').onclick=()=>change(()=>plan.lead=productionCopy[plan.copy][1](plan.title,productionWords(plan)));
    $('#prod-prompt-copy').onclick=async()=>{
      const text=$('#prod-prompt');
      try{await navigator.clipboard.writeText(text.value);toast('已复制')}
      catch{ text.focus();text.select();toast(document.execCommand('copy')?'已复制':'已选中，可直接复制') }
    };
  }
  if(productionTab==='design'){
    const count=STUDIO_LAYOUTS[plan.layout][1].length, visible=picks.slice(0,count);
    const [w,h]=productionSize(plan);
    const spread=plan.layout==='spread', boxes=studioArtSlots(plan.layout,0,0,w,h);
    const preset=creationSizes.findIndex(([pw,ph])=>pw===w && ph===h);
    body.innerHTML=`${activeTask?`<div class="prod-focus">
      <strong>制版后关联任务</strong><button id="prod-stop">取消关联</button>
      <div>${esc(activeTask.text)}</div>
      <button id="prod-recommend">使用建议版式 · ${STUDIO_LAYOUTS[productionSuggestion(activeTask)][0]}</button>
      </div>`:''}<div class="prod-size">
      <select aria-label="制版尺寸" id="prod-size">${creationSizes.map(([, ,label],i)=>opt(i,label,preset)).join('')}${opt(-1,'自定义',preset)}</select>
      <input type="number" aria-label="宽度像素" id="prod-w" min="320" max="8192" value="${w}">
      <button type="button" id="prod-flip" title="交换宽高">⇄</button>
      <input type="number" aria-label="高度像素" id="prod-h" min="320" max="8192" value="${h}">
      </div><div class="prod-preview ${spread?'spread':''}" style="aspect-ratio:${w}/${h};width:${Math.min(100,w/h*112)}%;margin:auto" aria-label="版式预览">
      <strong>${esc(plan.title)}</strong><span>${esc(productionLead(plan))}</span>
      ${boxes.map(({x,y,w:bw,h:bh},i)=>`<div style="left:${x/w*100}%;top:${y/h*100}%;width:${bw/w*100}%;height:${bh/h*100}%">${visible[i]?`<img src="${esc(studioImageUrl(studioNode(visible[i]).img))}">`:i+1}</div>`).join('')}</div>
      ${titleField}${leadField}
      <div class="prod-layouts">${Object.entries(STUDIO_LAYOUTS).map(([layout,[name]])=>
        `<button data-layout="${layout}" aria-pressed="${layout===plan.layout}">${storyLayoutSketch({layout})}${name}</button>`).join('')}</div>
      <div class="prod-buttons"><button id="prod-use">用画布选图</button><button id="prod-swap" ${picks.length<2?'disabled':''}>轮换顺序</button><button id="prod-clear" ${!picks.length?'disabled':''}>清空选图</button></div>
      <small>已选 ${picks.length} 张 · ${picks.length>count?'使用前 '+count+' 张，其余保留':count===picks.length?'已填满版式':'余下 '+(count-picks.length)+' 个空位可稍后补图'}</small>
      <button class="prod-primary" id="prod-build">生成可编辑展板 · ${w} × ${h}</button>
      ${!assets.length?'<button id="prod-upload">添加图片到画布</button>':''}
      <div class="prod-assets">${assets.map((n,i)=>`<button data-img="${i}" aria-pressed="${picks.includes(n.id)}" title="${esc(n.title||'素材')}"><img loading="lazy" src="${esc(studioImageUrl(n.img))}"><b>${picks.includes(n.id)?picks.indexOf(n.id)+1:''}</b></button>`).join('')}</div>
      <div class="prod-buttons"><button id="prod-mockup">制作样机</button><button id="prod-review">交付质检</button><button id="prod-export">预览导出</button></div>`;
    if(activeTask) {
      $('#prod-stop').onclick=()=>change(()=>delete plan.focusTask);
      $('#prod-recommend').onclick=()=>change(()=>plan.layout=productionSuggestion(activeTask));
    }
    const resize=(width,height)=>{
      if (!storyValidSize(width,height)) {
        toast('宽高须为 320 至 8192 的整数，总面积不能超过 2400 万像素');
        $('#prod-w').value=w;$('#prod-h').value=h;return;
      }
      if(width!==w || height!==h) change(()=>Object.assign(plan,{width,height}));
    };
    $('#prod-flip').onclick=()=>resize(h,w);
    $('#prod-size').onchange=e=>{
      const size=creationSizes[e.target.value];
      if(size) resize(...size); else $('#prod-w').select();
    };
    for(const field of ['#prod-w','#prod-h']){
      $(field).onchange=()=>resize($('#prod-w').valueAsNumber,$('#prod-h').valueAsNumber);
      $(field).onkeydown=e=>{if(e.key==='Enter')e.target.blur()};
    }
    $('#prod-review').onclick=()=>openDeliveryReview();
    $('#prod-export').onclick=()=>openStudioLongPreview();
    body.querySelectorAll('[data-layout]').forEach(btn=>btn.onclick=()=>change(()=>plan.layout=btn.dataset.layout));
    if($('#prod-upload')) $('#prod-upload').onclick=()=>document.getElementById('img-file-in').click();
    $('#prod-use').onclick=()=>{
      const ids=[...SELECTED].filter(id=>assets.some(n=>n.id===id));
      if(!ids.length)return toast('先在画布上选中图片，也可直接点下方缩略图');
      if(ids.length>9)return toast('单页最多选 9 张，请减少选图');
      change(()=>{plan.images=ids;plan.layout=productionFit(ids.length,plan.layout)});
    };
    $('#prod-swap').onclick=()=>change(()=>plan.images=picks.slice(1).concat(picks[0]));
    $('#prod-clear').onclick=()=>change(()=>plan.images=[]);
    body.querySelectorAll('[data-img]').forEach((btn,i)=>btn.onclick=()=>{
      const id=assets[i].id;
      if(!picks.includes(id)&&picks.length>=9)return toast('单页最多选 9 张');
      change(()=>{
        plan.images=picks.includes(id)?picks.filter(x=>x!==id):picks.concat(id);
        if(plan.images.length>count && plan.images.length>picks.length) plan.layout=productionFit(plan.images.length);
      });
    });
    $('#prod-build').onclick=async e=>{
      e.target.disabled=true;
      try{await productionCompose(group,plan,visible)}catch(err){toast(err.message)}finally{e.target.disabled=false}
    };
    $('#prod-mockup').onclick=()=>toggleDrawer('mockups',true);
  }
  for(const [selector,key] of [['title','title'],['words','keywords'],['copy','copy'],['lead','lead']]){
    const input=$('#prod-'+selector);
    if(!input)continue;
    input.oninput=()=>{
      const draft={...plan,[key]:input.value};
      $('#prod-lead').placeholder=productionLead({...draft,lead:''})||'写一句创作想法（可选）';
      if($('#prod-prompt')) $('#prod-prompt').value=productionPrompt(draft);
      else {
        $('.prod-preview strong').textContent=draft.title;
        $('.prod-preview span').textContent=productionLead(draft);
      }
    };
    input.onchange=()=>change(()=>plan[key]=input.value.trim(),false);
  }
  panel.scrollTop=top;
}

function productionFit(size, preferred) {
  const layouts=Object.keys(STUDIO_LAYOUTS);
  const capacity=key=>STUDIO_LAYOUTS[key][1].length;
  if(preferred && capacity(preferred)===size)return preferred;
  return layouts.sort((a,b)=>capacity(a)-capacity(b)).find(key=>capacity(key)>=size);
}

async function productionCompose(group,plan,picks) {
  const board=BOARD, lead=productionLead(plan), layout=plan.layout;
  if(!plan.title)return toast('先在关键词与文案中填写作品名');
  const sources=await Promise.all(picks.map(async id=>{
    const source=studioNode(id), img=await studioLoadImage(studioImageUrl(source.img));
    return {source,img};
  }));
  if(board!==BOARD || plan.layout!==layout || (group && !board.nodes.includes(group)) || sources.some(({source})=>!board.nodes.includes(source)))return;
  const [width,height]=productionSize(plan);
  const prior=studioArtboards(board), start=findCleanArtboardPos(width);
  start.x=Math.max(start.x,...board.nodes.map(n=>n.x+getNodeBox(n).w+96));
  const caption=plan.title.replace(/\s+/g,' '), spread=plan.layout==='spread';
  const labels={views:['标准母本','正面','侧面','背面'],sequence:['草图','过程稿','定稿'],wide:['主视觉','细节 01','细节 02']};
  pushHistory();
  if(group) group.productionPlan=plan;
  const offset=board.nodes.length;
  const page=makeStudioArtboard(start,width,height,caption,plan.layout,
    [caption,plan.layout,lead.replace(/\s+/g,' '),labels[plan.layout],plan.keywords.slice(0,56)],prior.length);
  if(group) page.productionSource=group.id;
  const task=plan.tasks.find(t=>t.id===plan.focusTask);
  if(task){
    (task.artifacts ||= []).push(page.id);
    delete plan.focusTask;
  }
  const nodes=board.nodes.slice(offset+1);
  const headings=nodes.filter(n=>n.type==='heading');
  const ratio=Math.min(width/2560,height/1440);
  headings[0].fontSize=Math.max(8,Math.floor(Math.min((spread?94:100)*ratio,headings[0].w/caption.length)));
  headings[0].color='#132c37';
  if(lead) Object.assign(headings[1],{fontSize:Math.max(8,Math.floor((spread?34:Math.min(34,4240/lead.length))*ratio)),lineHeight:1.4,color:'#415e65'});
  const slots=nodes.filter(n=>n.type==='art-slot');
  sources.forEach(({source,img},i)=>{
    const slot=slots[i], scale=Math.min(slot.w/img.naturalWidth,slot.h/img.naturalHeight);
    const w=Math.round(img.naturalWidth*scale), h=Math.round(img.naturalHeight*scale);
    Object.assign(slot,{type:'image',img:source.img,originalAsset:source.originalAsset,frameless:true,cutout:true,
      x:slot.x+Math.round((slot.w-w)/2),y:slot.y+Math.round((slot.h-h)/2),w,productionAsset:source.id});
    delete slot.h;
  });
  setStoryPageOrder([...prior,page]);
  SELECTED=new Set([page.id]);
  renderAll();saveDebounced();focusWorkspaceNode(page.id);
  toast('已追加展板，可继续调整每个图文对象');
}

async function productionDownload(){
  const cid=CID;
  try{
    if(!await saveImmediate()||cid!==CID)return toast('请先完成画布同步');
    const result=await apiPost('/api/project/tasks',{contest_id:cid});
    if(!result.ok)throw new Error(result.error||'任务表生成失败');
    const link=document.createElement('a');
    link.href=URL.createObjectURL(new Blob([Uint8Array.from(atob(result.xlsx),c=>c.charCodeAt(0))],
      {type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}));
    link.download=cid+'-制作任务.xlsx'; link.click(); setTimeout(()=>URL.revokeObjectURL(link.href),30000);
  }catch(err){toast(err.message)}
}
function productionDiff(changes){
  const fields=['status','owner','due'];
  const edits=[], conflicts=[];
  for(const row of changes){
    const tasks=BOARD.nodes.flatMap(n=>n.productionPlan?.tasks||[]).filter(t=>t.id===row.task);
    const t=tasks[0];
    if(tasks.length!==1||t.text!==row.text){conflicts.push(row.text);continue}
    const delta={}; let conflict=false;
    for(const [i,key] of fields.entries()){
      if(row.before[i]===row.after[i] || t[key]===row.after[i])continue;
      if(t[key]!==row.before[i]){conflicts.push(row.text);conflict=true;break}
      delta[key]=row.after[i];
    }
    if(Object.keys(delta).length && !conflict) edits.push({t,delta});
  }
  return {edits,conflicts};
}
async function productionImport(file,box){
  if(!file)return;
  const cid=CID,board=BOARD;
  try{
    if(file.size>4000000)throw new Error('请使用 4 MB 以内的制作任务表');
    const data=await new Promise((resolve,reject)=>{
      const reader=new FileReader();reader.onload=()=>resolve(reader.result.split(',')[1]);reader.onerror=()=>reject(reader.error);reader.readAsDataURL(file);
    });
    const result=await apiPost('/api/project/tasks',{contest_id:cid,xlsx:data});
    if(!result.ok)throw new Error(result.error||'无法读取任务表');
    if(!box.isConnected||board!==BOARD)return;
    const rows=result.changes.filter(r=>r.board===board.id);
    const {edits,conflicts}=productionDiff(rows);
    box.innerHTML=`<p>当前方案 ${edits.length} 项可更新 · ${conflicts.length} 项冲突已跳过 · 其他方案 ${result.changes.length-rows.length} 项请切换后导入</p>`+
      edits.map(({t,delta})=>`<p>${esc(t.text.slice(0,30))} → ${esc(Object.entries(delta).map(([k,v])=>({status:'状态',owner:'负责人',due:'日期'})[k]+' '+(v||'清空')).join('、'))}</p>`).join('')+
      conflicts.map(s=>`<p>需核对　${esc(s)}</p>`).join('');
    if(!edits.length)return;
    const apply=document.createElement('button');apply.textContent='确认更新当前方案';box.append(apply);
    apply.onclick=()=>{
      if(board!==BOARD || cid!==CID)return;
      const current=productionDiff(rows);
      if(JSON.stringify(current.edits)!==JSON.stringify(edits))return toast('画布已变化，请重新导入');
      pushHistory();current.edits.forEach(({t,delta})=>Object.assign(t,delta));
      renderProductionDesk(true);saveDebounced();toast('已更新任务，可撤销');
    };
  }catch(err){box.textContent=err.message}
}

function openProductionTask(boardId,taskId) {
  if (boardId && BOARD.id!==boardId && STORE.boards.some(b=>b.id===boardId)) switchBoard(boardId);
  const group=BOARD.nodes.find(n=>n.productionPlan?.tasks.some(t=>t.id===taskId));
  openProductionDesk(group?.id);
  if (!taskId) return;
  if (!group) return toast('找不到这条任务，请核对方案或重新导出任务表');
  const index=group.productionPlan.tasks.findIndex(t=>t.id===taskId);
  requestAnimationFrame(()=>{
    const row=document.querySelector(`#dpane-production [data-task="${index}"]`);
    row?.scrollIntoView({block:'center'});
    row?.animate([{outline:'3px solid #3586fd'},{outline:'3px solid transparent'}],3000);
  });
}
