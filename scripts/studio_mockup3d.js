// TheMark Studio's complete CC0 model pack, pinned to a164c85731065f07bcbdf8f6f21feec7f9a5b541.
const OPEN_MOCKUPS = [
  ['包装',[
    ['retail-box','零售折盒','Box'],['mailer-box','邮寄礼盒','Box','top'],
    ['drinks-can','铝制饮料罐','Body','round'],['glass-bottle','玻璃饮料瓶','Label','round'],
    ['coffee-cup','外带咖啡杯','Sleeve','round'],['glass-jar','玻璃食品罐','Label','round'],
    ['stand-up-pouch','自立袋','Pouch']]],
  ['周边',[
    ['mug','陶瓷马克杯','Body','round'],['tote-bag','手提帆布袋','Bag'],
    ['water-bottle','保温水壶','Body','round']]],
  ['标牌',[
    ['rollup-banner','易拉宝','Banner'],['flag','活动旗帜','Flag'],
    ['storefront-sign','店铺招牌','Sign'],['a-frame-sign','A 字立牌','Boards']]],
  ['数码',[
    ['phone-case','手机保护壳','Case'],['laptop','笔记本电脑外壳','Lid','back']]],
  ['车身',[
    ['box-truck','厢式货车','Box'],['ambulance','救护车辆','Module']]],
];
const openMockupRoot = '/media/scripts/vendor/themark';
const openMockupById = new Map(OPEN_MOCKUPS.flatMap(([,rows])=>rows.map(row=>[row[0],row])));
let openMockupEngine;

function renderOpenMockups(panel) {
  const shelf=panel.querySelector('[data-open-mockups]');
  if(shelf.firstElementChild) return;
  const source='https://github.com/themarkstudio/free-3d-mockup-templates';
  shelf.innerHTML=`<strong>开源 3D 样机</strong> <a class="mockup-credit" href="${source}" target="_blank" rel="noopener noreferrer">TheMark Studio · CC0 ↗</a>
    ${OPEN_MOCKUPS.map(([group,rows],index)=>`<details ${index===0?'open':''}><summary>${group} · ${rows.length}</summary>
      <div class="mockup-grid open-mockup-grid">${rows.map(([id,label])=>`<button type="button" data-model="${id}"><img alt="" loading="lazy" src="${openMockupRoot}/previews/${id}.webp">${label}</button>`).join('')}</div></details>`).join('')}`;
  shelf.querySelectorAll('[data-model]').forEach(button=>button.onclick=()=>openModelMockup(button.dataset.model));
}

function openModelMockup(key) {
  const board=BOARD,cid=CID;
  const sources=board.nodes.filter(node=>(node.type==='image'&&node.img)||node.type==='artboard');
  if(!sources.length) return toast('先选中一张图稿或展板');
  const sourceLabels=typeof studioDisambiguatedLabels==='function'?studioDisambiguatedLabels(sources):null;
  const selected=Math.max(0,sources.findIndex(node=>SELECTED.has(node.id)));
  const dialog=showWorkflowDialog(openMockupById.get(key)[1],`<form>
    <div class="workflow-grid">
    <label>样机<select name="scene">${OPEN_MOCKUPS.map(([group,rows])=>`<optgroup label="${group}">${rows.map(([id,label])=>`<option value="${id}" ${key===id?'selected':''}>${label}</option>`).join('')}</optgroup>`).join('')}</select></label>
    <label>图稿<select name="source">${sources.map((node,i)=>`<option value="${i}" ${i===selected?'selected':''}>${esc(sourceLabels?.get(node.id)||node.title||'图稿 '+(i+1))}</option>`).join('')}</select></label>
    <label>印刷面底色<input name="color" type="color" value="#ece7dd"></label>
    <label>背景<select name="background"><option value="#edeae5">暖灰</option><option value="#29333a">深灰</option><option value="#ffffff">纯白</option><option value="">透明</option></select></label>
    </div>
    <div class="studio-mockup-preview" aria-live="polite"></div>
    <div class="mockup-position"><label>旋转<input name="angle" type="range" min="-180" max="180" value="0"></label>
    <label>图稿大小<input name="zoom" type="range" min="25" max="170" value="82"></label>
    <label>上下<input name="vertical" type="range" min="-40" max="40" value="0"></label></div>
    <button class="pill-btn primary" disabled>生成高清 PNG 并放入画布</button>
    <p class="workflow-error" role="alert"></p></form>`);
  const form=dialog.querySelector('form'),fields=form.elements;
  const preview=form.querySelector('.studio-mockup-preview'),error=form.querySelector('.workflow-error');
  const submit=form.querySelector('button.primary');
  let previousSource,sourcePromise,timer,generation=0,submitting=false;
  const settings=()=>({
    row:openMockupById.get(fields.scene.value), index:Number(fields.source.value),
    color:fields.color.value, background:fields.background.value,
    angle:Number(fields.angle.value), zoom:Number(fields.zoom.value)/100, vertical:Number(fields.vertical.value)/100
  });
  async function render(params,size,valid) {
    const node=sources[params.index];
    if(previousSource!==node) {
      previousSource=node;
      sourcePromise=(node.img?studioLoadImage(studioImageUrl(node.img)):
        studioArtboardImage(node,Math.min(1,2048/Math.max(node.w,node.h)),false,'canvas'))
        .catch(err=>{if(previousSource===node)previousSource=null;throw err;});
    }
    openMockupEngine ??= import('/studio/mockup3d-engine.js').catch(err=>{openMockupEngine=null;throw err;});
    const [engine,image]=await Promise.all([openMockupEngine,sourcePromise]);
    if(!valid()) return null;
    return engine.renderMockupModel(openMockupRoot,params,image,size,valid);
  }
  function update(){
    const token=++generation,params=settings();
    const valid=()=>token===generation&&form.isConnected&&!submitting;
    dialog.querySelector('#workflow-title').textContent=params.row[1];
    submit.disabled=true;
    clearTimeout(timer);
    timer=setTimeout(async()=>{
      try {
        error.textContent='';
        if(!preview.firstChild) preview.textContent='加载开源模型…';
        const canvas=await render(params,680,valid);
        if(canvas&&valid()) {preview.replaceChildren(canvas);submit.disabled=false;}
      }catch(err){
        if(valid()) {preview.textContent='';error.textContent=err.message;}
      }
    },60);
  }
  form.oninput=update;
  update();
  workflowForm(async()=>{
    if(submitting) return;
    submitting=true;
    submit.disabled=true;
    try {
      const params=settings();
      const valid=()=>form.isConnected&&BOARD===board&&CID===cid;
      const result=await render(params,1800,valid);
      if(!result||!valid()) throw new Error('已切换画布，请在当前画布重新套用');
      const title=params.row[1]+' · '+(sources[params.index].title||'图稿');
      const file=await studioPng(result,title);
      if(!valid()) throw new Error('已切换画布，请在当前画布重新套用');
      const message=await placeStudioReference(board.id,{title,file,stage:'视觉与样机'});
      dialog.close();
      toast(message);
    }finally{
      submitting=false;
      submit.disabled=false;
    }
  });
}
