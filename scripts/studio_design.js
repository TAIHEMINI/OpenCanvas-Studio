/* Competition tracking, artboard plans and local mockup presets. */

const STUDIO_LAYOUTS = {
  spread:['主图与说明', [[.38,0,.62,1]]],
  hero:['整幅主视觉', [[0,0,1,1]]],
  compare:['左右对照', [[0,0,.485,1],[.515,0,.485,1]]],
  sequence:['三栏叙事', [[0,0,.315,1],[.3425,0,.315,1],[.685,0,.315,1]]],
  gallery:['四格应用', [[0,0,.49,.475],[.51,0,.49,.475],[0,.525,.49,.475],[.51,.525,.49,.475]]],
  grid:['九宫格', Array.from({length:9}, (_, i) => [i%3/3,Math.floor(i/3)/3,.315,.30])],
  wide:['主图与细节', [[0,0,.62,1],[.645,0,.355,.48],[.645,.52,.355,.48]]],
  views:['母本与三视图', [[0,0,.36,1],[.39,0,.19,1],[.60,0,.19,1],[.81,0,.19,1]]],
};

const STUDIO_PACKS = {
  wucui:{label:'乌脆脆 · 乌江 IP 全案', pages:[
    ['封面 KV 主视觉','spread','鲜越山海 · 潮绘乌江',['跃起主立绘，手捧脆口菜芯或筷子'], '放置官方吊旗 Logo · 主标题 乌脆脆 WU CUI CUI'],
    ['设计溯源与灵感提炼','compare','青菜头实拍 → 多苞轮廓 → 剥芯见脆',['北纬 30° 青菜头实拍与形态演进','设计说明排版区'], '准备不少于 300 字的设计说明'],
    ['IP 档案与世界观','sequence','从涪陵田间到餐桌',['基础信息卡 · 名称释义、性格、口头禅','110 天慢长 · 三腌三榨的非遗身世','新膳食主义四大使命图标']],
    ['主形象与标准三视图','views','2D 矢量母本 · 3D 盲盒标准图',['2D 标准母本与比例网格','正视图','侧视图','背视图'], '哑光 PVC · 微珠光翡翠绿 · 标注头身比'],
    ['官方 VI 色彩与字体规范','gallery','品牌红 #DB0A17 · 新膳食四色',['RGB／HEX／CMYK 色卡','波浪彩带延展','脸谱徽章拆解','授权字体与 Logo 最小安全留白']],
    ['创作全过程证明','sequence','真实创作记录与 AIGC 辅助说明',['早期手绘草图与多版形态','2D 矢量线稿、上色与 AI／PS 图层截图','3D 灰模、材质渲染完稿'], '注明实际工具链与 AIGC 辅助环节'],
    ['表情与肢体动作延展','grid','用表情包传达性格与使用场景',['嘎嘣脆！','干饭续命','轻盐无负担','万物皆可配乌江','没胃口救星','下饭搭子上线','动作延展 1','动作延展 2','动作延展 3']],
    ['“2+N”产品线换装盲盒','gallery','用材质与造型区分四款产品',['原味轻盐绿 · 只有乌江','红油麻辣红 · 经典鲜香','非遗陶坛金 · 百年匠心','精致海带蓝 · 露营多元']],
    ['佐餐场景 1 & 2（早八／工位）','compare','用两套动作表现早八早餐与工位午餐',['戴睡帽给热白粥撒脆榨菜','推小车给外卖便当送鲜脆菜丝']],
    ['佐餐场景 3 & 4（家庭／露营）','compare','从家庭一桌饭到户外野餐',['红围裙 · 拌面与下饭菜','遮阳帽 · 草地野餐垫与便携小包']],
    ['核心包装与商超堆头落地','sequence','包装主图 · 渠道陈列',['60g／70g 经典红袋 IP 联名包装','只有乌江 80% 脆口瓶装贴标','商超堆头立牌与端架陈列实景']],
    ['品牌周边与传播收尾','gallery','日常可用的授权周边',['抱枕','印花 T 恤','下饭围裙','盲盒礼盒、冰箱贴与陶瓷餐具'], '右下角放品牌口号与吊旗 Logo'],
  ]},
  ip:{label:'通用 IP 形象提案', pages:[
    ['主视觉封面','hero','角色与品牌定位',['主立绘']], ['灵感溯源','sequence','来源、提取与图形转译',['原型','形态推演','最终符号']],
    ['角色档案与三视图','compare','完整角色设定和比例尺寸',['角色档案','正侧背标准图']], ['IP 视觉规范','gallery','色彩、表情、动作与禁止用法',['标准色','表情','动作','禁例']],
    ['系列派生','gallery','支持后续扩展',['派生 01','派生 02','派生 03','派生 04']], ['场景与周边','wide','以典型使用场景串联应用',['核心场景','周边','渠道']],
    ['创作过程','sequence','保留真实过程证据',['草图','图层或线稿','完成稿']], ['品牌收尾','hero','品牌语与传播图',['传播 KV']],
  ]},
  logo:{label:'Logo 与 VI 提案', pages:[
    ['品牌标识封面','hero','标识、品牌名称与定位',['Logo 主图']], ['策略与原型','sequence','受众、品类特点与命名含义',['竞品','核心意象','草图']],
    ['标志演化','sequence','几何构建、字标、最终组合',['推演','字标','最终组合']], ['标准结构','compare','网格、最小尺寸和安全区',['构建网格','使用规范']],
    ['色彩字体','gallery','标准色、辅助色、版式和字号',['主色','辅色','中英字体','字号层级']], ['适配测试','gallery','正反色、单色、微缩与禁例',['标准版','反白版','小尺寸','禁例']],
    ['品牌应用','wide','从成品图展示识别一致性',['主要样机','数字渠道','实体载体']], ['交付资产','compare','版本清单与授权归档',['源文件和用途','输出预览']],
  ]},
  packaging:{label:'包装设计与量产提案', pages:[
    ['包装主视觉','hero','呈现货架识别和系列关系',['主样机']], ['需求与竞品','compare','规格、货架、目标人群',['竞品对照','需求记录']],
    ['结构与展开','compare','结构刀模、白样和尺寸',['刀模展开','结构白样']], ['视觉规范','gallery','正背面、色彩与字体',['正面','背面','色彩','字体']],
    ['工艺与系列','wide','材质、加工位置与视觉差异',['主要工艺表现','系列对照','材质近景']], ['场景与交付','compare','陈列场景、打样确认与交付清单',['渠道样机','交付清单']],
  ]},
};

function manageStudioBoard(id) {
  const board = STORE.boards.find(item => item.id === id);
  if (!board || !CID) return;
  const dialog = showWorkflowDialog('管理方案', `<form>
    <label>方案名称 <input class="pill-select" name="title" maxlength="100" required value="${esc(board.name)}"></label>
    <div class="workflow-actions"><button class="pill-btn primary">保存名称</button><button class="pill-btn" type="button" data-board-action="new">新建方案</button>
    <button class="pill-btn" type="button" data-board-action="copy">复制本方案</button>
    ${COLLABORATOR ? '' : '<button class="pill-btn" type="button" data-board-action="account">账号与回执</button>'}
    <button class="pill-btn" type="button" data-board-action="remove" ${STORE.boards.length < 2 ? 'disabled' : ''}>移除方案</button></div>
    <p class="workflow-error" role="alert"></p></form>`);
  const form = dialog.querySelector('form');
  form.onsubmit = event => {
    event.preventDefault();
    const name = form.elements.title.value.trim();
    if (!name) return;
    board.name = name;
    dialog.close();
    renderBoardSelect(); renderAll(); saveDebounced();
  };
  form.onclick = async event => {
    const action = event.target.dataset.boardAction;
    if (action === 'new') { dialog.close(); createBoard(); }
    if (action === 'account') openSubmission(id);
    if (action === 'copy') {
      dialog.close();
      if (BOARD !== board) switchBoard(id);
      cloneBoardAsVariant(board.name + ' · 副本');
    }
    if (action === 'remove' && STORE.boards.length > 1 && confirm('从画布移除「' + board.name + '」？本地原文件仍可在项目目录查看。')) {
      dialog.close();
      STORE.boards = STORE.boards.filter(item => item.id !== id);
      if (STORE.activeBoardId === id) STORE.activeBoardId = STORE.boards[0].id;
      if (BOARD === board) switchBoard(STORE.activeBoardId || STORE.boards[0].id);
      else { renderBoardSelect(); renderAll(); }
      if (!await saveImmediate()) saveDebounced();
    }
  };
}

function studioArtboards(board = BOARD) {
  const order = new Map((board.storyboard?.order || []).map((id, i) => [id, i]));
  return board.nodes.filter(node => node.type === 'artboard').sort((a,b) =>
    (order.get(a.id) ?? Infinity) - (order.get(b.id) ?? Infinity) || a.x - b.x || a.y - b.y);
}

function renderStudioDesignPane(pane) {
  const panel = document.getElementById('dpane-' + pane);
  if (pane === 'artboards') { renderArtboardDrawer(panel); return; }
  if (!CID) { panel.textContent = '请先打开项目'; return; }
  if (pane === 'tracking') {
    const contest = getCurrentContest();
    const planRows = submissionEntries();
    const posted = planRows.filter(({row}) => row?.submitted_at || ['submitted','shortlisted','won','not_selected'].includes(row?.status)).length;
    panel.innerHTML = `<strong>${esc(contest?.title || CID)}</strong><div>${esc(contest?.deadline_text || contest?.deadline_date || '截稿时间待确认')}</div>
      <div class="workflow-actions"><button class="pill-btn spark" onclick="openAiPlannerModal()">🧠 AI 深度策划</button>
      <button class="pill-btn soft" onclick="openUniversalConverterModal()">🔄 万能格式转换</button>
      <button class="pill-btn" onclick="openMasterPageModal()">🎛️ 展板全局母版</button>
      <button class="pill-btn" onclick="toggleBriefPopover(true)">赛题速查</button>
      <button class="pill-btn" onclick="openProductionDesk(null,'tasks')">制作台 · 任务与 Excel</button>
      <button class="pill-btn" onclick="openWorkspaceProduction()">工期和交稿检查</button>
      <button class="pill-btn" onclick="openProjectMaterials()">官方资料</button>
      <button class="pill-btn" onclick="studioProjectPaths()">保存与目录</button>
      <button class="pill-btn" data-host-only onclick="openEnginesModal()">⚙ AI 引擎设置</button>
      ${contest?.url?.match(/^https?:\/\//i) ? `<a class="pill-btn" href="${esc(contest.url)}" target="_blank" rel="noopener">赛事官网 ↗</a>` : ''}</div>
      <strong>已投递 ${posted} / ${planRows.length}</strong>
      <div class="studio-pane-list">${planRows.map(({board,group,row}, index) => {
        const account = matrixAccounts.find(item => item.id === row?.account_id);
        return `<div><button class="pill-btn" type="button" data-plan="${index}">${esc(board.name + (group ? ' · '+group.title : ''))}</button>
          <small>${esc(account?.name || '未绑定')} · ${esc(SUBMISSION_STATES[row?.status] || '制作中')}${row?.receipt ? ' · '+esc(row.receipt) : ''}</small></div>`;
      }).join('')}</div>`;
    panel.querySelectorAll('[data-plan]').forEach(button => {
      const {board, group} = planRows[Number(button.dataset.plan)];
      button.onclick = () => COLLABORATOR ? switchBoard(board.id) : openSubmission(board.id, group?.id || '');
    });
  } else {
    if (panel.querySelector('.mockup-grid')) return updatePhotoShelf(panel);
    panel.innerHTML = `<div class="workflow-actions" style="margin-bottom:8px;">
        <button class="pill-btn primary" onclick="openBatchMockupModal()">🎁 一键批量套 4 件周边</button>
        <button class="pill-btn spark" onclick="openTextTo3dModal()">💬 文字转 3D</button>
        <button class="pill-btn soft" onclick="document.getElementById('img-file-in').click()">🧊 导入 3D 模型</button>
        <button class="pill-btn" onclick="openFlatMockup()">导入底图 · 四点贴图</button>
      </div>
      <div data-open-mockups></div><div data-photo-shelf></div><strong>经典样机</strong><div class="mockup-grid">${Object.entries(STUDIO_MOCKUPS).filter(([,p])=>!p.photo).map(([key,preset])=>
      `<button type="button" data-scene="${key}"><span></span>${preset.label}</button>`).join('')}</div>`;
    renderOpenMockups(panel);
    updatePhotoShelf(panel);
    for (const btn of panel.querySelectorAll('.mockup-grid:not(.photo-grid) [data-scene]')) {
      const key=btn.dataset.scene, preset=STUDIO_MOCKUPS[key];
      const scene=preset.print ? studioSurface(key,preset.surface,null,{},.32) : studioMockupScene(preset,preset.surface);
      const thumb=document.createElement('canvas');
      thumb.width=264; thumb.height=192;
      thumb.getContext('2d').drawImage(scene,0,0,264,192);
      scene.width=scene.height=0;
      btn.firstChild.append(thumb);
      btn.onclick=()=>openStudioMockup(key);
    }
  }
}

function studioProjectPaths() {
  const contest = getCurrentContest();
  const project = SYS.projects.find(item => item.contest_id === CID);
  const folder = project?.local_folder || contest?.local_folder;
  const exportPath = submissionFor(BOARD.id)?.export_path;
  const dialog = showWorkflowDialog('项目保存与目录', `<p>${esc(project?.title || contest?.title || CID)} · ${esc(BOARD.name)}</p>
    <p>画布状态 · ${esc(document.getElementById('save-pill').textContent)} · 自动保存到本机项目库</p>
    ${folder ? '<label>项目目录 <input readonly name="path" value="'+esc(folder)+'"></label><p>成品目录 · '+esc(folder)+'/04_成品展示与Mockup</p>' : '<p>当前项目尚未关联磁盘目录</p>'}
    ${exportPath ? '<p>上次交稿 · '+esc(exportPath)+'</p>' : ''}
    <div class="workflow-actions"><button class="pill-btn primary" data-path="save">立即同步</button>
    ${folder && !COLLABORATOR ? '<button class="pill-btn" data-path="folder">在主机打开项目目录</button>' : ''}
    <button class="pill-btn" data-path="export">专业导出</button></div><output aria-live="polite"></output>`);
  dialog.querySelector('[data-path="save"]').onclick = async () => {
    dialog.close();
    toast(await saveImmediate() ? '项目已保存' : '项目等待同步');
  };
  const open = dialog.querySelector('[data-path="folder"]');
  if (open) open.onclick = async () => {
    const result = await apiPost('/api/local/open', {path:folder});
    dialog.querySelector('output').textContent = result.ok ? '已打开项目目录' : result.error;
  };
  dialog.querySelector('[data-path="export"]').onclick = () => { dialog.close(); openExportModal(); };
}

function studioLayoutRects(layout, x, y, w, h) {
  return STUDIO_LAYOUTS[layout][1].map(([left,top,width,height]) => ({
    x:Math.round(x+left*w), y:Math.round(y+top*h), w:Math.round(width*w), h:Math.round(height*h),
  }));
}

function studioArtSlots(layout, x, y, width, height) {
  const spread = layout === 'spread';
  return studioLayoutRects(layout,x+width*.046,y+height*(spread ? .058 : .225),width*.91,height*(spread ? .84 : .65));
}

function makeStudioArtboard(position, width, height, title, layout, page, index) {
  const board = {id:studioNodeId(),type:'artboard',title,...position,w:width,h:height,pixelExact:true,
    specLabel:width+' × '+height+' px',bgKey:'white',guides:'none',z:1,layout};
  BOARD.nodes.push(board);
  if (!layout) return board;
  const [name, , lead, captions, footer] = page || [title, layout, '', null, ''];
  const font = Math.max(16, Math.round(Math.min(width,height) * .046));
  const x = position.x + width * .046, y = position.y + height * .058;
  function heading(text, left, top, maxWidth, size, weight, color) {
    if (!text) return;
    const id = studioNodeId();
    BOARD.nodes.push({id,type:'heading',text,x:Math.round(left),y:Math.round(top),w:Math.round(maxWidth),
      fontSize:size,fontWeight:weight,fontFamily:'system-ui',letterSpacing:0,lineHeight:1.2,color,z:++TOP_Z});
    return id;
  }
  const displayTitle = page === STUDIO_PACKS.wucui.pages[0]
    ? '乌脆脆 WU CUI CUI' : name;
  const spread = layout === 'spread';
  const titleWidth = width * (spread ? .34 : .91);
  const top = spread ? position.y + height * .36 : y;
  heading(displayTitle,x,top,titleWidth,font,'800','#172033');
  heading(lead,x,top+font*(spread ? 2.9 : 1.38),titleWidth,Math.round(font*.46),'500','#526179');
  if (displayTitle !== name) BOARD.nodes.push({id:studioNodeId(),type:'art-slot',title:'官方吊旗 Logo',
    x:Math.round(x),y:Math.round(y),w:Math.round(width*.16),h:Math.round(height*.13),z:++TOP_Z});
  const items = studioArtSlots(layout,position.x,position.y,width,height);
  items.forEach((box,i) => {
    const label = captions?.[i] || '图片 '+(i+1);
    if (page === STUDIO_PACKS.wucui.pages[1] && i === 1) {
      heading('设计说明\n在这里填写不少于 300 字的设计说明。',box.x,box.y,box.w,Math.round(font*.47),'500','#172033');
      return;
    }
    BOARD.nodes.push({id:studioNodeId(),type:'art-slot',title:label,...box,z:++TOP_Z});
  });
  heading(footer,x,position.y+height*.91,width*.84,Math.round(font*.36),'500','#526179');
  if (index !== null) board.storyPageLabel = heading('P'+storyPageNumber(index),position.x+width*.905,position.y+height*.91,width*.055,
    Math.round(font*.37),'700','#526179');
  return board;
}

async function fillStudioArtSlot(id, file) {
  const node = studioNode(id), board = BOARD, cid = CID;
  if (!node || node.locked || !file || !STUDIO_RASTERS.test(file.name)) return;
  try {
    const asset = await uploadFileboxAsset(file, cid);
    if (board !== BOARD || cid !== CID || !board.nodes.includes(node)) return;
    const image = await studioLoadImage(studioImageUrl(asset.image));
    if (board !== BOARD || cid !== CID || !board.nodes.includes(node)) return;
    pushHistory();
    const ratio = Math.min(node.w/image.naturalWidth,node.h/image.naturalHeight);
    const w = Math.max(1,Math.round(image.naturalWidth*ratio)), h = Math.max(1,Math.round(image.naturalHeight*ratio));
    Object.assign(node,{type:'image', img:asset.image, originalAsset:asset, frameless:true, cutout:true, w,
      x:node.x+Math.round((node.w-w)/2), y:node.y+Math.round((node.h-h)/2)});
    delete node.h;
    renderAll(); saveDebounced();
  } catch (error) { toast(error.message); }
}

function chooseStudioArtSlot(id) {
  const input = document.createElement('input');
  input.type = 'file';
  input.accept = 'image/*,.tif,.tiff,.ico';
  input.onchange = () => fillStudioArtSlot(id,input.files[0]);
  input.click();
}

function openStudioAutoLayout() { openArtboardDrawer('layout'); }

function mountStudioAutoLayout(panel) {
  const pages = studioArtboards();
  if (!pages.length) { panel.textContent = '先从「模板」创建一张展板。'; return; }
  panel.innerHTML = `<form class="story-fields"><div class="workflow-grid">
    <label>展板 <select name="board">${pages.map((page,i) => `<option value="${i}" ${SELECTED.has(page.id)?'selected':''}>${storyPageOrderLabel(i)} · ${esc(storyPageTitle(page))}</option>`).join('')}</select></label>
    <label>版式 <select name="layout">${Object.entries(STUDIO_LAYOUTS).map(([key,[label]]) => `<option value="${key}">${label}</option>`).join('')}</select></label>
    </div><p>使用框内图文，或先选中要排进展板的图文。原图保留完整比例。</p>
    <button class="pill-btn primary">应用排版</button><p class="workflow-error" role="alert"></p></form>`;
  const form = panel.querySelector('form');
  let working = false;
  form.onsubmit = async event => {
    event.preventDefault();
    if (working) return;
    working = true;
    const data = new FormData(form), status = form.querySelector('.workflow-error');
    status.textContent = '';
    try {
    const page = pages[Number(data.get('board'))], layout = data.get('layout');
    if (!page || page.locked) throw new Error('请选择可编辑展板');
    const board = BOARD;
    const types = new Set(['image','heading']);
    const chosen = board.nodes.filter(node => SELECTED.has(node.id) && !node.locked && types.has(node.type));
    const items = chosen.length ? chosen : getNodesInsideContainer(page).filter(node => !node.locked && types.has(node.type));
    if (!items.length) throw new Error('先选择图片和文字，或把图文放到展板里');
    const images = items.filter(node => node.type === 'image' && node.img);
    const headings = items.filter(node => node.type === 'heading');
    const x = page.x+page.w*.05, y = page.y+page.h*.06;
    const spread = layout === 'spread' && headings.length;
    const reserve = headings.length && !spread ? page.h*.27 : 0;
    const rects = studioLayoutRects(layout,x,y+reserve,page.w*.90,page.h*.86-reserve);
    if (!spread && layout === 'spread') Object.assign(rects[0],{x,w:page.w*.90});
    if (images.length > rects.length) throw new Error('此版式容纳 '+rects.length+' 张图，请改用更多图位的版式');
    const sizes = await Promise.all(images.map(node => studioLoadImage(studioImageUrl(node.img))));
    if (BOARD !== board || !form.isConnected) return;
    pushHistory();
    const available = spread ? page.h*.8 : Math.max(34,reserve-14);
    let top = y;
    const textWidth = page.w * (spread ? .33 : .90);
    const styleMap = headings.map((node,i) => ({node, max:Math.min((i===0?.06:.034)*page.h, available/headings.length*.72)}));
    for (const {node,max} of styleMap) {
      const lines = String(node.text || '').split('\n');
      const longest = Math.max(1,...lines.map(line => [...line].length));
      const size = Math.max(8,Math.floor(Math.min(max,textWidth/(Math.min(longest,60)+2),available/headings.length/(1.2*lines.length))));
      const count = lines.reduce((sum,line) => sum+Math.max(1,Math.ceil((line.length+1)*size/textWidth)),0);
      Object.assign(node,{x:Math.round(x),y:Math.round(top),w:Math.round(textWidth),fontSize:size,lineHeight:1.2,angle:0});
      top += count*size*1.2+Math.max(5,page.h*.008);
    }
    images.forEach((node,i) => {
      const box = rects[i], image = sizes[i], ratio = Math.min(box.w/image.naturalWidth,box.h/image.naturalHeight);
      const w = image.naturalWidth*ratio, h = image.naturalHeight*ratio;
      Object.assign(node,{x:Math.round(box.x+(box.w-w)/2),y:Math.round(box.y+(box.h-h)/2),w:Math.round(w),angle:0,frameless:true});
    });
    page.layout = layout;
    renderAll(); saveDebounced(); focusWorkspaceNode(page.id); toast('已应用图文排版');
    } catch (error) { status.textContent = error.message; }
    finally { working = false; }
  };
}

// SoloStylist 1.0.23 — only the standalone print-area renderer (see solo.LICENSE.txt).
// Coordinates use the 627px reference tile, independent of the sheet resolution.
const PHOTO_SCENES = {
  cotton: {label:'纯棉 T 恤',photo:[0,199,148,231,280],surface:'#ffffff'},
  kraft: {label:'咖啡自立袋',photo:[1,181,130,268,375],surface:'#ffffff'},
  glaze: {label:'釉面陶瓷杯',photo:[2,119,176,297,308],surface:'#ffffff',curve:true},
  linen: {label:'日光帆布袋',photo:[3,161,288,290,262],surface:'#ffffff'}
};
let photoSheet;
async function studioPhotoScene(preset,image,settings={}) {
  photoSheet ??= studioLoadImage('/media/scripts/mockup-scenes.png').catch(error=>{photoSheet=null;throw error});
  const sheet=await photoSheet;
  const [tile,...box]=preset.photo;
  const canvas=document.createElement('canvas'), size=Math.floor(sheet.width/2);
  canvas.width=canvas.height=size;
  const ctx=canvas.getContext('2d');
  ctx.drawImage(sheet,tile%2*size+1,(tile>>1)*size+1,size-2,size-2,0,0,size,size);
  if(!image) return canvas;
  const [x,y,w,h]=box.map(n=>Math.round(n*size/627));
  const {fit='contain',zoom=1,dx=0,dy=0,ink=1,white=false}=settings;
  const width=preset.curve?Math.round(w*1.23):w;
  const area={id:'front',fit,transformMode:'flat',clipPath:{rect:{x:0,y:0,width,height:h}}};
  const print=await SoloMockup.renderArtworkToCanvas(image,area,{
    artworkTransform:{scale:zoom,offsetX:dx*width,offsetY:dy*h}
  });
  if(white){
    const c=print.getContext('2d'), pixels=c.getImageData(0,0,width,h), d=pixels.data;
    for(let i=0;i<d.length;i+=4) d[i+3]*=Math.min(1,(255-Math.min(d[i],d[i+1],d[i+2]))/28);
    c.putImageData(pixels,0,0);
  }
  ctx.save();
  ctx.globalCompositeOperation='multiply';
  ctx.globalAlpha=ink;
  if(!preset.curve) ctx.drawImage(print,x,y);
  else {
    // Project the print around the cylindrical front of the cup.
    const u=i=>width*(.5+.5*Math.asin(.87*(2*i/w-1))/Math.asin(.87));
    for(let i=0;i<w;i++){
      const rise=Math.round(9*size/627*(2*i/w-1)**2);
      ctx.drawImage(print,u(i),0,u(i+1)-u(i),h,x+i,y-rise,1,h);
    }
  }
  ctx.restore();
  // Restore directional sheen over dark ink, without changing unprinted areas.
  ctx.save();
  ctx.beginPath();ctx.rect(x,y-(preset.curve?12:0),w,h+12);ctx.clip();
  ctx.globalCompositeOperation='lighten';
  ctx.globalAlpha=preset.curve ? .19 : .075;
  ctx.drawImage(sheet,tile%2*size+1,(tile>>1)*size+1,size-2,size-2,0,0,size,size);
  ctx.restore();
  return canvas;
}

async function updatePhotoShelf(panel){
  const shelf=panel.querySelector('[data-photo-shelf]');
  if(!shelf) return;
  const node=BOARD?.nodes.find(n=>SELECTED.has(n.id)&&((n.type==='image'&&n.img)||n.type==='artboard'));
  const stamp=JSON.stringify([CID,BOARD?.id,node?.id,node?.img,node?.w,node?.h]);
  if(shelf.dataset.stamp===stamp) return;
  shelf.dataset.stamp=stamp;
  shelf.innerHTML=`<strong>摄影风样机</strong><div class="mockup-grid photo-grid"></div>`;
  const grid=shelf.lastElementChild;
  let image;
  try{
    if(node) image=await (node.img?studioLoadImage(studioImageUrl(node.img)):
      studioArtboardImage(node,Math.min(1,900/Math.max(node.w,node.h)),false,'canvas'));
    for(const [key,preset] of Object.entries(PHOTO_SCENES)){
      if(!grid.isConnected) return;
      const btn=document.createElement('button');
      btn.type='button'; btn.dataset.scene=key;
      btn.append(await studioPhotoScene(preset,image),preset.label);
      btn.onclick=()=>openStudioMockup(key);
      grid.append(btn);
    }
  }catch(error){grid.textContent='预览失败 · '+error.message;delete shelf.dataset.stamp;}
}

const STUDIO_MOCKUPS = {
  ...PHOTO_SCENES,
  pouch:{label:'软袋 · 热封包装', surface:'#f6ebd5', print:[276,100,328,436], path:'M252 58 Q440 64 628 58 L626 109 Q650 250 627 532 L633 582 Q440 573 247 582 L253 532 Q230 250 254 109 Z'},
  bottle:{label:'瓶装 · 环绕标签',surface:'#fff7de', print:[311,219,258,265], path:'M355 113 H525 C525 160 570 149 574 205 V528 Q574 580 534 583 Q440 597 346 583 Q306 580 306 528 V205 C310 149 355 160 355 113 Z'},
  display:{label:'商超 · 立牌',surface:'#ffffff',print:[280,57,320,463],path:'M280 57 H600 V520 H280 Z'},
  shirt:{label:'服装 · 落肩 T 恤',surface:'#f6f6f4',print:[314,161,252,301],path:'M359 54 Q440 105 521 54 L632 94 L732 235 L620 301 L593 259 L605 568 Q440 591 275 568 L287 259 L260 301 L148 235 L248 94 Z'},
  pillow:{label:'织物 · 抱枕',surface:'#f5eee0',print:[242,122,396,396],path:'M190 71 Q244 92 296 73 Q440 48 584 73 Q636 92 690 71 Q672 122 691 170 Q726 322 691 470 Q672 518 690 569 Q636 548 584 567 Q440 592 296 567 Q244 548 190 569 Q208 518 189 470 Q154 322 189 170 Q208 122 190 71 Z'},
  apron:{label:'餐厨 · 围裙',surface:'#e3c19b',print:[319,176,242,206],path:'M335 109 H545 Q549 246 632 261 L657 572 Q440 596 223 572 L248 261 Q331 246 335 109 Z'},
  poster:{label:'画廊海报 · 斜角木框', quad:[[.305,.10],[.735,.20],[.69,.82],[.23,.71]], rim:19, depth:[11,14], background:['#eae7e0','#968b7d'], surface:'#29241f'},
  carton:{label:'礼盒包装 · 侧面立体', quad:[[.29,.27],[.70,.19],[.70,.73],[.29,.83]], rim:2, depth:[115,-92], background:['#f8f1e8','#baa691'], surface:'#835a3e'},
  tablet:{label:'应用界面 · 平板样机', quad:[[.21,.26],[.81,.18],[.83,.72],[.23,.80]], rim:25, depth:[8,12], background:['#d7e1e6','#8494a2'], surface:'#23272c'},
  cards:{label:'品牌名片 · 纸张叠层', quad:[[.24,.35],[.71,.22],[.80,.63],[.32,.78]], rim:3, depth:[12,22], background:['#eeedef','#a79cab'], surface:'#73667a'},
};

function studioMockupScene(preset, tint) {
  const canvas = document.createElement('canvas');
  canvas.width = 1760; canvas.height = 1280;
  const ctx = canvas.getContext('2d');
  const light = ctx.createRadialGradient(550,310,20,780,630,1100);
  light.addColorStop(0,preset.background[0]); light.addColorStop(1,preset.background[1]);
  ctx.fillStyle = light; ctx.fillRect(0,0,canvas.width,canvas.height);
  const corners = preset.quad.map(([x,y]) => [x*canvas.width,y*canvas.height]);
  const center = [corners.reduce((v,p) => v+p[0]/4,0),corners.reduce((v,p) => v+p[1]/4,0)];
  const rim = corners.map(([x,y]) => [x+Math.sign(x-center[0])*preset.rim,y+Math.sign(y-center[1])*preset.rim]);
  const shifted = rim.map(([x,y]) => [x+preset.depth[0],y+preset.depth[1]]);
  function polygon(points, color) {
    ctx.beginPath(); points.forEach(([x,y],i) => i ? ctx.lineTo(x,y) : ctx.moveTo(x,y)); ctx.closePath();
    ctx.fillStyle = color; ctx.fill();
  }
  ctx.shadowColor = 'rgba(40,31,30,.36)'; ctx.shadowOffsetX = 28; ctx.shadowOffsetY = 46; ctx.shadowBlur = 74;
  polygon(shifted,tint); ctx.shadowColor = 'transparent'; ctx.shadowOffsetX = ctx.shadowOffsetY = 0;
  polygon([rim[0],rim[1],shifted[1],shifted[0]],tint);
  polygon([rim[1],rim[2],shifted[2],shifted[1]],preset.surface);
  polygon([rim[2],rim[3],shifted[3],shifted[2]],preset.surface);
  polygon(rim,tint); polygon(corners,'#fff');
  return canvas;
}

// Surface paths and print bounds share an 880 × 640 coordinate system.
function studioSurface(key,tint,image,settings,resolution=2) {
  const preset=STUDIO_MOCKUPS[key], canvas=document.createElement('canvas');
  canvas.width=Math.round(880*resolution); canvas.height=Math.round(640*resolution);
  const c=canvas.getContext('2d');
  c.scale(resolution,resolution);
  const fill=(color,x,y,w,h)=>{c.fillStyle=color;c.fillRect(x,y,w,h)};
  const ramp=(x,y,w,h,colors)=>{
    const g=c.createLinearGradient(x,y,x+w,y+h);
    colors.forEach((color,i)=>g.addColorStop(i/(colors.length-1),color));return g;
  };
  const line=(path,color,width)=>{
    c.strokeStyle=color;c.lineWidth=width;c.stroke(new Path2D(path));
  };
  const shadow=(blur,dx,dy)=>{
    c.shadowColor=blur?'#30241c55':'transparent'; c.shadowBlur=blur*resolution;
    c.shadowOffsetX=dx*resolution;c.shadowOffsetY=dy*resolution;
  };
  const bottle=key==='bottle', foil=key==='pouch', flat=key==='display';
  const [x,y,w,h]=preset.print;
  const body=new Path2D(preset.path);
  fill(ramp(0,0,360,660,['#fdfaf5','#eae6df','#c7bfb4']),0,0,880,640);
  if (key==='apron') {
    shadow(8,4,6);
    for (const path of ['M355 119 C355 -11 525 -11 525 119','M265 277 Q184 260 98 356 M615 277 Q696 260 782 356']){
      line(path,tint,23); line(path,'#21130025',21);
    }
  }
  if (flat) {
    shadow(25,14,18);fill('#635c53',262,540,356,17);shadow(0,0,0);
    fill('#dedad6',262,533,356,12);
    fill(ramp(410,0,60,0,['#524f49','#e0dfde','#625b53']),410,470,60,68);
    fill('#8b847d',597,60,9,462);
  }
  if (bottle || flat) {
    fill(ramp(0,0,0,110,['#ffffff00','#fff3']),0,432,880,208);
    c.beginPath();c.ellipse(475,bottle?580:560,200,18,0,0,Math.PI*2);
    c.fillStyle='#4a362922';c.fill();
  }
  shadow(flat?10:29,14,21);
  c.fillStyle=bottle?'#684126':tint;c.fill(body);shadow(0,0,0);
  c.save();c.clip(body);
  if (bottle) fill(ramp(0,105,0,493,['#382515','#b37531','#855024','#43270d','#291807']),300,98,280,500);
  if (image) {
    const tex=document.createElement('canvas');
    tex.width=2*w; tex.height=2*h;
    const p=tex.getContext('2d');
    if (bottle) {p.fillStyle=tint;p.fillRect(0,0,tex.width,tex.height)}
    const scale=(settings.fit==='cover'?Math.max:Math.min)(tex.width/image.width,tex.height/image.height)*settings.zoom;
    const dw=image.width*scale, dh=image.height*scale;
    p.imageSmoothingQuality='high';
    p.drawImage(image,(tex.width-dw)/2+settings.dx*tex.width,(tex.height-dh)/2+settings.dy*tex.height,dw,dh);
    if (flat) c.drawImage(tex,x,y,w,h);
    else for(let i=0;i<tex.width;i++) {
      // Inverse projection keeps neighbouring strips contiguous at the cylinder edges.
      const u=i/tex.width, t=u*2-1;
      const arc=bottle?Math.asin(.98*t)/Math.asin(.98):t;
      const edge=bottle?12*t*t:key==='pillow'?14*t*t:foil?5*t*t:1.8*Math.sin(u*17);
      c.drawImage(tex,Math.min(tex.width-1,(arc+1)*w),0,1,tex.height,x+i/2,y+(bottle?-edge:edge),.5,h+(bottle?0:-2*edge));
    }
    tex.width=tex.height=0;
  } else {
    fill(bottle?'#fbfaf1':'#ffffff55',x,y,w,h);
    c.beginPath();c.arc(440,y+h*.44,Math.min(w,h)*.24,0,Math.PI*2);
    c.fillStyle='#276e63';c.fill();
    fill('#283829',440-w*.23,y+h*.73,w*.46,9);
    fill('#28382980',440-w*.14,y+h*.8,w*.28,5);
  }
  if (foil || bottle || key==='pillow') {
    const colors=bottle?['#120600ae','#fff4','#fff1','#fff0','#33180709','#1b0e0145','#10040096']:
      ['#26150961','#ffffff29','#fff0','#fff0','#3419050e','#2e190257'];
    fill(ramp(x-(bottle?5:35),0,w+(bottle?10:70),0,colors),100,0,700,640);
  }
  if (!flat && !bottle) {
    for (const [a,b,d,e] of [[255,90,331,400],[603,90,521,460],[250,560,266,255],[670,540,575,302]]) {
      c.save();c.translate(a,b); c.rotate(Math.atan2(e-b,d-a));
      c.scale(Math.hypot(d-a,e-b),foil?10:30);
      const g=c.createRadialGradient(0,0,0,0,0,1);
      g.addColorStop(0,foil?'#45280044':'#261a122b');g.addColorStop(1,'#44200000');
      fill(g,-1,-1,2,2);c.restore();
    }
    fill(ramp(0,60,0,520,['#37260926','#fff1','#fff0','#fff0','#42281526']),100,0,710,640);
    c.setLineDash([3,2]); c.strokeStyle='#291a1430';c.lineWidth=3;c.stroke(body);c.setLineDash([]);
  }
  if (foil) {
    for(const top of [59,542]){
      fill('#553b2625',240,top,400,40);
      for(let i=0;i<40;i+=4) fill('#ffffff4d',240,top+i,400,1.5);
    }
    line('M244 105 Q440 114 636 105 M244 536 Q440 526 636 536','#5b341938',3);
  }
  if (key==='shirt') {
    line('M355 55 C372 133 508 133 525 55','#31251f35',19);
    line('M355 55 C372 133 508 133 525 55',tint,13);
    line('M265 559 Q440 579 615 559 M144 217 L264 288 M736 217 L616 288 M248 94 L287 259 M632 94 L593 259','#48393238',2);
  }
  if (key==='apron') {
    shadow(8,2,5);fill(tint,331,407,218,116);shadow(0,0,0);
    line('M335 414 H545 M440 414 V521 M250 558 Q440 581 630 558','#442a1c40',2);
  }
  c.restore();
  if(bottle) {
    fill(ramp(335,0,210,0,['#171617','#66615c','#302e28','#141414']),335,64,210,59);
    for(let i=336;i<545;i+=4) fill('#fff2',i,68,1,48);
    fill('#10080077',335,118,210,5);
  }
  return canvas;
}

function openStudioMockup(key) {
  let preset = STUDIO_MOCKUPS[key];
  const board = BOARD, cid = CID;
  const sources = BOARD.nodes.filter(node => (node.type === 'image' && node.img) || node.type === 'artboard');
  if (!CID || !sources.length) return toast('先上传图稿或创建展板');
  const sourceLabels = typeof studioDisambiguatedLabels === 'function' ? studioDisambiguatedLabels(sources) : null;
  const dialog = showWorkflowDialog(preset.label,`<form>
    <div class="workflow-grid"><label>样机 <select name="scene">${Object.entries(STUDIO_MOCKUPS).map(([id,p])=>`<option value="${id}" ${id===key?'selected':''}>${p.label}</option>`).join('')}</select></label>
    <label>设计稿 <select name="source">${sources.map((node,i) =>
      `<option value="${i}" ${SELECTED.has(node.id)?'selected':''}>${esc(sourceLabels?.get(node.id) || node.title || '图稿 '+(i+1))}</option>`).join('')}</select></label>
    <label>材质底色 <input type="color" name="color" value="${preset.surface}"></label>
    <label>图稿比例 <select name="fit"><option value="contain">完整放入</option><option value="cover">裁切铺满</option></select></label></div>
    <div class="studio-mockup-preview"></div>
    <div data-ink class="workflow-grid" hidden>
      <label>印墨浓度<input type="range" name="ink" min="10" max="100" value="100"></label>
      <label class="workflow-check"><input type="checkbox" name="white"> 淡化白底</label>
    </div>
    <div class="mockup-position"><label>大小<input name="zoom" type="range" min="25" max="200" value="100"></label>
    <label>左右<input name="dx" type="range" min="-50" max="50" value="0"></label>
    <label>上下<input name="dy" type="range" min="-50" max="50" value="0"></label>
    <button type="button" class="pill-btn" data-center>复位</button></div>
    <button class="pill-btn primary">生成样机并放入画布</button><p class="workflow-error" role="alert"></p></form>`);
  const form = dialog.querySelector('form');
  const preview = form.querySelector('.studio-mockup-preview');
  let generation = 0, ready, lastNode, sourceImage;
  const fields=form.elements;
  async function compose() {
    const token = ++generation;
    const node = sources[Number(form.elements.source.value)];
    if(lastNode!==node){
      lastNode=node;
      sourceImage=node.img ? studioLoadImage(studioImageUrl(node.img)) : studioArtboardImage(node,Math.min(1,2400/Math.max(node.w,node.h)),false,'canvas');
    }
    const image=await sourceImage;
    if (token!==generation || !form.isConnected) return null;
    const settings={zoom:fields.zoom.value/100,dx:fields.dx.value/100,dy:fields.dy.value/100,fit:fields.fit.value};
    if(preset.photo) {
      const scene=await studioPhotoScene(preset,image,{...settings,ink:fields.ink.value/100,white:fields.white.checked});
      if(token!==generation || !form.isConnected) return null;
      preview.replaceChildren(scene);
      return {scene,node};
    }
    const scene = preset.print ? studioSurface(key,fields.color.value,image,settings) : studioMockupScene(preset,fields.color.value);
    if(preset.print) {
      preview.replaceChildren(scene);
      return {scene,node};
    }
    const [[ax,ay],[bx,by],,[dx,dy]] = preset.quad;
    const faceWidth = Math.round(Math.hypot((bx-ax)*scene.width,(by-ay)*scene.height));
    const faceHeight = Math.round(Math.hypot((dx-ax)*scene.width,(dy-ay)*scene.height));
    const print = document.createElement('canvas'); print.width=faceWidth; print.height=faceHeight;
    const brush = print.getContext('2d'); brush.fillStyle='#fff'; brush.fillRect(0,0,faceWidth,faceHeight);
    const scale = (form.elements.fit.value==='cover' ? Math.max : Math.min)(faceWidth/image.width,faceHeight/image.height)*settings.zoom;
    brush.drawImage(image,(faceWidth-image.width*scale)/2+settings.dx*faceWidth,(faceHeight-image.height*scale)/2+settings.dy*faceHeight,image.width*scale,image.height*scale);
    const gloss = brush.createLinearGradient(0,0,faceWidth,faceHeight);
    gloss.addColorStop(0,'#ffffff15'); gloss.addColorStop(.59,'#ffffff00'); gloss.addColorStop(1,'#35261721');
    brush.fillStyle = gloss; brush.fillRect(0,0,faceWidth,faceHeight);
    const context = scene.getContext('2d');
    const steps = 100;
    const [tl,tr,br,bl] = preset.quad.map(([x,y]) => [x*scene.width,y*scene.height]);
    const fitX = (left,right,part) => left+(right-left)*part;
    for (let i=0;i<steps;i++) {
      const p = i/steps, q = (i+1)/steps;
      const topX = fitX(tl[0],bl[0],p), topY = fitX(tl[1],bl[1],p);
      const rightX = fitX(tr[0],br[0],p), rightY = fitX(tr[1],br[1],p);
      const nextX = fitX(tl[0],bl[0],q), nextY = fitX(tl[1],bl[1],q);
      context.setTransform((rightX-topX)/faceWidth,(rightY-topY)/faceWidth,nextX-topX,nextY-topY,topX,topY);
      context.drawImage(print,0,p*faceHeight,faceWidth,Math.min(faceHeight-p*faceHeight,faceHeight/steps+1),0,0,faceWidth,1.3);
    }
    context.resetTransform();
    preview.replaceChildren(scene);
    return {scene,node};
  }
  function update() {
    fields.color.parentElement.style.display=preset.photo?'none':'';
    const ink=form.querySelector('[data-ink]');
    ink.hidden=!preset.photo;
    ink.style.display=preset.photo?'grid':'none';
    form.querySelector('.workflow-error').textContent='';
    ready = compose().catch(error => { form.querySelector('.workflow-error').textContent = error.message; return null; });
  }
  form.oninput = () => {
    if(key!==fields.scene.value) {
      key=fields.scene.value; preset=STUDIO_MOCKUPS[key];
      dialog.querySelector('#workflow-title').textContent=preset.label;
      fields.color.value=preset.surface;
    }
    update();
  };
  form.querySelector('[data-center]').onclick=()=>{
    fields.zoom.value=fields.ink.value=100;fields.white.checked=false;fields.dx.value=fields.dy.value=0;update();
  };
  update();
  workflowForm(async () => {
    const result = await ready;
    if (!result || BOARD !== board || CID !== cid) throw new Error('请稍候，样机预览还在生成');
    const title = preset.label + ' · ' + (result.node.title || '图稿');
    const file = await studioPng(result.scene,title);
    dialog.close();
    toast(await placeStudioReference(board.id,{title,file,stage:'视觉与样机'}));
  });
}

/*! Vendored @solostylist/mockup-generator 1.0.23 renderArtworkToCanvas + Babel runtime. MIT, see solo.LICENSE.txt */
var SoloMockup=(()=>{var qn=Object.create;var bt=Object.defineProperty;var Vn=Object.getOwnPropertyDescriptor;var Kn=Object.getOwnPropertyNames;var Jn=Object.getPrototypeOf,Qn=Object.prototype.hasOwnProperty;var he=(a,e)=>()=>(e||a((e={exports:{}}).exports,e),e.exports),Zn=(a,e)=>{for(var r in e)bt(a,r,{get:e[r],enumerable:!0})},Ra=(a,e,r,t)=>{if(e&&typeof e=="object"||typeof e=="function")for(let n of Kn(e))!Qn.call(a,n)&&n!==r&&bt(a,n,{get:()=>e[n],enumerable:!(t=Vn(e,n))||t.enumerable});return a};var _n=(a,e,r)=>(r=a!=null?qn(Jn(a)):{},Ra(e||!a||!a.__esModule?bt(r,"default",{value:a,enumerable:!0}):r,a)),ro=a=>Ra(bt({},"__esModule",{value:!0}),a);var Nt=he((ji,at)=>{function eo(a,e){this.v=a,this.k=e}at.exports=eo,at.exports.__esModule=!0,at.exports.default=at.exports});var Xt=he((Fi,Me)=>{function kt(a,e,r,t){var n=Object.defineProperty;try{n({},"",{})}catch{n=0}Me.exports=kt=function(l,i,u,v){function s(f,c){kt(l,f,function(d){return this._invoke(f,c,d)})}i?n?n(l,i,{value:u,enumerable:!v,configurable:!v,writable:!v}):l[i]=u:(s("next",0),s("throw",1),s("return",2))},Me.exports.__esModule=!0,Me.exports.default=Me.exports,kt(a,e,r,t)}Me.exports=kt,Me.exports.__esModule=!0,Me.exports.default=Me.exports});var Yt=he((Di,ke)=>{var ye=Xt();function Ha(){var a,e,r=typeof Symbol=="function"?Symbol:{},t=r.iterator||"@@iterator",n=r.toStringTag||"@@toStringTag";function o(d,m,h,w){var p=m&&m.prototype instanceof i?m:i,S=Object.create(p.prototype);return ye(S,"_invoke",(function(k,C,b){var M,y,g,I=0,R=b||[],P=!1,x={p:0,n:0,v:a,a:O,f:O.bind(a,4),d:function(L,E){return M=L,y=0,g=a,x.n=E,l}};function O(T,L){for(y=T,g=L,e=0;!P&&I&&!E&&e<R.length;e++){var E,A=R[e],D=x.p,G=A[2];T>3?(E=G===L)&&(g=A[(y=A[4])?5:(y=3,3)],A[4]=A[5]=a):A[0]<=D&&((E=T<2&&D<A[1])?(y=0,x.v=L,x.n=A[1]):D<G&&(E=T<3||A[0]>L||L>G)&&(A[4]=T,A[5]=L,x.n=G,y=0))}if(E||T>1)return l;throw P=!0,L}return function(T,L,E){if(I>1)throw TypeError("Generator is already running");for(P&&L===1&&O(L,E),y=L,g=E;(e=y<2?a:g)||!P;){M||(y?y<3?(y>1&&(x.n=-1),O(y,g)):x.n=g:x.v=g);try{if(I=2,M){if(y||(T="next"),e=M[T]){if(!(e=e.call(M,g)))throw TypeError("iterator result is not an object");if(!e.done)return e;g=e.value,y<2&&(y=0)}else y===1&&(e=M.return)&&e.call(M),y<2&&(g=TypeError("The iterator does not provide a '"+T+"' method"),y=1);M=a}else if((e=(P=x.n<0)?g:k.call(C,x))!==l)break}catch(A){M=a,y=1,g=A}finally{I=1}}return{value:e,done:P}}})(d,h,w),!0),S}var l={};function i(){}function u(){}function v(){}e=Object.getPrototypeOf;var s=[][t]?e(e([][t]())):(ye(e={},t,function(){return this}),e),f=v.prototype=i.prototype=Object.create(s);function c(d){return Object.setPrototypeOf?Object.setPrototypeOf(d,v):(d.__proto__=v,ye(d,n,"GeneratorFunction")),d.prototype=Object.create(f),d}return u.prototype=v,ye(f,"constructor",v),ye(v,"constructor",u),u.displayName="GeneratorFunction",ye(v,n,"GeneratorFunction"),ye(f),ye(f,n,"Generator"),ye(f,t,function(){return this}),ye(f,"toString",function(){return"[object Generator]"}),(ke.exports=Ha=function(){return{w:o,m:c}},ke.exports.__esModule=!0,ke.exports.default=ke.exports)()}ke.exports=Ha,ke.exports.__esModule=!0,ke.exports.default=ke.exports});var qt=he((Ui,nt)=>{var to=Nt(),zt=Xt();function Wt(a,e){function r(n,o,l,i){try{var u=a[n](o),v=u.value;return v instanceof to?e.resolve(v.v).then(function(s){r("next",s,l,i)},function(s){r("throw",s,l,i)}):e.resolve(v).then(function(s){u.value=s,l(u)},function(s){return r("throw",s,l,i)})}catch(s){i(s)}}var t;this.next||(zt(Wt.prototype),zt(Wt.prototype,typeof Symbol=="function"&&Symbol.asyncIterator||"@asyncIterator",function(){return this})),zt(this,"_invoke",function(n,o,l){function i(){return new e(function(u,v){r(n,l,u,v)})}return t=t?t.then(i,i):i()},!0)}nt.exports=Wt,nt.exports.__esModule=!0,nt.exports.default=nt.exports});var Vt=he((Gi,ot)=>{var ao=Yt(),no=qt();function oo(a,e,r,t,n){return new no(ao().w(a,e,r,t),n||Promise)}ot.exports=oo,ot.exports.__esModule=!0,ot.exports.default=ot.exports});var Ba=he((Hi,it)=>{var io=Vt();function lo(a,e,r,t,n){var o=io(a,e,r,t,n);return o.next().then(function(l){return l.done?l.value:o.next()})}it.exports=lo,it.exports.__esModule=!0,it.exports.default=it.exports});var $a=he((Bi,lt)=>{function uo(a){var e=Object(a),r=[];for(var t in e)r.unshift(t);return function n(){for(;r.length;)if((t=r.pop())in e)return n.value=t,n.done=!1,n;return n.done=!0,n}}lt.exports=uo,lt.exports.__esModule=!0,lt.exports.default=lt.exports});var Na=he(($i,Ae)=>{function Kt(a){"@babel/helpers - typeof";return Ae.exports=Kt=typeof Symbol=="function"&&typeof Symbol.iterator=="symbol"?function(e){return typeof e}:function(e){return e&&typeof Symbol=="function"&&e.constructor===Symbol&&e!==Symbol.prototype?"symbol":typeof e},Ae.exports.__esModule=!0,Ae.exports.default=Ae.exports,Kt(a)}Ae.exports=Kt,Ae.exports.__esModule=!0,Ae.exports.default=Ae.exports});var Xa=he((Ni,ut)=>{var vo=Na().default;function fo(a){if(a!=null){var e=a[typeof Symbol=="function"&&Symbol.iterator||"@@iterator"],r=0;if(e)return e.call(a);if(typeof a.next=="function")return a;if(!isNaN(a.length))return{next:function(){return a&&r>=a.length&&(a=void 0),{value:a&&a[r++],done:!a}}}}throw new TypeError(vo(a)+" is not iterable")}ut.exports=fo,ut.exports.__esModule=!0,ut.exports.default=ut.exports});var za=he((Xi,Se)=>{var ho=Nt(),so=Yt(),co=Ba(),mo=Vt(),po=qt(),go=$a(),Ya=Xa();function Jt(){"use strict";var a=so(),e=a.m(Jt),r=(Object.getPrototypeOf?Object.getPrototypeOf(e):e.__proto__).constructor;function t(l){var i=typeof l=="function"&&l.constructor;return!!i&&(i===r||(i.displayName||i.name)==="GeneratorFunction")}var n={throw:1,return:2,break:3,continue:3};function o(l){var i,u;return function(v){i||(i={stop:function(){return u(v.a,2)},catch:function(){return v.v},abrupt:function(f,c){return u(v.a,n[f],c)},delegateYield:function(f,c,d){return i.resultName=c,u(v.d,Ya(f),d)},finish:function(f){return u(v.f,f)}},u=function(f,c,d){v.p=i.prev,v.n=i.next;try{return f(c,d)}finally{i.next=v.n}}),i.resultName&&(i[i.resultName]=v.v,i.resultName=void 0),i.sent=v.v,i.next=v.n;try{return l.call(this,i)}finally{v.p=i.prev,v.n=i.next}}}return(Se.exports=Jt=function(){return{wrap:function(u,v,s,f){return a.w(o(u),v,s,f&&f.reverse())},isGeneratorFunction:t,mark:a.m,awrap:function(u,v){return new ho(u,v)},AsyncIterator:po,async:function(u,v,s,f,c){return(t(v)?mo:co)(o(u),v,s,f,c)},keys:go,values:Ya}},Se.exports.__esModule=!0,Se.exports.default=Se.exports)()}Se.exports=Jt,Se.exports.__esModule=!0,Se.exports.default=Se.exports});var qa=he((Yi,Wa)=>{var At=za()();Wa.exports=At;try{regeneratorRuntime=At}catch{typeof globalThis=="object"?globalThis.regeneratorRuntime=At:Function("r","regeneratorRuntime = r")(At)}});var si={};Zn(si,{renderArtworkToCanvas:()=>wa});function La(a){if(Array.isArray(a))return a}function ja(a,e){var r=a==null?null:typeof Symbol<"u"&&a[Symbol.iterator]||a["@@iterator"];if(r!=null){var t,n,o,l,i=[],u=!0,v=!1;try{if(o=(r=r.call(a)).next,e===0){if(Object(r)!==r)return;u=!1}else for(;!(u=(t=o.call(r)).done)&&(i.push(t.value),i.length!==e);u=!0);}catch(s){v=!0,n=s}finally{try{if(!u&&r.return!=null&&(l=r.return(),Object(l)!==l))return}finally{if(v)throw n}}return i}}function tt(a,e){(e==null||e>a.length)&&(e=a.length);for(var r=0,t=Array(e);r<e;r++)t[r]=a[r];return t}function Mt(a,e){if(a){if(typeof a=="string")return tt(a,e);var r={}.toString.call(a).slice(8,-1);return r==="Object"&&a.constructor&&(r=a.constructor.name),r==="Map"||r==="Set"?Array.from(a):r==="Arguments"||/^(?:Ui|I)nt(?:8|16|32)(?:Clamped)?Array$/.test(r)?tt(a,e):void 0}}function Fa(){throw new TypeError(`Invalid attempt to destructure non-iterable instance.
In order to be iterable, non-array objects must have a [Symbol.iterator]() method.`)}function ne(a,e){return La(a)||ja(a,e)||Mt(a,e)||Fa()}function Da(a,e,r,t,n,o,l){try{var i=a[o](l),u=i.value}catch(v){return void r(v)}i.done?e(u):Promise.resolve(u).then(t,n)}function Jr(a){return function(){var e=this,r=arguments;return new Promise(function(t,n){var o=a.apply(e,r);function l(u){Da(o,t,n,l,i,"next",u)}function i(u){Da(o,t,n,l,i,"throw",u)}l(void 0)})}}function Yr(a){"@babel/helpers - typeof";return Yr=typeof Symbol=="function"&&typeof Symbol.iterator=="symbol"?function(e){return typeof e}:function(e){return e&&typeof Symbol=="function"&&e.constructor===Symbol&&e!==Symbol.prototype?"symbol":typeof e},Yr(a)}function Ua(a,e){if(Yr(a)!="object"||!a)return a;var r=a[Symbol.toPrimitive];if(r!==void 0){var t=r.call(a,e||"default");if(Yr(t)!="object")return t;throw new TypeError("@@toPrimitive must return a primitive value.")}return(e==="string"?String:Number)(a)}function Ga(a){var e=Ua(a,"string");return Yr(e)=="symbol"?e:e+""}function Te(a,e,r){return(e=Ga(e))in a?Object.defineProperty(a,e,{value:r,enumerable:!0,configurable:!0,writable:!0}):a[e]=r,a}var _=_n(qa(),1);function Va(a){if(Array.isArray(a))return tt(a)}function Ka(a){if(typeof Symbol<"u"&&a[Symbol.iterator]!=null||a["@@iterator"]!=null)return Array.from(a)}function Ja(){throw new TypeError(`Invalid attempt to spread non-iterable instance.
In order to be iterable, non-array objects must have a [Symbol.iterator]() method.`)}function se(a){return Va(a)||Ka(a)||Mt(a)||Ja()}function Qa(a,e){var r=Object.keys(a);if(Object.getOwnPropertySymbols){var t=Object.getOwnPropertySymbols(a);e&&(t=t.filter(function(n){return Object.getOwnPropertyDescriptor(a,n).enumerable})),r.push.apply(r,t)}return r}function Za(a){for(var e=1;e<arguments.length;e++){var r=arguments[e]!=null?arguments[e]:{};e%2?Qa(Object(r),!0).forEach(function(t){Te(a,t,r[t])}):Object.getOwnPropertyDescriptors?Object.defineProperties(a,Object.getOwnPropertyDescriptors(r)):Qa(Object(r)).forEach(function(t){Object.defineProperty(a,t,Object.getOwnPropertyDescriptor(r,t))})}return a}function _a(a,e){var r,t,n;if(a.embroideryType!=="none"){var o=a.embroideryType==="puff",l=a.embroideryType==="flat"||o,i=!a.embroideryType&&!!(a.embroiderySettings||e.colorMapping);if(!(!l&&!i))return Za(Za({mode:(r=(t=a.embroiderySettings)===null||t===void 0?void 0:t.mode)!==null&&r!==void 0?r:"standard",technique:o?"puff":"flat"},e.colorMapping?{colorMapping:e.colorMapping}:{}),(n=a.embroiderySettings)!==null&&n!==void 0&&n.threadCatalog?{threadCatalog:a.embroiderySettings.threadCatalog}:{})}}var Be=function(e){var r;return(r=e.printAreas)!==null&&r!==void 0&&r.length?e.printAreas:e.printArea?[e.printArea]:[]},St=function(e){var r,t,n=Be(e);return(r=(t=n.find(function(o){return o.id===e.printArea.id}))!==null&&t!==void 0?t:n[0])!==null&&r!==void 0?r:e.printArea},Qt=function(e,r){var t;return r&&(t=Be(e).find(function(n){return n.id===r}))!==null&&t!==void 0?t:St(e)};var $e=function(e){var r=e.points.map(function(l){return l.x}),t=e.points.map(function(l){return l.y}),n=Math.min.apply(Math,se(r)),o=Math.min.apply(Math,se(t));return{x:n,y:o,width:Math.max.apply(Math,se(r))-n,height:Math.max.apply(Math,se(t))-o}};var Zt=function(e,r,t){return{x:t.x+e.x*t.width/r.width,y:t.y+e.y*t.height/r.height,width:e.width*t.width/r.width,height:e.height*t.height/r.height,rotation:e.rotation}};var Ne=function(e,r,t){var n=arguments.length>3&&arguments[3]!==void 0?arguments[3]:"contain";if(n==="stretch")return t;var o=n==="cover"?Math.max(t.width/e,t.height/r):Math.min(t.width/e,t.height/r),l=e*o,i=r*o;return{x:t.x+(t.width-l)/2,y:t.y+(t.height-i)/2,width:l,height:i}};var we={logicalThreadWidth:3.6,logicalRowPitch:3,minStitchLength:5,targetStitchLength:12,maxStitchLength:18,edgeInset:.8,lightVector:{x:-.55,y:-.75,z:.35},highlightStrength:.26,grooveStrength:.15,contactShadowStrength:.08,maxRouteJump:24,materialScaleInteractive:1,materialScaleFinal:2,maxMaterialPixels:4194304,bodyOpacity:.98,edgeSoftness:.5,needleReliefStrength:.1,materialVersion:"2.2.0"},rn=function(e){return[e.materialVersion,e.logicalThreadWidth,e.logicalRowPitch,e.targetStitchLength,e.minStitchLength,e.maxStitchLength,e.edgeInset,e.maxRouteJump,e.lightVector.x,e.lightVector.y,e.lightVector.z,e.highlightStrength,e.grooveStrength,e.contactShadowStrength,e.bodyOpacity,e.edgeSoftness,e.needleReliefStrength,e.materialScaleInteractive,e.materialScaleFinal,e.maxMaterialPixels].join("_")};var yo=768,wo=2048,Qr=function(e,r){var t=Math.max(1,Math.ceil(e)),n=Math.max(1,Math.ceil(r));if(typeof document<"u"&&typeof document.createElement=="function"){var o=document.createElement("canvas");return o.width=t,o.height=n,o}if(typeof OffscreenCanvas<"u")return new OffscreenCanvas(t,n);throw new Error("Canvas creation environment not available")},bo=function(e,r,t,n){for(var o=t*n,l=new Uint8Array(o*3),i=new Float32Array(o*3),u=0;u<o;u++){var v=u*4,s=u*3;i[s]=e[v],i[s+1]=e[v+1],i[s+2]=e[v+2]}for(var f=2,c=45,d=0;d<n;d++)for(var m=d*t,h=0;h<t;h++){var w=m+h;if(!(r[w]<16)){for(var p=i[w*3],S=i[w*3+1],k=i[w*3+2],C=0,b=0,M=0,y=0,g=Math.max(0,h-f),I=Math.min(t-1,h+f),R=g;R<=I;R++){var P=m+R;if(!(r[P]<16)){var x=i[P*3],O=i[P*3+1],T=i[P*3+2],L=Math.max(Math.abs(p-x),Math.abs(S-O),Math.abs(k-T));if(L<=c){var E=1-L/(c*1.5);C+=x*E,b+=O*E,M+=T*E,y+=E}}}y>0&&(i[w*3]=C/y,i[w*3+1]=b/y,i[w*3+2]=M/y)}}for(var A=0;A<t;A++)for(var D=0;D<n;D++){var G=D*t+A;if(!(r[G]<16)){for(var N=i[G*3],X=i[G*3+1],Y=i[G*3+2],F=0,U=0,j=0,H=0,Q=Math.max(0,D-f),$=Math.min(n-1,D+f),or=Q;or<=$;or++){var rr=or*t+A;if(!(r[rr]<16)){var ir=i[rr*3],z=i[rr*3+1],lr=i[rr*3+2],er=Math.max(Math.abs(N-ir),Math.abs(X-z),Math.abs(Y-lr));if(er<=c){var tr=1-er/(c*1.5);F+=ir*tr,U+=z*tr,j+=lr*tr,H+=tr}}}var J=G*3;H>0?(l[J]=Math.round(F/H),l[J+1]=Math.round(U/H),l[J+2]=Math.round(j/H)):(l[J]=Math.round(N),l[J+1]=Math.round(X),l[J+2]=Math.round(Y))}}return l},_t=function(e,r){var t=arguments.length>2&&arguments[2]!==void 0?arguments[2]:"interactive",n=e.width,o=e.height;if(n<=0||o<=0)throw new Error("Invalid source canvas dimensions for embroidery preparation");var l=n,i=o,u=Math.max(n,o),v=t==="interactive"?yo:wo;if(u>v){var s=v/u;l=Math.max(1,Math.round(n*s)),i=Math.max(1,Math.round(o*s))}var f=e.getContext("2d");if(f&&typeof f.getImageData=="function")try{f.getImageData(0,0,1,1)}catch{throw new Error("Unable to apply embroidery effect: canvas pixel readback is restricted (tainted canvas). Use CORS-safe artwork sources to preserve artwork rendering integrity.")}var c=Qr(l,i),d=c.getContext("2d");if(!d)throw new Error("Unable to create working canvas context for embroidery");d.drawImage(e,0,0,l,i);var m;if(typeof d.getImageData=="function")try{m=d.getImageData(0,0,l,i)}catch{throw new Error("Unable to apply embroidery effect: canvas pixel readback is restricted (tainted canvas). Use CORS-safe artwork sources to preserve artwork rendering integrity.")}else{var h=new Uint8ClampedArray(l*i*4);m={data:h,width:l,height:i}}for(var w=m.data,p=l*i,S=new Uint8Array(p),k=0;k<p;k++)S[k]=w[k*4+3];var C;return r==="unlimited-color"&&(C=bo(w,S,l,i)),{sourceCanvas:e,workingCanvas:c,width:l,height:i,scaleX:n/l,scaleY:o/i,imageData:m,alphaMask:S,smoothedRgb:C}};var ra=function(e,r){var t=arguments.length>2&&arguments[2]!==void 0?arguments[2]:2;if(e.length===0||r<=0)return[];var n="region",o=2;typeof t=="number"?o=t:Yr(t)==="object"&&(t.policy&&(n=t.policy,o=n==="artwork"?3:2),typeof t.minSpread=="number"&&(o=t.minSpread));for(var l={points:e,count:e.length/3},i=[l],u=function(){for(var s=-1,f=-1,c=0,d=0;d<i.length;d++){var m=i[d];if(!(m.count<2)){for(var h=255,w=0,p=255,S=0,k=255,C=0,b=m.points,M=0;M<b.length;M+=3){var y=b[M],g=b[M+1],I=b[M+2];y<h&&(h=y),y>w&&(w=y),g<p&&(p=g),g>S&&(S=g),I<k&&(k=I),I>C&&(C=I)}var R=w-h,P=S-p,x=C-k,O=Math.max(R,P,x);O>f&&(f=O,s=d,R>=P&&R>=x?c=0:P>=x?c=1:c=2)}}if(s===-1||f<=o)return 1;for(var T=i[s],L=T.points,E=[],A=0;A<L.length;A+=3)E.push({r:L[A],g:L[A+1],b:L[A+2]});n==="artwork"?c===0?E.sort(function(F,U){return F.r-U.r}):c===1?E.sort(function(F,U){return F.g-U.g}):E.sort(function(F,U){return F.b-U.b}):E.sort(function(F,U){return c===0?F.r-U.r||F.g-U.g||F.b-U.b:c===1?F.g-U.g||F.r-U.r||F.b-U.b:F.b-U.b||F.r-U.r||F.g-U.g});for(var D=Math.floor(E.length/2),G=[],N=0;N<D;N++)G.push(E[N].r,E[N].g,E[N].b);for(var X=[],Y=D;Y<E.length;Y++)X.push(E[Y].r,E[Y].g,E[Y].b);i.splice(s,1,{points:G,count:G.length/3},{points:X,count:X.length/3})};i.length<r&&!u(););return i.filter(function(v){return v.count>0}).map(function(v){for(var s=0,f=0,c=0,d=v.points,m=v.count||1,h=0;h<d.length;h+=3)s+=d[h],f+=d[h+1],c+=d[h+2];return{color:{r:Math.round(s/m),g:Math.round(f/m),b:Math.round(c/m)},pixelCount:v.count}})};function ta(a,e){var r=typeof Symbol<"u"&&a[Symbol.iterator]||a["@@iterator"];if(!r){if(Array.isArray(a)||(r=Mo(a))||e&&a&&typeof a.length=="number"){r&&(a=r);var t=0,n=function(){};return{s:n,n:function(){return t>=a.length?{done:!0}:{done:!1,value:a[t++]}},e:function(v){throw v},f:n}}throw new TypeError(`Invalid attempt to iterate non-iterable instance.
In order to be iterable, non-array objects must have a [Symbol.iterator]() method.`)}var o,l=!0,i=!1;return{s:function(){r=r.call(a)},n:function(){var v=r.next();return l=v.done,v},e:function(v){i=!0,o=v},f:function(){try{l||r.return==null||r.return()}finally{if(i)throw o}}}}function Mo(a,e){if(a){if(typeof a=="string")return en(a,e);var r={}.toString.call(a).slice(8,-1);return r==="Object"&&a.constructor&&(r=a.constructor.name),r==="Map"||r==="Set"?Array.from(a):r==="Arguments"||/^(?:Ui|I)nt(?:8|16|32)(?:Clamped)?Array$/.test(r)?en(a,e):void 0}}function en(a,e){(e==null||e>a.length)&&(e=a.length);for(var r=0,t=Array(e);r<e;r++)t[r]=a[r];return t}var Ee=[{code:"1801",name:"White",label:"1801 White",hex:"#FFFFFF",rgb:{r:255,g:255,b:255}},{code:"1800",name:"Black",label:"1800 Black",hex:"#1A1A1A",rgb:{r:26,g:26,b:26}},{code:"1784",name:"Maroon",label:"1784 Maroon",hex:"#6D1221",rgb:{r:109,g:18,b:33}},{code:"1839",name:"Red",label:"1839 Red",hex:"#C81A25",rgb:{r:200,g:26,b:37}},{code:"1910",name:"Flamingo",label:"1910 Flamingo",hex:"#C93B6E",rgb:{r:201,g:59,b:110}},{code:"1987",name:"Orange",label:"1987 Orange",hex:"#E25822",rgb:{r:226,g:88,b:34}},{code:"1966",name:"Navy",label:"1966 Navy",hex:"#1E284A",rgb:{r:30,g:40,b:74}},{code:"1842",name:"Royal Blue",label:"1842 Royal Blue",hex:"#17469B",rgb:{r:23,g:70,b:155}},{code:"1934",name:"Sky Blue",label:"1934 Sky Blue",hex:"#468FD9",rgb:{r:70,g:143,b:217}},{code:"1908",name:"Kelly Green",label:"1908 Kelly Green",hex:"#1B7E3E",rgb:{r:27,g:126,b:62}},{code:"1770",name:"Forest Green",label:"1770 Forest Green",hex:"#184826",rgb:{r:24,g:72,b:38}},{code:"1988",name:"Olive",label:"1988 Olive",hex:"#626B33",rgb:{r:98,g:107,b:51}},{code:"1970",name:"Lime Green",label:"1970 Lime Green",hex:"#7CB342",rgb:{r:124,g:179,b:66}},{code:"1924",name:"Lemon Yellow",label:"1924 Lemon Yellow",hex:"#FBD000",rgb:{r:251,g:208,b:0}},{code:"1755",name:"Gold",label:"1755 Gold",hex:"#D4AF37",rgb:{r:212,g:175,b:55}},{code:"1859",name:"Silver Grey",label:"1859 Silver Grey",hex:"#B0B5B3",rgb:{r:176,g:181,b:179}},{code:"1811",name:"Dark Grey",label:"1811 Dark Grey",hex:"#4A4E51",rgb:{r:74,g:78,b:81}},{code:"1738",name:"Chocolate Brown",label:"1738 Chocolate Brown",hex:"#573523",rgb:{r:87,g:53,b:35}},{code:"1736",name:"Tan Khaki",label:"1736 Tan Khaki",hex:"#C1A47F",rgb:{r:193,g:164,b:127}},{code:"1833",name:"Purple",label:"1833 Purple",hex:"#6A2C70",rgb:{r:106,g:44,b:112}},{code:"1831",name:"Lavender",label:"1831 Lavender",hex:"#A588F2",rgb:{r:165,g:136,b:242}},{code:"1721",name:"Light Pink",label:"1721 Light Pink",hex:"#F5B7C2",rgb:{r:245,g:183,b:194}},{code:"1746",name:"Teal",label:"1746 Teal",hex:"#008888",rgb:{r:0,g:136,b:136}},{code:"1847",name:"Cyan",label:"1847 Cyan",hex:"#00ACC1",rgb:{r:0,g:172,b:193}}],ea=function(e){var r=e.trim().replace(/^#/,"");r.length===3&&(r=r[0]+r[0]+r[1]+r[1]+r[2]+r[2]);var t=parseInt(r,16);return Number.isNaN(t)||r.length!==6?{r:0,g:0,b:0}:{r:t>>16&255,g:t>>8&255,b:t&255}},ko=function(e){var r=function(i){return Math.max(0,Math.min(255,Math.round(i)))},t=r(e.r).toString(16).padStart(2,"0"),n=r(e.g).toString(16).padStart(2,"0"),o=r(e.b).toString(16).padStart(2,"0");return"#".concat(t).concat(n).concat(o).toUpperCase()},xt=function(e,r){var t=(e.r+r.r)/2,n=e.r-r.r,o=e.g-r.g,l=e.b-r.b,i=2+t/256,u=4,v=2+(255-t)/256;return Math.sqrt(i*n*n+u*o*o+v*l*l)},tn=function(e){var r=arguments.length>1&&arguments[1]!==void 0?arguments[1]:Ee,t=1/0,n=r[0],o=ta(r),l;try{for(o.s();!(l=o.n()).done;){var i=l.value,u=xt(e,i.rgb);u<t&&(t=u,n=i)}}catch(v){o.e(v)}finally{o.f()}return n},Ct=function(e){var r=arguments.length>1&&arguments[1]!==void 0?arguments[1]:Ee,t=e.trim().toLowerCase(),n=t.startsWith("#")?t.toUpperCase():"#".concat(t).toUpperCase(),o=ta(r),l;try{for(o.s();!(l=o.n()).done;){var i=l.value;if(i.code.toLowerCase()===t||i.label.toLowerCase()===t||i.name.toLowerCase()===t||i.hex.toUpperCase()===n)return i}}catch(u){o.e(u)}finally{o.f()}},Pt=function(e,r){var t,n,o,l,i=arguments.length>2&&arguments[2]!==void 0?arguments[2]:Ee;if(!r||Object.keys(r).length===0)return e;var u=ko(e),v=tn(e,i),s=(t=(n=(o=(l=r[u])!==null&&l!==void 0?l:r[u.toLowerCase()])!==null&&o!==void 0?o:r[v.code])!==null&&n!==void 0?n:r[v.label])!==null&&t!==void 0?t:r[v.hex];if(!s){var f,c=75,d=Object.keys(r).sort(),m=ta(d),h;try{for(m.s();!(h=m.n()).done;){var w=h.value;if(w.startsWith("#")||w.length===6){var p=ea(w),S=xt(e,p);S<c&&(c=S,f=w)}else{var k=Ct(w,i);if(k){var C=xt(e,k.rgb);C<c&&(c=C,f=w)}}}}catch(g){m.e(g)}finally{m.f()}if(f){var b=r[f],M=Ct(b,i);if(M)return M.rgb;if(b.startsWith("#")||b.length===6)return ea(b)}return e}var y=Ct(s,i);return y?y.rgb:s.startsWith("#")||s.length===6?ea(s):e},an=function(e){var r=arguments.length>1&&arguments[1]!==void 0?arguments[1]:Ee;if(!e||Object.keys(e).length===0)return function(n,o,l){return{r:n,g:o,b:l}};var t=new Map;return function(n,o,l){var i=n<<16|o<<8|l,u=t.get(i);return u===void 0&&(u=Pt({r:n,g:o,b:l},e,r),t.set(i,u)),u}};function re(a,e){var r=typeof Symbol<"u"&&a[Symbol.iterator]||a["@@iterator"];if(!r){if(Array.isArray(a)||(r=Ao(a))||e&&a&&typeof a.length=="number"){r&&(a=r);var t=0,n=function(){};return{s:n,n:function(){return t>=a.length?{done:!0}:{done:!1,value:a[t++]}},e:function(v){throw v},f:n}}throw new TypeError(`Invalid attempt to iterate non-iterable instance.
In order to be iterable, non-array objects must have a [Symbol.iterator]() method.`)}var o,l=!0,i=!1;return{s:function(){r=r.call(a)},n:function(){var v=r.next();return l=v.done,v},e:function(v){i=!0,o=v},f:function(){try{l||r.return==null||r.return()}finally{if(i)throw o}}}}function Ao(a,e){if(a){if(typeof a=="string")return nn(a,e);var r={}.toString.call(a).slice(8,-1);return r==="Object"&&a.constructor&&(r=a.constructor.name),r==="Map"||r==="Set"?Array.from(a):r==="Arguments"||/^(?:Ui|I)nt(?:8|16|32)(?:Clamped)?Array$/.test(r)?nn(a,e):void 0}}function nn(a,e){(e==null||e>a.length)&&(e=a.length);for(var r=0,t=Array(e);r<e;r++)t[r]=a[r];return t}var on=[0,Math.PI/6,Math.PI/4,Math.PI/3,Math.PI/2,2*Math.PI/3,3*Math.PI/4,5*Math.PI/6],ln=8,So=16,Xe=32,Tt=function(e){var r=e%Math.PI;r<0&&(r+=Math.PI);for(var t=on[0],n=1/0,o=0,l=on;o<l.length;o++){var i=l[o],u=Math.abs(r-i);u>Math.PI/2&&(u=Math.PI-u),u<n&&(n=u,t=i)}return t},un=function(e,r){for(var t=arguments.length>2&&arguments[2]!==void 0?arguments[2]:ln,n=r.length,o=Math.max(1,Math.floor(n/3e4)),l=[],i=0;i<n;i+=o)if(r[i]>=Xe){var u=i*4;l.push(e[u],e[u+1],e[u+2])}if(l.length===0)return[{r:0,g:0,b:0}];var v=ra(l,t,{policy:"region"});return v.map(function(s){return s.color})},Co=function(e,r,t,n){for(var o=0,l=1/0,i=0;i<n.length;i++){var u=n[i],v=e-u.r,s=r-u.g,f=t-u.b,c=v*v+s*s+f*f;c<l&&(l=c,o=i)}return o},xo=function(e,r,t,n,o,l,i){var u=e[(o-1)*r+n]===l,v=e[(o-1)*r+(n+1)]===l,s=e[o*r+(n+1)]===l,f=e[(o+1)*r+(n+1)]===l,c=e[(o+1)*r+n]===l,d=e[(o+1)*r+(n-1)]===l,m=e[o*r+(n-1)]===l,h=e[(o-1)*r+(n-1)]===l;if(u&&c||s&&m||v&&d||f&&h)return!0;for(var w=[u,v,s,f,c,d,m,h],p=0,S=0;S<8;S++){var k=w[S],C=w[(S+1)%8];!k&&C&&p++}if(p>=2)return!0;if(i===1){var b=-1,M=-1;if(u?(b=n,M=o-1):v?(b=n+1,M=o-1):s?(b=n+1,M=o):f?(b=n+1,M=o+1):c?(b=n,M=o+1):d?(b=n-1,M=o+1):m?(b=n-1,M=o):h&&(b=n-1,M=o-1),b>=0&&M>=0&&b<r&&M<t){for(var y=0,g=-1;g<=1;g++){var I=M+g;if(!(I<0||I>=t)){for(var R=I*r,P=-1;P<=1;P++)if(!(P===0&&g===0)){var x=b+P;x<0||x>=r||e[R+x]===l&&y++}}}if(y<=3)return!0}}return!1},Po=function(e,r,t,n){for(var o=arguments.length>4&&arguments[4]!==void 0?arguments[4]:2,l=e,i=0;i<o;i++){for(var u=new Int16Array(l),v=0,s=1;s<n-1;s++)for(var f=s*t,c=1;c<t-1;c++){var d=f+c;if(!(r[d]<Xe)){var m=l[d];if(!(m<0)){for(var h=0,w=-1,p=0,S=new Map,k=-1;k<=1;k++)for(var C=(s+k)*t,b=-1;b<=1;b++)if(!(b===0&&k===0)){var M=C+(c+b);if(!(r[M]<Xe)){var y=l[M];if(!(y<0))if(y===m)h++;else{var g=(S.get(y)||0)+1;S.set(y,g),g>p&&(p=g,w=y)}}}h<=3&&p>=5&&w>=0&&(xo(l,t,n,c,s,m,h)||(u[d]=w,v++))}}}if(l=u,v===0)break}return l},To=function(e,r,t,n,o){for(var l=t*n,i=new Int16Array(l).fill(-1),u=function(vr){if(o){var pr=vr*3;return .299*o[pr]+.587*o[pr+1]+.114*o[pr+2]}var Tr=vr*4;return .299*e[Tr]+.587*e[Tr+1]+.114*e[Tr+2]},v=new Int32Array(l).fill(-1),s=0,f=new Int32Array(l),c=0;c<l;c++)if(!(r[c]<Xe||v[c]>=0)){var d=s++,m=0,h=0;for(f[h++]=c,v[c]=d;m<h;)for(var w=f[m++],p=w%t,S=Math.floor(w/t),k=[p>0?w-1:-1,p<t-1?w+1:-1,S>0?w-t:-1,S<n-1?w+t:-1],C=0,b=k;C<b.length;C++){var M=b[C];M>=0&&v[M]===-1&&r[M]>=Xe&&(v[M]=d,f[h++]=M)}}for(var y=0,g=Array.from({length:s},function(){return[]}),I=0;I<l;I++){var R=v[I];R>=0&&g[R].push(I)}for(var P=0;P<s;P++){var x=g[P];if(x.length!==0){if(x.length<3600||y>=12){var O=y++,T=re(x),L;try{for(T.s();!(L=T.n()).done;){var E=L.value;i[E]=O}}catch(q){T.e(q)}finally{T.f()}continue}for(var A=[],D=0;D<x.length;D+=4){var G=x[D],N=G%t,X=Math.floor(G/t);if(!(N<=2||N>=t-3||X<=2||X>=n-3)){var Y=X*t+(N-2),F=X*t+(N+2),U=(X-2)*t+N,j=(X+2)*t+N,H=u(Y),Q=u(F),$=u(U),or=u(j),rr=Q-H,ir=or-$;A.push(Math.hypot(rr,ir))}}for(var z=0,lr=0,er=A;lr<er.length;lr++){var tr=er[lr];tr>=48&&z++}if(z<8){var J=y++,W=re(x),wr;try{for(W.s();!(wr=W.n()).done;){var br=wr.value;i[br]=J}}catch(q){W.e(q)}finally{W.f()}continue}var Ar=3,mr=y;y+=Ar;var cr=re(x),ur;try{for(cr.s();!(ur=cr.n()).done;){var fr=ur.value,Pr=u(fr),hr=Math.min(Ar-1,Math.floor(Pr/256*Ar));i[fr]=mr+hr}}catch(q){cr.e(q)}finally{cr.f()}}}return i},aa=function(e){var r=arguments.length>1&&arguments[1]!==void 0?arguments[1]:"standard",t=arguments.length>2?arguments[2]:void 0,n=arguments.length>3?arguments[3]:void 0,o=e.width,l=e.height,i=e.alphaMask,u=e.imageData,v=o*l,s=u.data,f=[],c=new Int16Array(v).fill(-1);if(r==="standard"){var d=Math.max(ln,t?Object.keys(t).length:0);f=un(s,i,d);for(var m=0;m<v;m++)if(i[m]>=Xe){var h=m*4;c[m]=Co(s[h],s[h+1],s[h+2],f)}}else for(var w=To(s,i,o,l,e.smoothedRgb),p=0;p<v;p++)c[p]=w[p];for(var S=Po(c,i,o,l,r==="standard"?2:1),k=new Int32Array(v).fill(-1),C=0,b=[],M=new Int32Array(v),y=0;y<v;y++){var g=S[y];if(!(g<0||k[y]>=0)){var I=C++,R=0,P=0;M[P++]=y,k[y]=I;for(var x=[],O=o,T=0,L=l,E=0;R<P;){var A=M[R++];x.push(A);var D=A%o,G=Math.floor(A/o);D<O&&(O=D),D>T&&(T=D),G<L&&(L=G),G>E&&(E=G);for(var N=[D>0?A-1:-1,D<o-1?A+1:-1,G>0?A-o:-1,G<l-1?A+o:-1],X=0,Y=N;X<Y.length;X++){var F=Y[X];F>=0&&k[F]===-1&&S[F]===g&&(k[F]=I,M[P++]=F)}}b.push({id:I,colorLabel:g,pixelIndices:x,minX:O,minY:L,maxX:T,maxY:E})}}for(var U=So,j=new Map,H=0,Q=b;H<Q.length;H++){var $=Q[H];j.set($.id,$)}var or=b.filter(function(B){return B.pixelIndices.length<U});or.sort(function(B,ge){return B.pixelIndices.length-ge.pixelIndices.length});var rr=re(or),ir;try{for(rr.s();!(ir=rr.n()).done;){var z=ir.value,lr=new Map,er=re(z.pixelIndices),tr;try{for(er.s();!(tr=er.n()).done;)for(var J=tr.value,W=J%o,wr=Math.floor(J/o),br=[W>0?J-1:-1,W<o-1?J+1:-1,wr>0?J-o:-1,wr<l-1?J+o:-1],Ar=0,mr=br;Ar<mr.length;Ar++){var cr=mr[Ar];if(cr>=0){var ur=k[cr];if(ur>=0&&ur!==z.id){var fr;lr.set(ur,((fr=lr.get(ur))!==null&&fr!==void 0?fr:0)+1)}}}}catch(B){er.e(B)}finally{er.f()}var Pr=-1,hr=0,q=re(lr.entries()),vr;try{for(q.s();!(vr=q.n()).done;){var pr=ne(vr.value,2),Tr=pr[0],Er=pr[1];Er>hr&&(hr=Er,Pr=Tr)}}catch(B){q.e(B)}finally{q.f()}if(Pr>=0){var ar=j.get(Pr);if(ar){var Lr=re(z.pixelIndices),Sr;try{for(Lr.s();!(Sr=Lr.n()).done;){var dr=Sr.value;ar.pixelIndices.push(dr),k[dr]=ar.id;var Cr=dr%o,Dr=Math.floor(dr/o);Cr<ar.minX&&(ar.minX=Cr),Cr>ar.maxX&&(ar.maxX=Cr),Dr<ar.minY&&(ar.minY=Dr),Dr>ar.maxY&&(ar.maxY=Dr)}}catch(B){Lr.e(B)}finally{Lr.f()}z.pixelIndices=[]}}}}catch(B){rr.e(B)}finally{rr.f()}var Z=b.filter(function(B){return B.pixelIndices.length>0});if(r==="unlimited-color"&&Z.length>6){Z.sort(function(B,ge){return ge.pixelIndices.length-B.pixelIndices.length});var V=Z.slice(0,6),sr=Z.slice(6),xr=new Set(V.map(function(B){return B.id})),gr=[],nr=re(sr),K;try{for(nr.s();!(K=nr.n()).done;){var yr=K.value,jr=new Map,Ir=re(yr.pixelIndices),$r;try{for(Ir.s();!($r=Ir.n()).done;)for(var Mr=$r.value,zr=Mr%o,Nr=Math.floor(Mr/o),Or=[zr>0?Mr-1:-1,zr<o-1?Mr+1:-1,Nr>0?Mr-o:-1,Nr<l-1?Mr+o:-1],Fr=0,Hr=Or;Fr<Hr.length;Fr++){var Xr=Hr[Fr];if(Xr>=0){var Wr=k[Xr];if(Wr>=0&&xr.has(Wr)){var Zr;jr.set(Wr,((Zr=jr.get(Wr))!==null&&Zr!==void 0?Zr:0)+1)}}}}catch(B){Ir.e(B)}finally{Ir.f()}var _r=-1,ee=0,Ur=re(jr.entries()),qr;try{for(Ur.s();!(qr=Ur.n()).done;){var Le=ne(qr.value,2),Je=Le[0],ve=Le[1];ve>ee&&(ee=ve,_r=Je)}}catch(B){Ur.e(B)}finally{Ur.f()}if(_r>=0){var Br=j.get(_r);if(Br){var Rr=re(yr.pixelIndices),je;try{for(Rr.s();!(je=Rr.n()).done;){var Vr=je.value;Br.pixelIndices.push(Vr),k[Vr]=Br.id;var Gr=Vr%o,oe=Math.floor(Vr/o);Gr<Br.minX&&(Br.minX=Gr),Gr>Br.maxX&&(Br.maxX=Gr),oe<Br.minY&&(Br.minY=oe),oe>Br.maxY&&(Br.maxY=oe)}}catch(B){Rr.e(B)}finally{Rr.f()}yr.pixelIndices=[]}}else gr.push(yr)}}catch(B){nr.e(B)}finally{nr.f()}Z=[].concat(se(V.filter(function(B){return B.pixelIndices.length>0})),se(gr.filter(function(B){return B.pixelIndices.length>0})))}Z.length===0&&b.length>0&&(b.sort(function(B,ge){return ge.pixelIndices.length-B.pixelIndices.length}),Z.push(b[0]));var kr=Z.map(function(B){for(var ge=B.pixelIndices,te=ge.length,ka=0,Aa=0,Ot=0,Rt=0,Lt=0,jt=0;jt<te;jt++){var Ft=ge[jt],Bn=Ft%o,$n=Math.floor(Ft/o);ka+=Bn,Aa+=$n;var Dt=Ft*4;Ot+=s[Dt],Rt+=s[Dt+1],Lt+=s[Dt+2]}for(var Sa=ka/te,Ca=Aa/te,Ge=0,He=0,mt=0,Ut=0;Ut<te;Ut++){var xa=ge[Ut],Gt=xa%o-Sa,Ht=Math.floor(xa/o)-Ca;Ge+=Gt*Gt,He+=Ht*Ht,mt+=Gt*Ht}var Nn=.5*Math.atan2(2*mt,Ge-He),Pa=Tt(Nn),Ta=Math.sqrt((Ge-He)*(Ge-He)+4*mt*mt),Xn=(Ge+He+Ta)/(2*Math.max(1,te)),Yn=Math.max(0,(Ge+He-Ta)/(2*Math.max(1,te))),Ea=4*Math.sqrt(Math.max(1,Xn)),Ia=4*Math.sqrt(Math.max(.25,Yn)),Bt=Ia,zn=Ea/Math.max(1,Ia),pt,Oa=Pa;Bt<8||te/Math.max(1,Ea)<5?pt="running":Bt<26&&zn>=2.2?(pt="satin",Oa=Tt(Pa+Math.PI/2)):pt="tatami";var Wn={minX:B.minX,minY:B.minY,maxX:B.maxX,maxY:B.maxY},et=r==="standard"&&f[B.colorLabel]?f[B.colorLabel]:{r:Math.round(Ot/te),g:Math.round(Rt/te),b:Math.round(Lt/te)},gt={r:Math.round(Ot/te),g:Math.round(Rt/te),b:Math.round(Lt/te)},$t=et;if(t&&Object.keys(t).length>0){var yt=Pt(et,t,n);if(yt.r!==et.r||yt.g!==et.g||yt.b!==et.b)$t=yt;else{var wt=Pt(gt,t,n);(wt.r!==gt.r||wt.g!==gt.g||wt.b!==gt.b)&&($t=wt)}}return{id:B.id,color:$t,bounds:Wn,area:te,centroidX:Sa,centroidY:Ca,principalAngle:Oa,thickness:Bt,stitchType:pt,pixelIndices:new Int32Array(ge)}});if(kr.length>1){var ie=new Map,Oe=re(kr),Qe;try{for(Oe.s();!(Qe=Oe.n()).done;){var Ze=Qe.value;ie.set(Ze.id,Ze)}}catch(B){Oe.e(B)}finally{Oe.f()}var de=new Map,ae=re(kr),st;try{for(ae.s();!(st=ae.n()).done;){var ct=st.value;de.set(ct.id,new Set)}}catch(B){ae.e(B)}finally{ae.f()}for(var Pe=0;Pe<l-1;Pe++)for(var Fe=0;Fe<o-1;Fe++){var De=Pe*o+Fe,me=k[De],be=k[De+1],Re=k[De+o];if(me>=0&&be>=0&&me!==be){var Kr,_e;(Kr=de.get(me))===null||Kr===void 0||Kr.add(be),(_e=de.get(be))===null||_e===void 0||_e.add(me)}if(me>=0&&Re>=0&&me!==Re){var rt,fe;(rt=de.get(me))===null||rt===void 0||rt.add(Re),(fe=de.get(Re))===null||fe===void 0||fe.add(me)}}if(r==="standard"){var le=re(kr),Ue;try{for(le.s();!(Ue=le.n()).done;){var ue=Ue.value;if(!(ue.stitchType!=="tatami"||ue.area<250)){var ba=de.get(ue.id);if(ba){var dt=re(ba),Ma;try{for(dt.s();!(Ma=dt.n()).done;){var jn=Ma.value,pe=ie.get(jn);if(pe&&pe.stitchType==="tatami"&&pe.area>=250&&Math.abs(pe.principalAngle-ue.principalAngle)<.05){var Fn=Math.abs(ue.color.r-pe.color.r),Dn=Math.abs(ue.color.g-pe.color.g),Un=Math.abs(ue.color.b-pe.color.b),Gn=Fn+Dn+Un>25;if(Gn){var Hn=ue.centroidX>pe.centroidX||ue.centroidX===pe.centroidX&&ue.centroidY>pe.centroidY;Hn&&(ue.principalAngle=Tt(ue.principalAngle+Math.PI/6))}}}}catch(B){dt.e(B)}finally{dt.f()}}}}}catch(B){le.e(B)}finally{le.f()}}}return kr};var Ye=32,na=function(e,r){for(var t=new Uint8Array(r),n=0;n<e.length;n++)t[e[n]]=1;return t},oa=function(e,r,t){var n=Math.max(0,Math.min(e.width-1,Math.round(r))),o=Math.max(0,Math.min(e.height-1,Math.round(t))),l=o*e.width+n;if(e.smoothedRgb){var i=l*3;return{r:e.smoothedRgb[i],g:e.smoothedRgb[i+1],b:e.smoothedRgb[i+2]}}var u=l*4,v=e.imageData.data;return{r:v[u],g:v[u+1],b:v[u+2]}};function ze(a,e,r,t,n){var o,l,i=we,u;e instanceof Uint8Array?(o=e,l=r,t&&Yr(t)==="object"&&"logicalThreadWidth"in t&&(i=t),u=typeof n=="number"?n:i.logicalThreadWidth):(l=e,o=na(a.pixelIndices,l.width*l.height),r&&Yr(r)==="object"&&"logicalThreadWidth"in r?i=r:t&&Yr(t)==="object"&&"logicalThreadWidth"in t&&(i=t),typeof n=="number"?u=n:typeof t=="number"?u=t:u=i.logicalThreadWidth);var v=l.scaleX>0?1/l.scaleX:1;return{regionPixels:o,prepared:l,preset:i,threadWidth:u,scaleFactor:v}}var Ce=function(e,r,t,n,o,l,i,u){var v=arguments.length>8&&arguments[8]!==void 0?arguments[8]:3,s=t-e,f=n-r,c=Math.sqrt(s*s+f*f);if(c<v)return[];for(var d=Math.max(1,Math.ceil(c)),m=[],h=!1,w=0,p=0;p<=d;p++){var S=p/d,k=Math.round(e+S*s),C=Math.round(r+S*f),b=!1;if(k>=0&&k<i&&C>=0&&C<u){var M=C*i+k;l[M]>=Ye&&o[M]===1&&(b=!0)}if(b)h||(h=!0,w=S);else if(h){h=!1;var y=(p-1)/d;(y-w)*c>=v&&m.push({startT:w,endT:y})}}if(h){var g=1;(g-w)*c>=v&&m.push({startT:w,endT:g})}return m.map(function(I){return{x1:e+I.startT*s,y1:r+I.startT*f,x2:e+I.endT*s,y2:r+I.endT*f}})};function Et(a,e){var r=typeof Symbol<"u"&&a[Symbol.iterator]||a["@@iterator"];if(!r){if(Array.isArray(a)||(r=Eo(a))||e&&a&&typeof a.length=="number"){r&&(a=r);var t=0,n=function(){};return{s:n,n:function(){return t>=a.length?{done:!0}:{done:!1,value:a[t++]}},e:function(v){throw v},f:n}}throw new TypeError(`Invalid attempt to iterate non-iterable instance.
In order to be iterable, non-array objects must have a [Symbol.iterator]() method.`)}var o,l=!0,i=!1;return{s:function(){r=r.call(a)},n:function(){var v=r.next();return l=v.done,v},e:function(v){i=!0,o=v},f:function(){try{l||r.return==null||r.return()}finally{if(i)throw o}}}}function Eo(a,e){if(a){if(typeof a=="string")return vn(a,e);var r={}.toString.call(a).slice(8,-1);return r==="Object"&&a.constructor&&(r=a.constructor.name),r==="Map"||r==="Set"?Array.from(a):r==="Arguments"||/^(?:Ui|I)nt(?:8|16|32)(?:Clamped)?Array$/.test(r)?vn(a,e):void 0}}function vn(a,e){(e==null||e>a.length)&&(e=a.length);for(var r=0,t=Array(e);r<e;r++)t[r]=a[r];return t}var We=function(e,r,t,n,o){for(var l=ze(e,r,t,n,o),i=l.regionPixels,u=l.prepared,v=l.preset,s=l.threadWidth,f=l.scaleFactor,c=u.width,d=u.height,m=u.alphaMask,h=[],w=e.principalAngle,p=Math.cos(w),S=Math.sin(w),k=1/0,C=-1/0,b=1/0,M=-1/0,y=0;y<e.pixelIndices.length;y++){var g=e.pixelIndices[y],I=g%c,R=Math.floor(g/c),P=I*p+R*S,x=-I*S+R*p;P<k&&(k=P),P>C&&(C=P),x<b&&(b=x),x>M&&(M=x)}if(!Number.isFinite(k)||!Number.isFinite(b))return h;for(var O=Math.max(1,v.logicalRowPitch*f),T=Math.max(3,v.targetStitchLength*f),L=Math.max(1.5,v.minStitchLength*f),E=v.edgeInset*f,A=Math.floor(b/O),D=Math.ceil(M/O),G=0,N=[],X=A;X<=D;X++){for(var Y=X*O,F=1,U=[],j=!1,H=0,Q=k-1;Q<=C+1;Q+=F){var $=Math.round(Q*p-Y*S),or=Math.round(Q*S+Y*p),rr=!1;if($>=0&&$<c&&or>=0&&or<d){var ir=or*c+$;m[ir]>=Ye&&i[ir]===1&&(rr=!0)}rr?j||(j=!0,H=Q):j&&(j=!1,U.push({uStart:H,uEnd:Q-F}))}j&&U.push({uStart:H,uEnd:C}),U.length>0&&N.push({r:X,v:Y,intervals:U})}for(var z=1;z<N.length-1;z++){var lr=N[z-1],er=N[z],tr=N[z+1];if(lr.r===er.r-1&&tr.r===er.r+1){var J=Et(er.intervals),W;try{var wr=function(){var Gr=W.value,oe=lr.intervals.find(function(ie){return ie.uStart<=Gr.uEnd&&ie.uEnd>=Gr.uStart}),kr=tr.intervals.find(function(ie){return ie.uStart<=Gr.uEnd&&ie.uEnd>=Gr.uStart});oe&&kr&&Math.abs(oe.uStart-Gr.uStart)<=3.5&&Math.abs(kr.uStart-Gr.uStart)<=3.5&&Math.abs(oe.uEnd-Gr.uEnd)<=3.5&&Math.abs(kr.uEnd-Gr.uEnd)<=3.5&&(Gr.uStart=.25*oe.uStart+.5*Gr.uStart+.25*kr.uStart,Gr.uEnd=.25*oe.uEnd+.5*Gr.uEnd+.25*kr.uEnd)};for(J.s();!(W=J.n()).done;)wr()}catch(Vr){J.e(Vr)}finally{J.f()}}}for(var br=0,Ar=N;br<Ar.length;br++){var mr=Ar[br],cr=mr.r,ur=mr.v,fr=mr.intervals,Pr=(cr%4+4)%4,hr=Pr*.25*T,q=cr%2===0,vr=q?fr:fr.slice().reverse(),pr=Et(vr),Tr;try{for(pr.s();!(Tr=pr.n()).done;){var Er=Tr.value,ar=Er.uEnd-Er.uStart;if(!(ar<=0)){var Lr=Math.min(E,ar*.15),Sr=Er.uStart+Lr,dr=Er.uEnd-Lr,Cr=dr-Sr;if(!(Cr<=.5)){if(Cr<L){var Dr=(q?Sr:dr)*p-ur*S,Z=(q?Sr:dr)*S+ur*p,V=(q?dr:Sr)*p-ur*S,sr=(q?dr:Sr)*S+ur*p,xr=Ce(Dr,Z,V,sr,i,m,c,d,1),gr=Et(xr),nr;try{for(gr.s();!(nr=gr.n()).done;){var K=nr.value,yr=Math.hypot(K.x2-K.x1,K.y2-K.y1);h.push({x1:K.x1,y1:K.y1,x2:K.x2,y2:K.y2,length:yr,width:s,angle:w,color:e.color,stitchType:"tatami",regionId:e.id,routeIndex:G++,depth:G})}}catch(Vr){gr.e(Vr)}finally{gr.f()}continue}for(var jr=T,Ir=Math.ceil((Sr-hr)/jr),$r=Math.floor((dr-hr)/jr),Mr=[Sr],zr=Ir;zr<=$r;zr++){var Nr=zr*jr+hr;Nr-Sr>=2&&dr-Nr>=2&&Mr.push(Nr)}Mr.push(dr);for(var Or=[],Fr=0;Fr<Mr.length-1;Fr++)Or.push({su1:Mr[Fr],su2:Mr[Fr+1]});q||Or.reverse();for(var Hr=0,Xr=Or;Hr<Xr.length;Hr++){var Wr=Xr[Hr],Zr=q?Wr.su1:Wr.su2,_r=q?Wr.su2:Wr.su1,ee=Zr*p-ur*S,Ur=Zr*S+ur*p,qr=_r*p-ur*S,Le=_r*S+ur*p,Je=Ce(ee,Ur,qr,Le,i,m,c,d,1),ve=Et(Je),Br;try{for(ve.s();!(Br=ve.n()).done;){var Rr=Br.value,je=Math.hypot(Rr.x2-Rr.x1,Rr.y2-Rr.y1);h.push({x1:Rr.x1,y1:Rr.y1,x2:Rr.x2,y2:Rr.y2,length:je,width:s,angle:w,color:e.color,stitchType:"tatami",regionId:e.id,routeIndex:G++,depth:G})}}catch(Vr){ve.e(Vr)}finally{ve.f()}}}}}}catch(Vr){pr.e(Vr)}finally{pr.f()}}return h};function Io(a,e){var r=typeof Symbol<"u"&&a[Symbol.iterator]||a["@@iterator"];if(!r){if(Array.isArray(a)||(r=Oo(a))||e&&a&&typeof a.length=="number"){r&&(a=r);var t=0,n=function(){};return{s:n,n:function(){return t>=a.length?{done:!0}:{done:!1,value:a[t++]}},e:function(v){throw v},f:n}}throw new TypeError(`Invalid attempt to iterate non-iterable instance.
In order to be iterable, non-array objects must have a [Symbol.iterator]() method.`)}var o,l=!0,i=!1;return{s:function(){r=r.call(a)},n:function(){var v=r.next();return l=v.done,v},e:function(v){i=!0,o=v},f:function(){try{l||r.return==null||r.return()}finally{if(i)throw o}}}}function Oo(a,e){if(a){if(typeof a=="string")return fn(a,e);var r={}.toString.call(a).slice(8,-1);return r==="Object"&&a.constructor&&(r=a.constructor.name),r==="Map"||r==="Set"?Array.from(a):r==="Arguments"||/^(?:Ui|I)nt(?:8|16|32)(?:Clamped)?Array$/.test(r)?fn(a,e):void 0}}function fn(a,e){(e==null||e>a.length)&&(e=a.length);for(var r=0,t=Array(e);r<e;r++)t[r]=a[r];return t}var ia=function(e,r,t,n,o){var l=ze(e,r,t,n,o),i=l.regionPixels,u=l.prepared,v=l.preset,s=l.threadWidth,f=u.width,c=u.height,d=u.alphaMask,m=[];if(e.pixelIndices.length===0)return m;for(var h=0,w=0,p=0;p<e.pixelIndices.length;p++){var S=e.pixelIndices[p];h+=S%f,w+=Math.floor(S/f)}for(var k=h/e.pixelIndices.length,C=w/e.pixelIndices.length,b=e.principalAngle-Math.PI/2,M=e.principalAngle,y=Math.cos(b),g=Math.sin(b),I=Math.cos(M),R=Math.sin(M),P=1/0,x=-1/0,O=1/0,T=-1/0,L=0;L<e.pixelIndices.length;L++){var E=e.pixelIndices[L],A=E%f,D=Math.floor(E/f),G=A-k,N=D-C,X=G*y+N*g,Y=G*I+N*R;X<P&&(P=X),X>x&&(x=X),Y<O&&(O=Y),Y>T&&(T=Y)}if(!Number.isFinite(P)||!Number.isFinite(O))return m;var F=u.scaleX>0?1/u.scaleX:1,U=Math.max(1.2,v.logicalRowPitch*.75*F),j=[],H=function(fr){for(var Pr=.75,hr=!1,q=0,vr=[],pr=O-1;pr<=T+1;pr+=Pr){var Tr=Math.round(k+fr*y+pr*I),Er=Math.round(C+fr*g+pr*R),ar=!1;if(Tr>=0&&Tr<f&&Er>=0&&Er<c){var Lr=Er*f+Tr;d[Lr]>=Ye&&i[Lr]===1&&(ar=!0)}ar?hr||(hr=!0,q=pr):hr&&(hr=!1,vr.push({vStart:q,vEnd:pr-Pr}))}hr&&vr.push({vStart:q,vEnd:T});for(var Sr=0,dr=vr;Sr<dr.length;Sr++){var Cr=dr[Sr],Dr=Cr.vEnd-Cr.vStart;if(!(Dr<2)){var Z=k+fr*y+Cr.vStart*I,V=C+fr*g+Cr.vStart*R,sr=k+fr*y+Cr.vEnd*I,xr=C+fr*g+Cr.vEnd*R;j.push({u:fr,pLeft:{x:Z,y:V},pRight:{x:sr,y:xr}})}}},Q=P+.5,$=x-.5;if($<=Q)H((P+x)*.5);else for(var or=Q;or<=$;or+=U)H(or);if(j.length===0)return We(e,i,u,v,s);for(var rr=0,ir=0;ir<j.length;ir++){var z=j[ir],lr=ir%2===0,er=lr?z.pLeft.x:z.pRight.x,tr=lr?z.pLeft.y:z.pRight.y,J=lr?z.pRight.x:z.pLeft.x,W=lr?z.pRight.y:z.pLeft.y,wr=Ce(er,tr,J,W,i,d,f,c,1.5),br=Io(wr),Ar;try{for(br.s();!(Ar=br.n()).done;){var mr=Ar.value,cr=Math.hypot(mr.x2-mr.x1,mr.y2-mr.y1);m.push({x1:mr.x1,y1:mr.y1,x2:mr.x2,y2:mr.y2,length:cr,width:s,angle:M,color:e.color,stitchType:"satin",regionId:e.id,routeIndex:rr++,depth:rr})}}catch(ur){br.e(ur)}finally{br.f()}}return m.length===0?We(e,i,u,v,s):m};function Ro(a,e){var r=typeof Symbol<"u"&&a[Symbol.iterator]||a["@@iterator"];if(!r){if(Array.isArray(a)||(r=Lo(a))||e&&a&&typeof a.length=="number"){r&&(a=r);var t=0,n=function(){};return{s:n,n:function(){return t>=a.length?{done:!0}:{done:!1,value:a[t++]}},e:function(v){throw v},f:n}}throw new TypeError(`Invalid attempt to iterate non-iterable instance.
In order to be iterable, non-array objects must have a [Symbol.iterator]() method.`)}var o,l=!0,i=!1;return{s:function(){r=r.call(a)},n:function(){var v=r.next();return l=v.done,v},e:function(v){i=!0,o=v},f:function(){try{l||r.return==null||r.return()}finally{if(i)throw o}}}}function Lo(a,e){if(a){if(typeof a=="string")return hn(a,e);var r={}.toString.call(a).slice(8,-1);return r==="Object"&&a.constructor&&(r=a.constructor.name),r==="Map"||r==="Set"?Array.from(a):r==="Arguments"||/^(?:Ui|I)nt(?:8|16|32)(?:Clamped)?Array$/.test(r)?hn(a,e):void 0}}function hn(a,e){(e==null||e>a.length)&&(e=a.length);for(var r=0,t=Array(e);r<e;r++)t[r]=a[r];return t}var la=function(e,r,t,n,o){for(var l=ze(e,r,t,n,o),i=l.regionPixels,u=l.prepared,v=l.preset,s=l.threadWidth,f=u.width,c=u.height,d=u.alphaMask,m=[],h=e.principalAngle,w=Math.cos(h),p=Math.sin(h),S=[],k=0;k<e.pixelIndices.length;k++){var C=e.pixelIndices[k],b=C%f,M=Math.floor(C/f);S.push({x:b,y:M,u:b*w+M*p})}if(S.sort(function(fe,le){return fe.u-le.u}),S.length<2)return m;var y=u.scaleX>0?1/u.scaleX:1,g=Math.max(3,v.targetStitchLength*.85*y),I=[];if(e.pixelIndices.length>=2){for(var R=e.pixelIndices[0],P=f,x=0,O=c,T=0,L=0;L<e.pixelIndices.length;L++){var E=e.pixelIndices[L],A=E%f,D=Math.floor(E/f);A<P&&(P=A),A>x&&(x=A),D<O&&(O=D),D>T&&(T=D)}var G=x-P+1,N=T-O+1,X=G*N,Y=X<=262144,F=R,U,j=new Map,H=null;if(Y){var Q=new Uint8Array(X),$=new Int32Array(e.pixelIndices.length),or=0,rr=0,ir=function(le,Ue){return(Ue-O)*G+(le-P)},z=ir(R%f,Math.floor(R/f));for($[rr++]=R,Q[z]=1;or<rr;){var lr=$[or++];F=lr;for(var er=lr%f,tr=Math.floor(lr/f),J=-1;J<=1;J++)for(var W=-1;W<=1;W++)if(!(W===0&&J===0)){var wr=er+W,br=tr+J;if(!(wr<P||wr>x||br<O||br>T)){var Ar=br*f+wr,mr=ir(wr,br);i[Ar]===1&&Q[mr]===0&&(Q[mr]=1,$[rr++]=Ar)}}}H=new Int32Array(X).fill(-1);var cr=new Uint8Array(X),ur=new Int32Array(e.pixelIndices.length),fr=0,Pr=0,hr=ir(F%f,Math.floor(F/f));for(ur[Pr++]=F,cr[hr]=1,U=F;fr<Pr;){var q=ur[fr++];U=q;for(var vr=q%f,pr=Math.floor(q/f),Tr=-1;Tr<=1;Tr++)for(var Er=-1;Er<=1;Er++)if(!(Er===0&&Tr===0)){var ar=vr+Er,Lr=pr+Tr;if(!(ar<P||ar>x||Lr<O||Lr>T)){var Sr=Lr*f+ar,dr=ir(ar,Lr);i[Sr]===1&&cr[dr]===0&&(cr[dr]=1,H[dr]=q,ur[Pr++]=Sr)}}}}else{var Cr=new Set,Dr=new Int32Array(e.pixelIndices.length),Z=0,V=0;for(Dr[V++]=R,Cr.add(R);Z<V;){var sr=Dr[Z++];F=sr;for(var xr=sr%f,gr=Math.floor(sr/f),nr=-1;nr<=1;nr++)for(var K=-1;K<=1;K++)if(!(K===0&&nr===0)){var yr=xr+K,jr=gr+nr;if(!(yr<0||yr>=f||jr<0||jr>=c)){var Ir=jr*f+yr;i[Ir]===1&&!Cr.has(Ir)&&(Cr.add(Ir),Dr[V++]=Ir)}}}var $r=new Set,Mr=new Int32Array(e.pixelIndices.length),zr=0,Nr=0;for(Mr[Nr++]=F,$r.add(F),U=F;zr<Nr;){var Or=Mr[zr++];U=Or;for(var Fr=Or%f,Hr=Math.floor(Or/f),Xr=-1;Xr<=1;Xr++)for(var Wr=-1;Wr<=1;Wr++)if(!(Wr===0&&Xr===0)){var Zr=Fr+Wr,_r=Hr+Xr;if(!(Zr<0||Zr>=f||_r<0||_r>=c)){var ee=_r*f+Zr;i[ee]===1&&!$r.has(ee)&&($r.add(ee),j.set(ee,Or),Mr[Nr++]=ee)}}}}var Ur=[],qr=U;if(Y&&H)for(var Le=function(le,Ue){return(Ue-O)*G+(le-P)};qr!==-1;){Ur.push({x:qr%f,y:Math.floor(qr/f)});var Je=Le(qr%f,Math.floor(qr/f));qr=H[Je]}else for(;qr!==-1;){var ve;Ur.push({x:qr%f,y:Math.floor(qr/f)}),qr=(ve=j.get(qr))!==null&&ve!==void 0?ve:-1}if(Ur.reverse(),Ur.length>=2){I.push(Ur[0]);for(var Br=0,Rr=1;Rr<Ur.length;Rr++){var je=Math.hypot(Ur[Rr].x-Ur[Rr-1].x,Ur[Rr].y-Ur[Rr-1].y);Br+=je,(Br>=g||Rr===Ur.length-1)&&(I.push(Ur[Rr]),Br=0)}}}if(I.length<2){for(var Vr=e.principalAngle,Gr=Math.cos(Vr),oe=Math.sin(Vr),kr=[],ie=0;ie<e.pixelIndices.length;ie++){var Oe=e.pixelIndices[ie],Qe=Oe%f,Ze=Math.floor(Oe/f);kr.push({x:Qe,y:Ze,u:Qe*Gr+Ze*oe})}if(kr.sort(function(fe,le){return fe.u-le.u}),kr.length<2)return m;I=[kr[0]];for(var de=kr[0],ae=1;ae<kr.length;ae++){var st=Math.hypot(kr[ae].x-de.x,kr[ae].y-de.y);(st>=g||ae===kr.length-1)&&(I.push({x:kr[ae].x,y:kr[ae].y}),de=kr[ae])}}for(var ct=0,Pe=0;Pe<I.length-1;Pe++){var Fe=I[Pe],De=I[Pe+1],me=Ce(Fe.x,Fe.y,De.x,De.y,i,d,f,c,2),be=Ro(me),Re;try{for(be.s();!(Re=be.n()).done;){var Kr=Re.value,_e=Math.atan2(Kr.y2-Kr.y1,Kr.x2-Kr.x1),rt=Math.hypot(Kr.x2-Kr.x1,Kr.y2-Kr.y1);m.push({x1:Kr.x1,y1:Kr.y1,x2:Kr.x2,y2:Kr.y2,length:rt,width:s*.9,angle:_e,color:e.color,stitchType:"running",regionId:e.id,routeIndex:ct++,depth:ct})}}catch(fe){be.e(fe)}finally{be.f()}}return m};function ua(a,e){var r=typeof Symbol<"u"&&a[Symbol.iterator]||a["@@iterator"];if(!r){if(Array.isArray(a)||(r=jo(a))||e&&a&&typeof a.length=="number"){r&&(a=r);var t=0,n=function(){};return{s:n,n:function(){return t>=a.length?{done:!0}:{done:!1,value:a[t++]}},e:function(v){throw v},f:n}}throw new TypeError(`Invalid attempt to iterate non-iterable instance.
In order to be iterable, non-array objects must have a [Symbol.iterator]() method.`)}var o,l=!0,i=!1;return{s:function(){r=r.call(a)},n:function(){var v=r.next();return l=v.done,v},e:function(v){i=!0,o=v},f:function(){try{l||r.return==null||r.return()}finally{if(i)throw o}}}}function jo(a,e){if(a){if(typeof a=="string")return sn(a,e);var r={}.toString.call(a).slice(8,-1);return r==="Object"&&a.constructor&&(r=a.constructor.name),r==="Map"||r==="Set"?Array.from(a):r==="Arguments"||/^(?:Ui|I)nt(?:8|16|32)(?:Clamped)?Array$/.test(r)?sn(a,e):void 0}}function sn(a,e){(e==null||e>a.length)&&(e=a.length);for(var r=0,t=Array(e);r<e;r++)t[r]=a[r];return t}var va=function(e,r){var t,n=arguments.length>2&&arguments[2]!==void 0?arguments[2]:"standard",o=arguments.length>3?arguments[3]:void 0,l=arguments.length>4&&arguments[4]!==void 0?arguments[4]:we,i=r.width,u=r.height,v=i*u,s=r.scaleX>0?1/r.scaleX:1,f=((t=o??l.logicalThreadWidth)!==null&&t!==void 0?t:3.6)*s,c=[],d=ua(e),m;try{for(d.s();!(m=d.n()).done;){var h=m.value,w=na(h.pixelIndices,v),p=void 0;if(h.stitchType==="satin"?p=ia(h,w,r,l,f):h.stitchType==="running"?p=la(h,w,r,l,f):p=We(h,w,r,l,f),p.length===0&&h.pixelIndices.length>0){var S=h.pixelIndices[0],k=h.pixelIndices[h.pixelIndices.length-1],C=S%i,b=Math.floor(S/i),M=k%i,y=Math.floor(k/i);p.push({x1:C,y1:b,x2:M,y2:y,length:Math.max(1,Math.hypot(M-C,y-b)),width:f,angle:h.principalAngle,color:h.color,stitchType:"running",regionId:h.id,routeIndex:0,depth:0})}if(n==="standard"){var g=ua(p),I;try{for(g.s();!(I=g.n()).done;){var R=I.value;R.color=h.color,R.endColor=h.color}}catch($){g.e($)}finally{g.f()}}else{var P=ua(p),x;try{for(P.s();!(x=P.n()).done;){var O=x.value;O.color=oa(r,O.x1,O.y1),O.endColor=oa(r,O.x2,O.y2)}}catch($){P.e($)}finally{P.f()}for(var T=1;T<p.length;T++){var L=p[T-1],E=p[T],A=Math.hypot(E.x1-L.x2,E.y1-L.y2);if(A<=l.maxRouteJump&&L.endColor){var D=32,G=E.color.r-L.endColor.r,N=E.color.g-L.endColor.g,X=E.color.b-L.endColor.b,Y={r:Math.round(L.endColor.r+Math.max(-D,Math.min(D,G))),g:Math.round(L.endColor.g+Math.max(-D,Math.min(D,N))),b:Math.round(L.endColor.b+Math.max(-D,Math.min(D,X)))};if(E.endColor){var F=48,U=E.endColor.r-Y.r,j=E.endColor.g-Y.g,H=E.endColor.b-Y.b;E.endColor={r:Math.round(Y.r+Math.max(-F,Math.min(F,U))),g:Math.round(Y.g+Math.max(-F,Math.min(F,j))),b:Math.round(Y.b+Math.max(-F,Math.min(F,H)))}}E.color=Y}}}for(var Q=0;Q<p.length;Q++)c.push(p[Q])}}catch($){d.e($)}finally{d.f()}return{width:i,height:u,mode:n,segments:c}};function qe(a,e){var r=typeof Symbol<"u"&&a[Symbol.iterator]||a["@@iterator"];if(!r){if(Array.isArray(a)||(r=Fo(a))||e&&a&&typeof a.length=="number"){r&&(a=r);var t=0,n=function(){};return{s:n,n:function(){return t>=a.length?{done:!0}:{done:!1,value:a[t++]}},e:function(v){throw v},f:n}}throw new TypeError(`Invalid attempt to iterate non-iterable instance.
In order to be iterable, non-array objects must have a [Symbol.iterator]() method.`)}var o,l=!0,i=!1;return{s:function(){r=r.call(a)},n:function(){var v=r.next();return l=v.done,v},e:function(v){i=!0,o=v},f:function(){try{l||r.return==null||r.return()}finally{if(i)throw o}}}}function Fo(a,e){if(a){if(typeof a=="string")return cn(a,e);var r={}.toString.call(a).slice(8,-1);return r==="Object"&&a.constructor&&(r=a.constructor.name),r==="Map"||r==="Set"?Array.from(a):r==="Arguments"||/^(?:Ui|I)nt(?:8|16|32)(?:Clamped)?Array$/.test(r)?cn(a,e):void 0}}function cn(a,e){(e==null||e>a.length)&&(e=a.length);for(var r=0,t=Array(e);r<e;r++)t[r]=a[r];return t}var ha=function(e){var r=arguments.length>1&&arguments[1]!==void 0?arguments[1]:.15;if(r<=0)return"rgb(".concat(e.r,",").concat(e.g,",").concat(e.b,")");var t=Math.min(.45,r*1.2),n=Math.max(0,Math.round(e.r*(1-t))),o=Math.max(0,Math.round(e.g*(1-t))),l=Math.max(0,Math.round(e.b*(1-t)));return"rgb(".concat(n,",").concat(o,",").concat(l,")")},vt=function(e){var r=arguments.length>1&&arguments[1]!==void 0?arguments[1]:.26;if(r<=0)return"rgb(".concat(e.r,",").concat(e.g,",").concat(e.b,")");var t=Math.min(.48,r*.95),n=Math.max(e.r,e.g,e.b,1),o=.65+.35*(e.r/n),l=.65+.35*(e.g/n),i=.65+.35*(e.b/n),u=Math.min(255,Math.round(e.r+(255-e.r)*t*o)),v=Math.min(255,Math.round(e.g+(255-e.g)*t*l)),s=Math.min(255,Math.round(e.b+(255-e.b)*t*i));return"rgb(".concat(u,",").concat(v,",").concat(s,")")},ft=function(e,r,t,n,o,l,i){if(r.endColor){var u=Math.abs(r.color.r-r.endColor.r),v=Math.abs(r.color.g-r.endColor.g),s=Math.abs(r.color.b-r.endColor.b);if(u>3||v>3||s>3){var f=e.createLinearGradient(t,n,o,l),c=i?i(r.color):"rgb(".concat(r.color.r,",").concat(r.color.g,",").concat(r.color.b,")"),d=i?i(r.endColor):"rgb(".concat(r.endColor.r,",").concat(r.endColor.g,",").concat(r.endColor.b,")");return f.addColorStop(0,c),f.addColorStop(1,d),f}}return i?i(r.color):"rgb(".concat(r.color.r,",").concat(r.color.g,",").concat(r.color.b,")")},fa={r:128,g:128,b:128},sa=function(e,r,t){var n=arguments.length>3&&arguments[3]!==void 0?arguments[3]:we,o=arguments.length>4&&arguments[4]!==void 0?arguments[4]:1,l=arguments.length>5?arguments[5]:void 0,i=arguments.length>6?arguments[6]:void 0,u=arguments.length>7&&arguments[7]!==void 0?arguments[7]:!1,v=e.width,s=e.height,f=e.segments,c=Math.max(1,Math.round(v*o)),d=Math.max(1,Math.round(s*o)),m=t??Qr(c,d);m.width=c,m.height=d;var h=m.getContext("2d");if(!h)throw new Error("Unable to create 2D context for embroidery material rendering");h.clearRect(0,0,c,d);var w=function(){var V=Qr(v,s),sr=V.getContext("2d");if(sr){for(var xr=v*s,gr=sr.createImageData(v,s),nr=gr.data,K=0;K<xr;K++){var yr=K*4;nr[yr]=0,nr[yr+1]=0,nr[yr+2]=0,nr[yr+3]=r[K]}sr.putImageData(gr,0,0),h.save(),h.imageSmoothingEnabled=!1,h.globalCompositeOperation="destination-in",h.drawImage(V,0,0,c,d),h.restore()}},p=!i||i==="all"||i==="underlay",S=(!i||i==="all"||i==="shadows")&&n.contactShadowStrength>.001,k=!i||i==="all"||i==="bodies",C=(!i||i==="all"||i==="shadows")&&n.grooveStrength>.001,b=(!i||i==="all")&&n.highlightStrength>.001,M=(!i||i==="all"||i==="needles")&&n.needleReliefStrength>.005;if(l&&p&&(h.save(),h.imageSmoothingEnabled=!0,h.imageSmoothingQuality="high",h.drawImage(l,0,0,c,d),h.restore()),f.length===0||i==="underlay")return w(),m;for(var y=n.lightVector.x,g=n.lightVector.y,I=n.lightVector.z,R=Math.sqrt(y*y+g*g),P=Math.min(1.2,Math.max(.6,1.1-Math.abs(I)*.4)),x=48,O=Math.ceil(f.length/x),T=0;T<O;T++){var L=T*x,E=Math.min(f.length,L+x),A=f.slice(L,E);if(S){h.save(),h.lineCap="round",h.lineJoin="round",h.strokeStyle="rgba(0, 0, 0, ".concat(n.contactShadowStrength.toFixed(3),")");var D=qe(A),G;try{for(D.s();!(G=D.n()).done;){var N=G.value,X=N.width*o;h.lineWidth=X*1.08;var Y=-y*.6*o,F=-g*.6*o;h.beginPath(),h.moveTo(N.x1*o+Y,N.y1*o+F),h.lineTo(N.x2*o+Y,N.y2*o+F),h.stroke()}}catch(Z){D.e(Z)}finally{D.f()}h.restore()}if(k){h.save(),h.lineCap="round",h.lineJoin="round",h.globalAlpha=Math.min(1,Math.max(.5,n.bodyOpacity));var U=qe(A),j;try{for(U.s();!(j=U.n()).done;){var H=j.value,Q=H.x1*o,$=H.y1*o,or=H.x2*o,rr=H.y2*o,ir=H.width*o;h.lineWidth=ir,h.strokeStyle=u?"rgb(128,128,128)":ft(h,H,Q,$,or,rr),h.beginPath(),h.moveTo(Q,$),h.lineTo(or,rr),h.stroke()}}catch(Z){U.e(Z)}finally{U.f()}h.restore()}if(C){h.save(),h.lineCap="round",h.lineJoin="round";var z=qe(A),lr;try{var er=function(){var V=lr.value,sr=V.x1*o,xr=V.y1*o,gr=V.x2*o,nr=V.y2*o,K=V.width*o,yr=-Math.sin(V.angle),jr=Math.cos(V.angle),Ir=yr*y+jr*g,$r=Ir>=0?1:-1,Mr=-yr*$r,zr=-jr*$r,Nr=R>0?Math.abs(Ir)/R:.5,Or=Math.min(1,Math.max(.25,Nr*P));h.lineWidth=K*.44;var Fr=Mr*K*.22,Hr=zr*K*.22;h.strokeStyle=u?ha(fa,n.grooveStrength*Or):ft(h,V,sr+Fr,xr+Hr,gr+Fr,nr+Hr,function(Xr){return ha(Xr,n.grooveStrength*Or)}),h.beginPath(),h.moveTo(sr+Fr,xr+Hr),h.lineTo(gr+Fr,nr+Hr),h.stroke()};for(z.s();!(lr=z.n()).done;)er()}catch(Z){z.e(Z)}finally{z.f()}h.restore()}if(b){h.save(),h.lineCap="round",h.lineJoin="round";var tr=qe(A),J;try{var W=function(){var V=J.value,sr=V.x1*o,xr=V.y1*o,gr=V.x2*o,nr=V.y2*o,K=V.width*o,yr=-Math.sin(V.angle),jr=Math.cos(V.angle),Ir=yr*y+jr*g,$r=Ir>=0?1:-1,Mr=yr*$r,zr=jr*$r,Nr=R>0?Math.abs(Ir)/R:.5,Or=Math.min(1.35,Math.max(.75,1.25-Math.abs(I)*.45)),Fr=Math.min(1,Math.max(.25,Nr*Or)),Hr=Mr*K*.14,Xr=zr*K*.14,Wr=K*(.32+.12*n.edgeSoftness);h.lineWidth=Wr,h.strokeStyle=u?vt(fa,n.highlightStrength*.65*Fr):ft(h,V,sr+Hr,xr+Xr,gr+Hr,nr+Xr,function(ee){return vt(ee,n.highlightStrength*.65*Fr)}),h.beginPath(),h.moveTo(sr+Hr,xr+Xr),h.lineTo(gr+Hr,nr+Xr),h.stroke();var Zr=Mr*K*.18,_r=zr*K*.18;h.lineWidth=K*.16,h.strokeStyle=u?vt(fa,n.highlightStrength*.95*Fr):ft(h,V,sr+Zr,xr+_r,gr+Zr,nr+_r,function(ee){return vt(ee,n.highlightStrength*.95*Fr)}),h.beginPath(),h.moveTo(sr+Zr,xr+_r),h.lineTo(gr+Zr,nr+_r),h.stroke()};for(tr.s();!(J=tr.n()).done;)W()}catch(Z){tr.e(Z)}finally{tr.f()}h.restore()}}if(M&&typeof h.arc=="function"&&typeof h.fill=="function"){var wr=new Map,br=function(V,sr,xr,gr){var nr="".concat(gr,"_").concat(Math.round(V*20),"_").concat(Math.round(sr*20)),K=wr.get(nr);K?(K.degree+=1,K.swidth=Math.max(K.swidth,xr)):wr.set(nr,{x:V,y:sr,swidth:xr,degree:1,regionId:gr})},Ar=qe(f),mr;try{for(Ar.s();!(mr=Ar.n()).done;){var cr=mr.value,ur=cr.width*o;br(cr.x1,cr.y1,ur,cr.regionId),br(cr.x2,cr.y2,ur,cr.regionId)}}catch(Z){Ar.e(Z)}finally{Ar.f()}h.save();var fr=qe(wr.values()),Pr;try{for(fr.s();!(Pr=fr.n()).done;){var hr=Pr.value,q=hr.x*o,vr=hr.y*o,pr=hr.degree>=2;if(pr){var Tr=Math.max(.6,hr.swidth*.18),Er=(n.needleReliefStrength*.25).toFixed(3);h.fillStyle="rgba(0, 0, 0, ".concat(Er,")"),h.beginPath(),h.arc(q,vr,Tr,0,Math.PI*2),h.fill();var ar=Math.max(.4,hr.swidth*.08),Lr=Math.min(.4,n.needleReliefStrength*.45).toFixed(3);h.fillStyle=u?"rgba(16, 16, 16, ".concat(Lr,")"):"rgba(15, 12, 10, ".concat(Lr,")"),h.beginPath(),h.arc(q,vr,ar,0,Math.PI*2),h.fill()}else{var Sr=Math.max(.8,hr.swidth*.24),dr=(n.needleReliefStrength*.4).toFixed(3);h.fillStyle="rgba(0, 0, 0, ".concat(dr,")"),h.beginPath(),h.arc(q,vr,Sr,0,Math.PI*2),h.fill();var Cr=Math.max(.5,hr.swidth*.12),Dr=Math.min(.65,n.needleReliefStrength*.9).toFixed(3);h.fillStyle=u?"rgba(16, 16, 16, ".concat(Dr,")"):"rgba(15, 12, 10, ".concat(Dr,")"),h.beginPath(),h.arc(q,vr,Cr,0,Math.PI*2),h.fill()}}}catch(Z){fr.e(Z)}finally{fr.f()}h.restore()}return w(),m};var Do=.06,Uo=16,Go=48;var dn=function(e,r,t,n){for(var o,l,i,u=arguments.length>4&&arguments[4]!==void 0?arguments[4]:{},v=(o=u.maxModulation)!==null&&o!==void 0?o:Do,s=(l=u.darkMin)!==null&&l!==void 0?l:Uo,f=(i=u.darkMax)!==null&&i!==void 0?i:Go,c=Math.max(1,f-s),d=0;d<n;d++){var m=d*4,h=e[m+3];if(h===0){t[m]=0,t[m+1]=0,t[m+2]=0,t[m+3]=0;continue}var w=e[m],p=e[m+1],S=e[m+2],k=r[m],C=r[m+1],b=r[m+2],M=r[m+3],y=128;if(M>0){var g=.299*k+.587*C+.114*b,I=M/255;y=128+I*(g-128)}var R=(y-128)/128,P=.299*w+.587*p+.114*S,x=0;P>=f?x=1:P>s&&(x=(P-s)/c);var O=1+R*v*x;if(O>1){var T=Math.max(w,p,S);T>0&&T*O>255&&(O=255/T)}t[m]=Math.round(Math.max(0,Math.min(255,w*O))),t[m+1]=Math.round(Math.max(0,Math.min(255,p*O))),t[m+2]=Math.round(Math.max(0,Math.min(255,S*O))),t[m+3]=h}},mn=function(e,r,t,n,o){if(!n||Object.keys(n).length===0){r.set(e);return}for(var l=an(n,o),i=0;i<t;i++){var u=i*4,v=e[u+3];if(v===0){r[u]=0,r[u+1]=0,r[u+2]=0,r[u+3]=0;continue}var s=e[u],f=e[u+1],c=e[u+2],d=l(s,f,c);r[u]=d.r,r[u+1]=d.g,r[u+2]=d.b,r[u+3]=v}};var pn=function(e,r){var t,n,o=arguments.length>2&&arguments[2]!==void 0?arguments[2]:{},l=e.width,i=e.height;if(l<=0||i<=0)return r??e;var u=r===e,v=e;if(u){var s=Qr(l,i),f=s.getContext("2d");f&&(f.drawImage(e,0,0),v=s)}var c=r??Qr(l,i);c.width=l,c.height=i;var d=c.getContext("2d");if(!d)return c;d.clearRect(0,0,l,i);var m=Math.min(l,i),h=(t=o.shadowBlur)!==null&&t!==void 0?t:Math.max(3,Math.round(m*.02)),w=Math.max(1,Math.round(m*.008)),p=Math.max(2,Math.round(m*.016)),S=(n=o.shadowOpacity)!==null&&n!==void 0?n:.45;d.save(),d.shadowColor="rgba(0, 0, 0, ".concat(S,")"),d.shadowBlur=h,d.shadowOffsetX=w,d.shadowOffsetY=p,d.drawImage(v,0,0),d.restore(),d.drawImage(v,0,0);var k=Qr(l,i),C=k.getContext("2d");if(C){var b=Math.max(1,Math.round(m*.006));C.drawImage(v,-b,-b),C.globalCompositeOperation="source-out",C.drawImage(v,0,0),d.save(),d.globalCompositeOperation="screen",d.globalAlpha=.35,d.drawImage(k,0,0),d.restore()}var M=Qr(l,i),y=M.getContext("2d");if(y){var g=Math.max(1,Math.round(m*.008));y.drawImage(v,g,g),y.globalCompositeOperation="source-out",y.drawImage(v,0,0),d.save(),d.globalCompositeOperation="multiply",d.globalAlpha=.4,d.drawImage(M,0,0),d.restore()}return c};function ca(a,e){var r=typeof Symbol<"u"&&a[Symbol.iterator]||a["@@iterator"];if(!r){if(Array.isArray(a)||(r=Ho(a))||e&&a&&typeof a.length=="number"){r&&(a=r);var t=0,n=function(){};return{s:n,n:function(){return t>=a.length?{done:!0}:{done:!1,value:a[t++]}},e:function(v){throw v},f:n}}throw new TypeError(`Invalid attempt to iterate non-iterable instance.
In order to be iterable, non-array objects must have a [Symbol.iterator]() method.`)}var o,l=!0,i=!1;return{s:function(){r=r.call(a)},n:function(){var v=r.next();return l=v.done,v},e:function(v){i=!0,o=v},f:function(){try{l||r.return==null||r.return()}finally{if(i)throw o}}}}function Ho(a,e){if(a){if(typeof a=="string")return gn(a,e);var r={}.toString.call(a).slice(8,-1);return r==="Object"&&a.constructor&&(r=a.constructor.name),r==="Map"||r==="Set"?Array.from(a):r==="Arguments"||/^(?:Ui|I)nt(?:8|16|32)(?:Clamped)?Array$/.test(r)?gn(a,e):void 0}}function gn(a,e){(e==null||e>a.length)&&(e=a.length);for(var r=0,t=Array(e);r<e;r++)t[r]=a[r];return t}function yn(a,e){var r=Object.keys(a);if(Object.getOwnPropertySymbols){var t=Object.getOwnPropertySymbols(a);e&&(t=t.filter(function(n){return Object.getOwnPropertyDescriptor(a,n).enumerable})),r.push.apply(r,t)}return r}function wn(a){for(var e=1;e<arguments.length;e++){var r=arguments[e]!=null?arguments[e]:{};e%2?yn(Object(r),!0).forEach(function(t){Te(a,t,r[t])}):Object.getOwnPropertyDescriptors?Object.defineProperties(a,Object.getOwnPropertyDescriptors(r)):yn(Object(r)).forEach(function(t){Object.defineProperty(a,t,Object.getOwnPropertyDescriptor(r,t))})}return a}var Bo=6,bn=new WeakMap,$o=12,ht=new Map,No=function(e){var r=e.length;if(r===0)return 0;var t=Math.floor(r/4),n=2166136261,o=2654435769;if(t>0)for(var l=new Uint32Array(e.buffer,e.byteOffset,t),i=0;i<t;i++){var u=l[i];n=Math.imul(n^u,1540483477)>>>0,o=Math.imul(o^u>>>16,668265261)>>>0}for(var v=t*4;v<r;v++)n=Math.imul(n^e[v],1540483477)>>>0;return(n^o)>>>0};var Mn=function(e){return e<=256?256:e<=512?512:e<=768?768:e<=1024?1024:e<=1536?1536:2048},Xo=function(e,r,t){var n=arguments.length>3&&arguments[3]!==void 0?arguments[3]:we,o=t==="interactive"?n.materialScaleInteractive:n.materialScaleFinal,l=n.maxMaterialPixels,i=e*r*o*o;if(i<=l)return o;var u=Math.sqrt(Math.max(0,l-1)/(e*r));return Math.min(o,u)},Yo=function(e){return!e||e===Ee?"":e.map(function(r){var t,n,o,l,i=r.rgb?"".concat(r.rgb.r,",").concat(r.rgb.g,",").concat(r.rgb.b):"";return"".concat((t=r.code)!==null&&t!==void 0?t:"",":").concat((n=r.name)!==null&&n!==void 0?n:"",":").concat((o=r.label)!==null&&o!==void 0?o:"",":").concat((l=r.hex)!==null&&l!==void 0?l:"",":").concat(i)}).join(";")},zo=function(e,r,t,n,o,l){var i=arguments.length>6&&arguments[6]!==void 0?arguments[6]:1,u=arguments.length>7?arguments[7]:void 0,v=arguments.length>8?arguments[8]:void 0,s=arguments.length>9?arguments[9]:void 0,f=arguments.length>10?arguments[10]:void 0,c=r==="interactive"&&e!=="unlimited-color",d=c?Mn(t):t,m=c?Mn(n):n,h=rn(l),w="";if(u&&Object.keys(u).length>0){var p=Object.entries(u).sort(function(M,y){var g=ne(M,1),I=g[0],R=ne(y,1),P=R[0];return I.localeCompare(P)});w=":map".concat(JSON.stringify(p))}var S=v&&v!=="all"?":diag".concat(v):"",k=s!==void 0?":v".concat(s):"",C=Yo(f),b=C?":cat".concat(C):"";return"".concat(e,":").concat(r,":").concat(d,"x").concat(m,":matScale").concat(i,":").concat(o??"default",":").concat(h).concat(w).concat(S).concat(k).concat(b)};var It=function(e,r){var t,n,o,l,i,u,v=arguments.length>2&&arguments[2]!==void 0?arguments[2]:{mode:"standard"},s=arguments.length>3&&arguments[3]!==void 0?arguments[3]:{},f=e.width,c=e.height;if(f<=0||c<=0)return r??e;var d=(t=v?.mode)!==null&&t!==void 0?t:"standard",m=(n=s.profile)!==null&&n!==void 0?n:"final",h=s.preset?wn(wn({},we),s.preset):we,w=Xo(f,c,m,h),p=(o=(l=v?.threadCatalog)!==null&&l!==void 0?l:s.threadCatalog)!==null&&o!==void 0?o:Ee,S=(i=s.sourceVersion)!==null&&i!==void 0?i:v?.sourceVersion,k=s.skipCache===!0,C=null,b,M=e.getContext("2d");if(M&&typeof M.getImageData=="function")try{C=new Uint8ClampedArray(M.getImageData(0,0,f,c).data),b=No(C)}catch{}var y=(u=s.sourceKey)!==null&&u!==void 0?u:v?.sourceKey,g=zo(d,m,f,c,s.threadWidth,h,w,v.colorMapping,s.diagnosticPass,S,p);if(!k&&y){var I="".concat(y,":").concat(g),R=ht.get(I);if(R&&(b===void 0||R.pixelHash===void 0||R.pixelHash===b)){R.timestamp=Date.now();var P=r??Qr(f,c);P.width=f,P.height=c;var x=P.getContext("2d");if(x)return x.clearRect(0,0,f,c),x.drawImage(R.canvas,0,0,f,c),P}}var O=bn.get(e);if(O||(O=new Map,bn.set(e,O)),!k){var T=O.get(g);if(T)if(b===void 0||T.pixelHash===void 0||T.pixelHash===b){T.timestamp=Date.now();var L=r??Qr(f,c);L.width=f,L.height=c;var E=L.getContext("2d");if(E)return E.clearRect(0,0,f,c),E.drawImage(T.canvas,0,0,f,c),L}else O.delete(g)}var A=_t(e,d,m),D=aa(A,d,v.colorMapping,p),G=va(D,A,d,s.threadWidth,h),N,X=!s.diagnosticPass||s.diagnosticPass==="all"||s.diagnosticPass==="underlay",Y=d==="unlimited-color",F=!s.diagnosticPass||s.diagnosticPass==="all",U=Y&&F;if(X){var j=Qr(A.width,A.height),H=j.getContext("2d");if(H){var Q=H.createImageData(A.width,A.height),$=Q.data;if(U)for(var or=A.width*A.height,rr=0;rr<or;rr++){var ir=rr*4;$[ir]=128,$[ir+1]=128,$[ir+2]=128,$[ir+3]=A.alphaMask[rr]>0?255:0}else if(Y)for(var z=A.imageData.data,lr=A.width*A.height,er=0;er<lr;er++){var tr=er*4;$[tr]=z[tr],$[tr+1]=z[tr+1],$[tr+2]=z[tr+2],$[tr+3]=A.alphaMask[er]>0?255:0}else{var J=ca(D),W;try{for(J.s();!(W=J.n()).done;)for(var wr=W.value,br=wr.color,Ar=br.r,mr=br.g,cr=br.b,ur=0;ur<wr.pixelIndices.length;ur++){var fr=wr.pixelIndices[ur],Pr=fr*4;$[Pr]=Ar,$[Pr+1]=mr,$[Pr+2]=cr,$[Pr+3]=A.alphaMask[fr]>0?255:0}}catch(Or){J.e(Or)}finally{J.f()}}H.putImageData(Q,0,0),N=j}}var hr=sa(G,A.alphaMask,void 0,h,w,N,s.diagnosticPass,U),q=r??Qr(f,c);q.width=f,q.height=c;var vr=q.getContext("2d");if(!vr)throw new Error("Unable to create context for final embroidery output");if(U&&C){var pr=C;if(v.colorMapping&&Object.keys(v.colorMapping).length>0){var Tr=new Uint8ClampedArray(C.length);mn(C,Tr,f*c,v.colorMapping,p),pr=Tr}var Er=Qr(f,c);Er.width=f,Er.height=c;var ar=Er.getContext("2d");if(ar&&typeof ar.getImageData=="function"){ar.clearRect(0,0,f,c),ar.imageSmoothingEnabled=!0,ar.imageSmoothingQuality="high",ar.drawImage(hr,0,0,f,c);var Lr=ar.getImageData(0,0,f,c),Sr=vr.createImageData(f,c);dn(pr,Lr.data,Sr.data,f*c),vr.putImageData(Sr,0,0)}else vr.clearRect(0,0,f,c),vr.imageSmoothingEnabled=!0,vr.imageSmoothingQuality="high",vr.drawImage(hr,0,0,f,c)}else vr.clearRect(0,0,f,c),vr.imageSmoothingEnabled=!0,vr.imageSmoothingQuality="high",vr.drawImage(hr,0,0,f,c);var dr=Qr(f,c),Cr=dr.getContext("2d");if(Cr){if(Cr.drawImage(q,0,0),O.size>=Bo){var Dr=null,Z=1/0,V=ca(O.entries()),sr;try{for(V.s();!(sr=V.n()).done;){var xr=ne(sr.value,2),gr=xr[0],nr=xr[1];nr.timestamp<Z&&(Z=nr.timestamp,Dr=gr)}}catch(Or){V.e(Or)}finally{V.f()}Dr&&O.delete(Dr)}if(O.set(g,{key:g,canvas:dr,timestamp:Date.now(),pixelHash:b}),y){var K="".concat(y,":").concat(g);if(ht.size>=$o){var yr=null,jr=1/0,Ir=ca(ht.entries()),$r;try{for(Ir.s();!($r=Ir.n()).done;){var Mr=ne($r.value,2),zr=Mr[0],Nr=Mr[1];Nr.timestamp<jr&&(jr=Nr.timestamp,yr=zr)}}catch(Or){Ir.e(Or)}finally{Ir.f()}yr&&ht.delete(yr)}ht.set(K,{key:K,canvas:dr,timestamp:Date.now(),pixelHash:b})}}return q};function ce(a,e){var r=typeof Symbol<"u"&&a[Symbol.iterator]||a["@@iterator"];if(!r){if(Array.isArray(a)||(r=Wo(a))||e&&a&&typeof a.length=="number"){r&&(a=r);var t=0,n=function(){};return{s:n,n:function(){return t>=a.length?{done:!0}:{done:!1,value:a[t++]}},e:function(v){throw v},f:n}}throw new TypeError(`Invalid attempt to iterate non-iterable instance.
In order to be iterable, non-array objects must have a [Symbol.iterator]() method.`)}var o,l=!0,i=!1;return{s:function(){r=r.call(a)},n:function(){var v=r.next();return l=v.done,v},e:function(v){i=!0,o=v},f:function(){try{l||r.return==null||r.return()}finally{if(i)throw o}}}}function Wo(a,e){if(a){if(typeof a=="string")return kn(a,e);var r={}.toString.call(a).slice(8,-1);return r==="Object"&&a.constructor&&(r=a.constructor.name),r==="Map"||r==="Set"?Array.from(a):r==="Arguments"||/^(?:Ui|I)nt(?:8|16|32)(?:Clamped)?Array$/.test(r)?kn(a,e):void 0}}function kn(a,e){(e==null||e>a.length)&&(e=a.length);for(var r=0,t=Array(e);r<e;r++)t[r]=a[r];return t}function An(a,e){var r=Object.keys(a);if(Object.getOwnPropertySymbols){var t=Object.getOwnPropertySymbols(a);e&&(t=t.filter(function(n){return Object.getOwnPropertyDescriptor(a,n).enumerable})),r.push.apply(r,t)}return r}function Ve(a){for(var e=1;e<arguments.length;e++){var r=arguments[e]!=null?arguments[e]:{};e%2?An(Object(r),!0).forEach(function(t){Te(a,t,r[t])}):Object.getOwnPropertyDescriptors?Object.defineProperties(a,Object.getOwnPropertyDescriptors(r)):An(Object(r)).forEach(function(t){Object.defineProperty(a,t,Object.getOwnPropertyDescriptor(r,t))})}return a}var qo="image/png",Pn=.92,Vo={x:0,y:0,width:100,height:100},Ko=function(e){var r=e.template,t=e.artwork,n=e.artworks,o=e.printAreaId,l=e.artworkEmbroidery,i=e.artworkEmbroideries;if(n){var u=Be(r),v=u.map(function(c){var d=n[c.id];if(d){var m=i&&c.id in i?i[c.id]:c.id===o?l:void 0;return Ve({key:c.id,printArea:c,artwork:d},m!==void 0?{embroidery:m}:{})}}).filter(function(c){return!!c});if(v.length)return v}if(!t)return[];var s=Qt(r,o),f=i&&s.id in i?i[s.id]:l;return[Ve({key:s.id,printArea:s,artwork:t},f!==void 0?{embroidery:f}:{})]},Ke=function(e){return typeof HTMLCanvasElement<"u"&&e instanceof HTMLCanvasElement?Promise.resolve(e):typeof HTMLImageElement<"u"&&e instanceof HTMLImageElement?e.complete?e.naturalWidth>0&&e.naturalHeight>0?Promise.resolve(e):Promise.reject(new Error("Failed to load image from source")):new Promise(function(r,t){e.onload=function(){return r(e)},e.onerror=function(){return t(new Error("Failed to load image from ".concat(e.currentSrc||e.src||"source")))}}):typeof e!="string"?Promise.resolve(e):new Promise(function(r,t){if(typeof Image>"u"){t(new Error("Image constructor is not available"));return}var n=new Image;n.crossOrigin="anonymous",n.onload=function(){return r(n)},n.onerror=function(){return t(new Error("Failed to load image from ".concat(e)))},n.src=e})},ga=function(e,r){var t=arguments.length>2&&arguments[2]!==void 0?arguments[2]:0,n=Math.min(t,r.width/2,r.height/2);e.beginPath(),e.moveTo(r.x+n,r.y),e.lineTo(r.x+r.width-n,r.y),e.quadraticCurveTo(r.x+r.width,r.y,r.x+r.width,r.y+n),e.lineTo(r.x+r.width,r.y+r.height-n),e.quadraticCurveTo(r.x+r.width,r.y+r.height,r.x+r.width-n,r.y+r.height),e.lineTo(r.x+n,r.y+r.height),e.quadraticCurveTo(r.x,r.y+r.height,r.x,r.y+r.height-n),e.lineTo(r.x,r.y+n),e.quadraticCurveTo(r.x,r.y,r.x+n,r.y),e.closePath()},ya=function(e,r){var t;if(e.globalAlpha=(t=r.opacity)!==null&&t!==void 0?t:1,"blendMode"in r&&r.blendMode&&(e.globalCompositeOperation=r.blendMode),"shadowColor"in r&&r.shadowColor){var n,o,l;e.shadowColor=r.shadowColor,e.shadowBlur=(n=r.shadowBlur)!==null&&n!==void 0?n:0,e.shadowOffsetX=(o=r.shadowOffsetX)!==null&&o!==void 0?o:0,e.shadowOffsetY=(l=r.shadowOffsetY)!==null&&l!==void 0?l:0}},Jo=function(e,r,t){var n,o,l,i;e.save(),ya(e,r);var u=r.colorRole==="product"?(n=t.productColor)!==null&&n!==void 0?n:r.fill:r.colorRole==="accent"&&(o=t.accentColor)!==null&&o!==void 0?o:r.fill,v=r.strokeColorRole==="product"?(l=t.productColor)!==null&&l!==void 0?l:r.stroke:r.strokeColorRole==="accent"&&(i=t.accentColor)!==null&&i!==void 0?i:r.stroke;e.fillStyle=u,r.shape==="ellipse"?(e.beginPath(),e.ellipse(r.rect.x+r.rect.width/2,r.rect.y+r.rect.height/2,r.rect.width/2,r.rect.height/2,0,0,Math.PI*2)):r.shape==="rounded-rect"?ga(e,r.rect,r.cornerRadius):(e.beginPath(),e.rect(r.rect.x,r.rect.y,r.rect.width,r.rect.height)),e.fill(),e.shadowColor="transparent",v&&r.strokeWidth&&(e.strokeStyle=v,e.lineWidth=r.strokeWidth,e.stroke()),e.restore()},Qo=function(e,r,t,n){if(r==="ellipse"){e.beginPath(),e.ellipse(t.x+t.width/2,t.y+t.height/2,t.width/2,t.height/2,0,0,Math.PI*2);return}if(r==="rounded-rect"){ga(e,t,n);return}e.beginPath(),e.rect(t.x,t.y,t.width,t.height)},Tn=function(e,r,t){var n,o,l,i,u=(n=(o=r.clipPath)===null||o===void 0?void 0:o.rect)!==null&&n!==void 0?n:t,v=(l=(i=r.clipPath)===null||i===void 0?void 0:i.cornerRadius)!==null&&l!==void 0?l:r.cornerRadius;v?ga(e,u,v):(e.beginPath(),e.rect(u.x,u.y,u.width,u.height)),e.clip()},En=function(e,r){var t,n;if((t=r.clipPath)!==null&&t!==void 0&&(t=t.exclude)!==null&&t!==void 0&&t.length){e.save(),e.globalCompositeOperation="destination-out";var o=ce((n=r.clipPath.exclude)!==null&&n!==void 0?n:[]),l;try{for(o.s();!(l=o.n()).done;){var i=l.value;Qo(e,i.shape,i.rect,i.cornerRadius),e.fillStyle="#000000",e.fill()}}catch(u){o.e(u)}finally{o.f()}e.restore()}},Ie=function(e,r){var t=document.createElement("canvas");return t.width=Math.max(1,Math.ceil(e)),t.height=Math.max(1,Math.ceil(r)),t},In=function(e){if(!e)return Vo;var r=Math.min(100,Math.max(.01,e.width)),t=Math.min(100,Math.max(.01,e.height)),n=Math.min(100-r,Math.max(0,e.x)),o=Math.min(100-t,Math.max(0,e.y));return{x:n,y:o,width:r,height:t}},Zo=function(e){var r=In(e);return r.x===0&&r.y===0&&r.width===100&&r.height===100},On=function(e,r){return e.artworkTransforms&&r.id in e.artworkTransforms?e.artworkTransforms[r.id]:e.artworkTransform},da=function(e,r){return e.artworkCrops&&r.id in e.artworkCrops?e.artworkCrops[r.id]:e.artworkCrop},_o=function(e,r){return e.artworkGeometries&&r.id in e.artworkGeometries?e.artworkGeometries[r.id]:e.artworkGeometry},ri=function(e,r){var t=e.artworkEmbroideries&&r.id in e.artworkEmbroideries?e.artworkEmbroideries[r.id]:e.artworkEmbroidery;return t&&Yr(t)==="object"&&"mode"in t?t:void 0},xe=function(e,r){var t=e.getContext("2d");if(!t)throw new Error(r);return t},ei=function(e,r){if(Zo(r))return e;var t=In(r),n=t.x/100*e.width,o=t.y/100*e.height,l=t.width/100*e.width,i=t.height/100*e.height,u=Ie(l,i),v=xe(u,"Unable to create mockup cropped artwork context");return v.drawImage(e,n,o,l,i,0,0,u.width,u.height),u},ti=function(e,r,t,n){var o,l,i,u,v,s,f,c=Ie(t.width,t.height),d=xe(c,"Unable to create mockup prepared artwork context"),m=(o=On(n,r))!==null&&o!==void 0?o:{},h=ei(e,da(n,r)),w=Ne(e.width,e.height,{x:0,y:0,width:t.width,height:t.height},(l=r.fit)!==null&&l!==void 0?l:"contain"),p=(i=da(n,r))!==null&&i!==void 0?i:{x:0,y:0,width:100,height:100},S=p.width/100*w.width,k=p.height/100*w.height,C=w.x-t.width/2+p.x/100*w.width,b=w.y-t.height/2+p.y/100*w.height,M=t.width/2+((u=m.offsetX)!==null&&u!==void 0?u:0),y=t.height/2+((v=m.offsetY)!==null&&v!==void 0?v:0),g=(s=m.scale)!==null&&s!==void 0?s:1;return d.save(),d.translate(M,y),d.rotate(((f=m.rotation)!==null&&f!==void 0?f:0)*Math.PI/180),d.scale(g,g),d.drawImage(h,C,b,S,k),d.restore(),c},Sn=function(e,r,t,n){var o=Zt(n.rect,n.canvas,t),l=o.x+o.width/2,i=o.y+o.height/2;e.save(),e.beginPath(),e.rect(t.x,t.y,t.width,t.height),e.clip(),e.translate(l,i),e.rotate(o.rotation*Math.PI/180);var u=n.crop;if(u&&typeof u.x=="number"&&typeof u.y=="number"&&typeof u.width=="number"&&typeof u.height=="number"&&(u.x!==0||u.y!==0||u.width!==100||u.height!==100)){var v=r.naturalWidth||r.width,s=r.naturalHeight||r.height,f=u.x/100*v,c=u.y/100*s,d=u.width/100*v,m=u.height/100*s,h=-o.width/2+u.x/100*o.width,w=-o.height/2+u.y/100*o.height,p=u.width/100*o.width,S=u.height/100*o.height;e.drawImage(r,f,c,d,m,h,w,p,S)}else e.drawImage(r,-o.width/2,-o.height/2,o.width,o.height);e.restore()},ma=function(e,r,t,n,o,l){var i=Zt(n.rect,n.canvas,t),u=i.x+i.width/2,v=i.y+i.height/2,s=n.crop,f=s&&typeof s.x=="number"&&typeof s.y=="number"&&typeof s.width=="number"&&typeof s.height=="number"&&(s.x!==0||s.y!==0||s.width!==100||s.height!==100);if(e.save(),e.beginPath(),e.rect(t.x,t.y,t.width,t.height),e.clip(),f&&s){var c,d=((s.x+s.width/2)/100-.5)*i.width,m=((s.y+s.height/2)/100-.5)*i.height,h=((c=i.rotation)!==null&&c!==void 0?c:0)*Math.PI/180,w=Math.cos(h),p=Math.sin(h),S=d*w-m*p,k=d*p+m*w;e.translate(u+S,v+k),e.rotate(h),(o||l)&&e.scale(o?-1:1,l?-1:1);var C=r.naturalWidth||r.width,b=r.naturalHeight||r.height,M=s.x/100*C,y=s.y/100*b,g=s.width/100*C,I=s.height/100*b,R=s.width/100*i.width,P=s.height/100*i.height;e.drawImage(r,M,y,g,I,-R/2,-P/2,R,P)}else{var x;e.translate(u,v),e.rotate(((x=i.rotation)!==null&&x!==void 0?x:0)*Math.PI/180),(o||l)&&e.scale(o?-1:1,l?-1:1),e.drawImage(r,-i.width/2,-i.height/2,i.width,i.height)}e.restore()},Cn=function(e,r){return{x:r.x*e.width,y:r.y*e.height}},pa=function(e){var r=arguments.length>1&&arguments[1]!==void 0?arguments[1]:[];if(r.length){var t=xe(e,"Unable to apply mockup artwork effects"),n=ce(r),o;try{for(n.s();!(o=n.n()).done;){var l,i=o.value;if(t.save(),t.globalAlpha=(l=i.opacity)!==null&&l!==void 0?l:1,i.blendMode&&(t.globalCompositeOperation=i.blendMode),i.type==="linear-gradient"){var u=Cn(e,i.from),v=Cn(e,i.to),s=t.createLinearGradient(u.x,u.y,v.x,v.y),f=ce(i.stops),c;try{for(f.s();!(c=f.n()).done;){var d=c.value;s.addColorStop(d.offset,d.color)}}catch(m){f.e(m)}finally{f.f()}t.fillStyle=s,t.fillRect(0,0,e.width,e.height)}t.restore()}}catch(m){n.e(m)}finally{n.f()}}},ai=(function(){var a=Jr(_.default.mark(function e(r,t){var n,o;return _.default.wrap(function(l){for(;;)switch(l.prev=l.next){case 0:return l.next=1,Ke(t.src);case 1:n=l.sent,o=Ne(n.width,n.height,t.rect,t.fit),r.save(),ya(r,t),r.beginPath(),r.rect(t.rect.x,t.rect.y,t.rect.width,t.rect.height),r.clip(),t.blendMode&&(r.globalCompositeOperation=t.blendMode),r.drawImage(n,o.x,o.y,o.width,o.height),r.restore();case 2:case"end":return l.stop()}},e)}));return function(r,t){return a.apply(this,arguments)}})(),ni=function(e,r){var t,n,o;e.save(),ya(e,r),e.fillStyle=r.fill,e.textAlign=(t=r.align)!==null&&t!==void 0?t:"left",e.font="".concat((n=r.fontWeight)!==null&&n!==void 0?n:"500"," ").concat(r.fontSize,"px ").concat((o=r.fontFamily)!==null&&o!==void 0?o:"Outfit, Arial, sans-serif"),e.fillText(r.text,r.x,r.y),e.restore()},xn=(function(){var a=Jr(_.default.mark(function e(r,t,n){return _.default.wrap(function(o){for(;;)switch(o.prev=o.next){case 0:if(t.type!=="shape"){o.next=1;break}return Jo(r,t,n),o.abrupt("return");case 1:if(t.type!=="image"){o.next=3;break}return o.next=2,ai(r,t);case 2:return o.abrupt("return");case 3:ni(r,t);case 4:case"end":return o.stop()}},e)}));return function(r,t,n){return a.apply(this,arguments)}})(),Rn=(function(){var a=Jr(_.default.mark(function e(r,t){var n,o,l,i,u;return _.default.wrap(function(v){for(;;)switch(v.prev=v.next){case 0:if(t.surfaceMap){v.next=1;break}return v.abrupt("return");case 1:return v.next=2,Ke(t.surfaceMap.src);case 2:i=v.sent,u=Ne(i.width,i.height,t.surfaceMap.rect,(n=t.surfaceMap.fit)!==null&&n!==void 0?n:"cover"),r.save(),r.globalAlpha=(o=t.surfaceMap.opacity)!==null&&o!==void 0?o:.45,r.globalCompositeOperation=(l=t.surfaceMap.blendMode)!==null&&l!==void 0?l:"soft-light",r.drawImage(i,u.x,u.y,u.width,u.height),r.restore();case 3:case"end":return v.stop()}},e)}));return function(r,t){return a.apply(this,arguments)}})(),Ln=(function(){var a=Jr(_.default.mark(function e(r,t){var n,o,l;return _.default.wrap(function(i){for(;;)switch(i.prev=i.next){case 0:if(t.mask){i.next=1;break}return i.abrupt("return");case 1:return i.next=2,Ke(t.mask.src);case 2:o=i.sent,l=Ne(o.width,o.height,t.mask.rect,(n=t.mask.fit)!==null&&n!==void 0?n:"cover"),r.save(),r.globalAlpha=1,r.globalCompositeOperation="destination-in",r.drawImage(o,l.x,l.y,l.width,l.height),r.restore();case 3:case"end":return i.stop()}},e)}));return function(r,t){return a.apply(this,arguments)}})(),oi=(function(){var a=Jr(_.default.mark(function e(r,t,n,o){var l,i,u,v,s,f,c,d,m,h,w,p,S,k;return _.default.wrap(function(C){for(;;)switch(C.prev=C.next){case 0:return f=(l=(i=n.clipPath)===null||i===void 0?void 0:i.rect)!==null&&l!==void 0?l:$e(n),r.save(),r.globalAlpha=(u=n.opacity)!==null&&u!==void 0?u:1,r.globalCompositeOperation=(v=n.blendMode)!==null&&v!==void 0?v:"source-over",Tn(r,n,f),n.rotation&&(r.translate(f.x+f.width/2,f.y+f.height/2),r.rotate(n.rotation*Math.PI/180),r.translate(-(f.x+f.width/2),-(f.y+f.height/2))),c=_o(o,n),d=ri(o,n),c?(m=n.artworkEffects,d||m!=null&&m.length?(h=Ie(c.rect.width,c.rect.height),w=xe(h,"Unable to create mockup geometry artwork context"),w.drawImage(t,0,0,h.width,h.height),d&&It(h,h,d),pa(h,m),Sn(r,h,f,c)):Sn(r,t,f,c)):On(o,n)||da(o,n)||(s=n.artworkEffects)!==null&&s!==void 0&&s.length||d?(p=ti(t,n,f,o),d&&It(p,p,d),pa(p,n.artworkEffects),r.drawImage(p,f.x,f.y)):(k=Ne(t.width,t.height,f,(S=n.fit)!==null&&S!==void 0?S:"contain"),r.drawImage(t,k.x,k.y,k.width,k.height)),C.next=1,Rn(r,n);case 1:return C.next=2,Ln(r,n);case 2:En(r,n),r.restore();case 3:case"end":return C.stop()}},e)}));return function(r,t,n,o){return a.apply(this,arguments)}})(),wa=(function(){var a=Jr(_.default.mark(function e(r,t,n){var o,l,i,u,v,s;return _.default.wrap(function(f){for(;;)switch(f.prev=f.next){case 0:return f.next=1,Ke(r);case 1:return i=f.sent,u=(o=(l=t.clipPath)===null||l===void 0?void 0:l.rect)!==null&&o!==void 0?o:$e(t),v=Ie(u.x+u.width,u.y+u.height),s=xe(v,"Unable to create mockup artwork canvas context"),f.next=2,oi(s,i,t,n);case 2:return f.abrupt("return",v);case 3:case"end":return f.stop()}},e)}));return function(r,t,n){return a.apply(this,arguments)}})(),ii=(function(){var a=Jr(_.default.mark(function e(r,t,n,o){var l,i,u,v,s,f,c,d,m,h,w,p,S,k,C,b,M,y,g,I,R,P,x,O,T,L,E;return _.default.wrap(function(A){for(;;)switch(A.prev=A.next){case 0:h=(l=(i=n.clipPath)===null||i===void 0?void 0:i.rect)!==null&&l!==void 0?l:$e(n),r.save(),r.globalAlpha=(u=n.opacity)!==null&&u!==void 0?u:1,r.globalCompositeOperation=(v=n.blendMode)!==null&&v!==void 0?v:"source-over",Tn(r,n,h),n.rotation&&(r.translate(h.x+h.width/2,h.y+h.height/2),r.rotate(n.rotation*Math.PI/180),r.translate(-(h.x+h.width/2),-(h.y+h.height/2))),w=new Map,p=ce(t.layers);try{for(p.s();!(S=p.n()).done;)k=S.value,w.has(k.source)||w.set(k.source,Ke(k.source))}catch(D){p.e(D)}finally{p.f()}return C=new Map,A.next=1,Promise.all(Array.from(w,(function(){var D=Jr(_.default.mark(function G(N){var X,Y,F,U,j;return _.default.wrap(function(H){for(;;)switch(H.prev=H.next){case 0:return X=ne(N,2),Y=X[0],F=X[1],U=C,j=Y,H.next=1,F;case 1:U.set.call(U,j,H.sent);case 2:case"end":return H.stop()}},G)}));return function(G){return D.apply(this,arguments)}})()));case 1:b=(s=(f=(c=t.canvas)!==null&&c!==void 0?c:o==null||(d=o.artworkGeometries)===null||d===void 0||(d=d[n.id])===null||d===void 0?void 0:d.canvas)!==null&&f!==void 0?f:o==null||(m=o.artworkGeometry)===null||m===void 0?void 0:m.canvas)!==null&&s!==void 0?s:{width:h.width,height:h.height},M=ce(t.layers),A.prev=2,M.s();case 3:if((y=M.n()).done){A.next=6;break}if(g=y.value,I=C.get(g.source),I){A.next=4;break}return A.abrupt("continue",5);case 4:R={rect:g.rect,crop:g.crop,canvas:b},P=t.embroideryType==="puff",x=_a(t,g),O=n.artworkEffects,x||O!=null&&O.length||P?(T=Ie(g.rect.width,g.rect.height),L=xe(T,"Unable to create mockup geometry artwork context"),L.drawImage(I,0,0,T.width,T.height),x&&It(T,T,x),P&&pn(T,T),pa(T,O),ma(r,T,h,R,g.flipX,g.flipY)):ma(r,I,h,R,g.flipX,g.flipY);case 5:A.next=3;break;case 6:A.next=8;break;case 7:A.prev=7,E=A.catch(2),M.e(E);case 8:return A.prev=8,M.f(),A.finish(8);case 9:return A.next=10,Rn(r,n);case 10:return A.next=11,Ln(r,n);case 11:En(r,n),r.restore();case 12:case"end":return A.stop()}},e,null,[[2,7,8,9]])}));return function(r,t,n,o){return a.apply(this,arguments)}})(),li=(function(){var a=Jr(_.default.mark(function e(r,t,n){var o,l,i,u,v;return _.default.wrap(function(s){for(;;)switch(s.prev=s.next){case 0:return i=(o=(l=t.clipPath)===null||l===void 0?void 0:l.rect)!==null&&o!==void 0?o:$e(t),u=Ie(i.x+i.width,i.y+i.height),v=xe(u,"Unable to create mockup artwork canvas context"),s.next=1,ii(v,r,t,n);case 1:return s.abrupt("return",u);case 2:case"end":return s.stop()}},e)}));return function(r,t,n){return a.apply(this,arguments)}})(),Lu=(function(){var a=Jr(_.default.mark(function e(r,t){var n,o,l,i,u,v,s,f,c,d,m,h,w,p,S,k,C,b,M,y;return _.default.wrap(function(g){for(;;)switch(g.prev=g.next){case 0:if(l=t.outputSize,i=t.canvas,u=t.sources,!(!l||!Number.isSafeInteger(l.width)||!Number.isSafeInteger(l.height)||l.width<=0||l.height<=0)){g.next=1;break}throw new Error("outputSize with positive integer width and height is required");case 1:v=Ie(l.width,l.height),s=xe(v,"Unable to create production layer canvas context"),f={x:0,y:0,width:l.width,height:l.height},c=(n=(o=r.canvas)!==null&&o!==void 0?o:i)!==null&&n!==void 0?n:{width:l.width,height:l.height},d=new Map,m=ce(r.layers);try{for(m.s();!(h=m.n()).done;)w=h.value,u&&u.has(w.source)?d.set(w.source,Promise.resolve(u.get(w.source))):d.has(w.source)||d.set(w.source,Ke(w.source))}catch(I){m.e(I)}finally{m.f()}return p=new Map,g.next=2,Promise.all(Array.from(d,(function(){var I=Jr(_.default.mark(function R(P){var x,O,T,L,E;return _.default.wrap(function(A){for(;;)switch(A.prev=A.next){case 0:return x=ne(P,2),O=x[0],T=x[1],L=p,E=O,A.next=1,T;case 1:L.set.call(L,E,A.sent);case 2:case"end":return A.stop()}},R)}));return function(R){return I.apply(this,arguments)}})()));case 2:S=ce(r.layers),g.prev=3,S.s();case 4:if((k=S.n()).done){g.next=7;break}if(C=k.value,b=p.get(C.source),b){g.next=5;break}return g.abrupt("continue",6);case 5:M={rect:C.rect,crop:C.crop,canvas:c},ma(s,b,f,M,C.flipX,C.flipY);case 6:g.next=4;break;case 7:g.next=9;break;case 8:g.prev=8,y=g.catch(3),S.e(y);case 9:return g.prev=9,S.f(),g.finish(9);case 10:return g.abrupt("return",v);case 11:case"end":return g.stop()}},e,null,[[3,8,9,10]])}));return function(r,t){return a.apply(this,arguments)}})();var ui=(function(){var a=Jr(_.default.mark(function e(r){var t,n,o,l,i,u,v,s,f,c,d,m,h,w,p,S,k,C,b,M,y,g,I,R,P,x,O,T,L,E,A,D,G,N,X,Y,F,U;return _.default.wrap(function(j){for(;;)switch(j.prev=j.next){case 0:t=r.template,n=r.artwork,o=r.artworks,l=r.printAreaId,i=r.pixelRatio,u=i===void 0?1:i,v=r.background,s=r.productColor,f=r.accentColor,c=r.artworkTransform,d=r.artworkTransforms,m=r.artworkCrop,h=r.artworkCrops,w=r.artworkGeometry,p=r.artworkGeometries,S=r.artworkEmbroidery,k=r.artworkEmbroideries,C=r.layerDocument,b=r.layerDocuments,M=Ie(Math.round(t.width*u),Math.round(t.height*u)),y=xe(M,"Unable to create mockup canvas context"),y.scale(u,u),y.fillStyle=v??t.background,y.fillRect(0,0,t.width,t.height),g=(t.layers||[]).filter(function(H){return!("renderPass"in H)||H.renderPass!=="overlay"}),I=(t.layers||[]).filter(function(H){return"renderPass"in H&&H.renderPass==="overlay"}),R=ce(g),j.prev=1,R.s();case 2:if((P=R.n()).done){j.next=4;break}return x=P.value,j.next=3,xn(y,x,{template:t,artwork:n,pixelRatio:u,background:v,productColor:s,accentColor:f,artworkTransform:c,artworkTransforms:d,artworkCrop:m,artworkCrops:h,artworkGeometry:w,artworkGeometries:p,artworkEmbroidery:S,artworkEmbroideries:k,layerDocument:C,layerDocuments:b});case 3:j.next=2;break;case 4:j.next=6;break;case 5:j.prev=5,Y=j.catch(1),R.e(Y);case 6:return j.prev=6,R.f(),j.finish(6);case 7:O=Be(t),T=St(t),L=Ko({template:t,artwork:n,artworks:o,printAreaId:l,artworkEmbroidery:S,artworkEmbroideries:k}),E=ce(O),j.prev=8,D=_.default.mark(function H(){var Q,$,or,rr,ir,z,lr,er,tr,J;return _.default.wrap(function(W){for(;;)switch(W.prev=W.next){case 0:if($=A.value,or=(Q=b?.[$.id])!==null&&Q!==void 0?Q:l===$.id||!l&&$.id===T.id?C:void 0,!(or&&or.layers&&or.layers.length>0)){W.next=2;break}return W.next=1,li(or,$,r);case 1:rr=W.sent,y.drawImage(rr,0,0),W.next=10;break;case 2:ir=L.filter(function(wr){return wr.printArea.id===$.id}),z=ce(ir),W.prev=3,z.s();case 4:if((lr=z.n()).done){W.next=7;break}return er=lr.value,W.next=5,wa(er.artwork,er.printArea,{template:t,artwork:er.artwork,artworks:o,printAreaId:er.printArea.id,pixelRatio:u,background:v,productColor:s,accentColor:f,artworkTransform:c,artworkTransforms:d,artworkCrop:m,artworkCrops:h,artworkGeometry:w,artworkGeometries:p,artworkEmbroidery:er.embroidery,artworkEmbroideries:k});case 5:tr=W.sent,y.drawImage(tr,0,0);case 6:W.next=4;break;case 7:W.next=9;break;case 8:W.prev=8,J=W.catch(3),z.e(J);case 9:return W.prev=9,z.f(),W.finish(9);case 10:case"end":return W.stop()}},H,null,[[3,8,9,10]])}),E.s();case 9:if((A=E.n()).done){j.next=11;break}return j.delegateYield(D(),"t0",10);case 10:j.next=9;break;case 11:j.next=13;break;case 12:j.prev=12,F=j.catch(8),E.e(F);case 13:return j.prev=13,E.f(),j.finish(13);case 14:G=ce(I),j.prev=15,G.s();case 16:if((N=G.n()).done){j.next=18;break}return X=N.value,j.next=17,xn(y,X,{template:t,artwork:n,pixelRatio:u,background:v,productColor:s,accentColor:f,artworkTransform:c,artworkTransforms:d,artworkCrop:m,artworkCrops:h,artworkGeometry:w,artworkGeometries:p,artworkEmbroidery:S,artworkEmbroideries:k,layerDocument:C,layerDocuments:b});case 17:j.next=16;break;case 18:j.next=20;break;case 19:j.prev=19,U=j.catch(15),G.e(U);case 20:return j.prev=20,G.f(),j.finish(20);case 21:return j.abrupt("return",M);case 22:case"end":return j.stop()}},e,null,[[1,5,6,7],[8,12,13,14],[15,19,20,21]])}));return function(r){return a.apply(this,arguments)}})(),vi=(function(){var a=Jr(_.default.mark(function e(r){var t,n,o,l,i,u,v,s,f,c,d,m,h,w;return _.default.wrap(function(p){for(;;)switch(p.prev=p.next){case 0:return p.next=1,ui(r);case 1:return m=p.sent,h=(t=(n=(o=r.mimeType)!==null&&o!==void 0?o:(l=r.template.previewExport)===null||l===void 0?void 0:l.mimeType)!==null&&n!==void 0?n:(i=r.template.export)===null||i===void 0?void 0:i.mimeType)!==null&&t!==void 0?t:qo,w=(u=(v=(s=r.quality)!==null&&s!==void 0?s:(f=r.template.previewExport)===null||f===void 0?void 0:f.quality)!==null&&v!==void 0?v:(c=r.template.export)===null||c===void 0?void 0:c.quality)!==null&&u!==void 0?u:Pn,p.abrupt("return",{fullName:(d=r.fileName)!==null&&d!==void 0?d:"".concat(r.template.id,".png"),mimeType:h,imageBase64:m.toDataURL(h,w),imageCanvas:m,width:m.width,height:m.height});case 2:case"end":return p.stop()}},e)}));return function(r){return a.apply(this,arguments)}})(),fi=function(e,r,t){return new Promise(function(n,o){e.toBlob(function(l){l?n(l):o(new Error("Unable to encode mockup canvas as a blob"))},r,t)})},hi=(function(){var a=Jr(_.default.mark(function e(r){var t,n,o,l,i,u,v;return _.default.wrap(function(s){for(;;)switch(s.prev=s.next){case 0:return s.next=1,vi(r);case 1:return u=s.sent,s.next=2,fi(u.imageCanvas,u.mimeType,(t=(n=(o=r.quality)!==null&&o!==void 0?o:(l=r.template.previewExport)===null||l===void 0?void 0:l.quality)!==null&&n!==void 0?n:(i=r.template.export)===null||i===void 0?void 0:i.quality)!==null&&t!==void 0?t:Pn);case 2:return v=s.sent,s.abrupt("return",Ve(Ve({},u),{},{imageBlob:v}));case 3:case"end":return s.stop()}},e)}));return function(r){return a.apply(this,arguments)}})(),ju=(function(){var a=Jr(_.default.mark(function e(r){var t,n;return _.default.wrap(function(o){for(;;)switch(o.prev=o.next){case 0:return o.next=1,hi(r);case 1:return t=o.sent,n=new File([t.imageBlob],t.fullName,{type:t.mimeType}),o.abrupt("return",Ve(Ve({},t),{},{imageFile:n}));case 2:case"end":return o.stop()}},e)}));return function(r){return a.apply(this,arguments)}})();return ro(si);})();
/*! Bundled license information:

@babel/runtime/helpers/regenerator.js:
  (*! regenerator-runtime -- Copyright (c) 2014-present, Facebook, Inc. -- license (MIT): https://github.com/babel/babel/blob/main/packages/babel-helpers/LICENSE *)
*/
