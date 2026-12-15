/* On-canvas files, lightweight local previews and editable screenshot OCR. */

const STUDIO_FILES = /\.(psd|psb|ai|pdf|docx?|xlsx?|pptx?|mp4|m4v|webm|mov|ogv)$/i;
const STUDIO_RASTERS = /\.(png|jpe?g|webp|avif|gif|bmp|tiff?|ico)$/i;
const STUDIO_GALLERY_IMAGES = /\.(png|jpe?g|webp|avif|gif)$/i;
const FILEBOX_ACCEPT = '.psd,.psb,.ai,.pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.mp4,.m4v,.webm,.mov,.ogv';
const FILEBOX_VIEW = new Map();
const FILEBOX_OCR = new Set();
const FILEBOX_TAB = 'application/x-studio-file-tab';
const FILEBOX_ARCHIVE_JOBS = new Map();
const FILEBOX_ARCHIVE_KINDS = new Set(['pdf','word','excel','ai','psd','image']);
const FILEBOX_ARCHIVE_TOPICS = {
  '方向':'#047857', '必交':'#2563eb', '合规':'#ad4227',
  '评分':'#965f0d', '加分':'#6d4bb2', '待核对':'#64748b',
};

function fileboxUrl(asset, view, options = {}) {
  return '/api/project/filebox?' + new URLSearchParams({cid:asset.cid, id:asset.id, view, ...options});
}

async function fileboxRequest(url, options) {
  const response = await fetch(url, options);
  const data = await response.json();
  if (!response.ok || !data.ok) throw new Error(data.error || '附件请求失败');
  return data;
}

async function uploadFileboxAsset(file, cid) {
  const name = file.name || '截图.png';
  if (file.size > 512 * 1024 * 1024) throw new Error('单个文件不能超过 512 MB');
  return (await fileboxRequest('/api/project/filebox?' + new URLSearchParams({cid, name}), {
    method:'POST', headers:{'Content-Type':'application/octet-stream'}, body:file
  })).asset;
}

function fileboxBoard(cid, boardId) {
  return CID === cid ? STORE.boards.find(board => board.id === boardId) : null;
}

function addFileboxNode(target, assets, position) {
  const project = assets.length === 1 && ['psd','ai'].includes(assets[0].kind);
  const id = studioNodeId();
  target.nodes.push({id, type:'filebox', title:project ? assets[0].name : '文件', assets,
    x:Math.round(position.x - 175), y:Math.round(position.y - 45), w:350, angle:0, z:++TOP_Z});
  if (target === BOARD) SELECTED = new Set([id]);
  return id;
}

async function importFileboxFiles(files, position = null, nodeId = '', separateMedia = false) {
  const cid = CID, boardId = BOARD.id;
  const origin = position || centerWorldPos();
  const accepted = Array.from(files).filter(file => STUDIO_FILES.test(file.name) || STUDIO_RASTERS.test(file.name));
  if (!accepted.length) { toast('请选择 PDF、Word、Excel、PSD、AI、图片或视频'); return; }
  let cards = 0;
  for (const file of accepted) {
    try {
      const asset = await uploadFileboxAsset(file, cid);
      const target = fileboxBoard(cid, boardId);
      if (!target) { toast('原件已保存在原项目'); return; }
      const standalone = separateMedia && ['psd','ai','video'].includes(asset.kind);
      const existing = standalone || !nodeId ? undefined
        : target.nodes.find(node => node.id === nodeId && node.type === 'filebox');
      if (existing?.locked) { toast('此文件框已锁定'); return; }
      if (existing?.assets.some(item => item.id === asset.id && item.name === asset.name)) continue;
      pushHistory();
      if (existing) {
        existing.assets.push(asset);
      } else {
        const id = addFileboxNode(target, [asset], {x:origin.x + cards++ * 384, y:origin.y});
        if (!standalone) nodeId = id;
      }
      if (target === BOARD) renderAll();
      saveDebounced();
    } catch (error) {
      toast(file.name + ' · ' + error.message);
    }
  }
  saveImmediate();
}

function chooseFileboxFiles(nodeId = '') {
  const input = document.getElementById('filebox-input');
  input.dataset.node = nodeId;
  input.click();
}

function fileboxView(node) {
  const key = 'studio-filebox:' + CID + ':' + BOARD.id + ':' + node.id;
  let state = FILEBOX_VIEW.get(key);
  if (!state) {
    let collapsed = false;
    try { collapsed = localStorage.getItem(key) === 'collapsed'; } catch {}
    state = {key, index:0, page:1, sheet:0, layers:false, mode:'scroll', open:false, collapsed, files:new Map()};
    FILEBOX_VIEW.set(key, state);
  }
  if (!node.assets[state.index]) state.index = 0;
  return state;
}

function renderFilebox(node) {
  const view = fileboxView(node);
  const asset = node.assets[view.index];
  const design = asset && ['psd','ai'].includes(asset.kind);
  const tabs = node.assets.map((item, index) => `<button class="filebox-doc-tab" type="button"
    aria-current="${index === view.index}" title="${esc(item.name)}" draggable="${!node.locked}"
    ondragstart="dragStudioFileTab(event,'${node.id}',${index})"
    onpointerdown="touchStudioFileTab(event,'${node.id}',${index})"
    oncontextmenu="fileboxContext(event,'${node.id}',${index})"
    onclick="if(!takeFileTabClick())selectFileboxAsset('${node.id}',${index})">${esc(item.name)}</button>`).join('');
  return `<section class="filebox" style="--filebox-height:${Number(node.fileboxHeight) || 420}px" ondragover="fileboxDragOver(event)" ondrop="dropFileboxFiles(event,'${node.id}')">
    <header class="filebox-bar">
      <div class="filebox-doc-tabs" onmousedown="if(event.target.closest('button'))event.stopPropagation()">${tabs || '<span class="filebox-empty-label">文件</span>'}</div>
      ${asset ? (() => {
        const fi = typeof detectStudioNodeFormat === 'function' ? detectStudioNodeFormat(node, view.index) : { label: (asset.name.split('.').pop() || 'FILE').toUpperCase(), color: '#475569' };
        return `<button type="button" class="filebox-conv-pill" style="--fmt-col:${fi.color}" title="当前格式：${esc(fi.label)} · 点击一键转换格式（导出 / 放入画布）" aria-label="转换 ${esc(asset.name)} 格式" onmousedown="event.stopPropagation()" onclick="openQuickNodeConverter('${node.id}',${view.index})"><span>${esc(fi.label)}</span><b>🔄</b></button>`;
      })() : ''}
      <div class="filebox-switch" ${view.open ? 'data-open="true"' : ''}>
        <button type="button" class="filebox-tab" title="文件列表" aria-label="文件列表" aria-expanded="${view.open}" onmousedown="event.stopPropagation()" onclick="toggleFileboxMenu(this,'${node.id}')"
          ><span aria-hidden="true">▤</span></button>
        <div class="filebox-menu" onmousedown="event.stopPropagation()">
          <div class="filebox-list">${node.assets.map((item, index) => `<div class="filebox-row">
            <button type="button" class="filebox-name" title="${esc(item.name)}" aria-current="${index === view.index}" draggable="${!node.locked}"
              ondragstart="dragStudioFileTab(event,'${node.id}',${index})" onpointerdown="touchStudioFileTab(event,'${node.id}',${index})"
              oncontextmenu="fileboxContext(event,'${node.id}',${index})" onclick="if(!takeFileTabClick())selectFileboxAsset('${node.id}',${index})">${esc(item.name)}</button>
            <a class="filebox-icon" href="${esc(fileboxUrl(item,'original',{name:item.name}))}" title="下载原件" aria-label="下载 ${esc(item.name)}">↓</a>
            ${node.locked ? '' : `<button class="filebox-icon" type="button" title="从文件框移除" onclick="unlinkStudioFile('${node.id}',${index})">×</button>`}
          </div>`).join('')}</div>
          ${design ? `<button type="button" class="filebox-command" aria-expanded="${view.layers}" onclick="toggleFileboxLayers('${node.id}')">${view.layers ? '收起图层' : '展开图层'}</button>` : ''}
          ${node.locked ? '' : `<button type="button" class="filebox-command" onclick="chooseFileboxFiles('${node.id}')">＋ 添加</button>`}
          ${node.locked ? '' : `<button type="button" class="filebox-command" onclick="sizeStudioFilebox('${node.id}')">调整大小和比例</button>`}
        </div>
      </div>
      <button type="button" class="filebox-icon" title="文件工具" aria-label="文件工具"
        onmousedown="event.stopPropagation()" onclick="fileboxContext(event,'${node.id}')">⋯</button>
      <button type="button" class="filebox-icon filebox-fold" aria-expanded="${!view.collapsed}"
        aria-label="${view.collapsed ? '展开预览' : '收起预览'}" title="${view.collapsed ? '展开预览' : '收起预览'}"
        onmousedown="event.stopPropagation()" onclick="toggleFileboxPreview(this,'${node.id}')">${view.collapsed ? '⌄' : '⌃'}</button>
    </header>
    <div class="filebox-archive-status" hidden></div>
    <div class="filebox-preview" data-filebox="${node.id}" ${view.collapsed ? 'hidden' : ''}
      onmousedown="event.stopPropagation()" oncontextmenu="fileboxContext(event,'${node.id}')"></div>
  </section>`;
}

function toggleFileboxMenu(button, id) {
  const view = fileboxView(studioNode(id));
  view.open = !view.open;
  button.parentElement.toggleAttribute('data-open', view.open);
  button.setAttribute('aria-expanded', String(view.open));
}

function toggleFileboxPreview(button, id) {
  const view = fileboxView(studioNode(id));
  const panel = button.closest('.filebox').querySelector('.filebox-preview');
  view.collapsed = !view.collapsed;
  try {
    if (view.collapsed) localStorage.setItem(view.key, 'collapsed');
    else localStorage.removeItem(view.key);
  } catch {}
  panel.hidden = view.collapsed;
  if (view.collapsed) panel.querySelector('video')?.pause();
  button.textContent = view.collapsed ? '⌄' : '⌃';
  button.title = view.collapsed ? '展开预览' : '收起预览';
  button.setAttribute('aria-label', button.title);
  button.setAttribute('aria-expanded', String(!view.collapsed));
  requestAnimationFrame(renderWires);
}

function selectFileboxAsset(id, index) {
  const node = studioNode(id), state = fileboxView(node);
  const current = node.assets[state.index];
  if (state.index === index && !state.open) return;
  if (current) state.files.set(current.id, {page:state.page, sheet:state.sheet, layers:state.layers, mode:state.mode});
  Object.assign(state, {index, page:1, sheet:0, layers:false, mode:'scroll', open:false},
    state.files.get(node.assets[index]?.id));
  refreshFileboxNode(id);
}

function toggleFileboxLayers(id) {
  const view = fileboxView(studioNode(id));
  view.layers = !view.layers;
  view.open = false;
  refreshFileboxNode(id);
}

function refreshFileboxNode(id) {
  const node = studioNode(id);
  const box = document.getElementById('nd-' + id)?.querySelector('.filebox');
  if (!node || !box) return;
  const markup = document.createElement('template');
  markup.innerHTML = renderFilebox(node);
  stopFileboxPreview(box.querySelector('.filebox-preview'));
  box.replaceWith(markup.content.firstElementChild);
  hydrateFileboxes(document.getElementById('nd-' + id));
}

function fileboxDragOver(event) {
  const types = Array.from(event.dataTransfer.types);
  if (!types.includes('Files') && !types.includes(FILEBOX_TAB)) return;
  event.preventDefault();
  event.dataTransfer.dropEffect = types.includes(FILEBOX_TAB) ? 'move' : 'copy';
}

function dropFileboxFiles(event, id) {
  if (event.dataTransfer.types.includes(FILEBOX_TAB)) {
    event.preventDefault();
    event.stopPropagation();
    dropStudioFileTab(event, id);
    return;
  }
  const droppedFiles = Array.from(event.dataTransfer.files);
  const models3d = typeof STUDIO_3D_EXT !== 'undefined' ? droppedFiles.filter(f => STUDIO_3D_EXT.test(f.name)) : [];
  if (models3d.length) {
    event.preventDefault();
    event.stopPropagation();
    const pos = screenToWorld(event.clientX, event.clientY);
    models3d.forEach((f, i) => importStudio3dFile(f, {x: pos.x + i * 340, y: pos.y}));
    return;
  }
  if (!droppedFiles.some(file => STUDIO_FILES.test(file.name) || STUDIO_RASTERS.test(file.name))) return;
  event.preventDefault();
  event.stopPropagation();
  if (studioNode(id)?.locked) { toast('此文件框已锁定'); return; }
  importFileboxFiles(event.dataTransfer.files, null, id);
}

function fileTabSource(id, index) {
  const node = studioNode(id), asset = node?.assets[index];
  return asset && !node.locked ? {cid:CID, board:BOARD.id, id, asset:asset.id, name:asset.name} : null;
}

function dragStudioFileTab(event, id, index) {
  const source = fileTabSource(id, index);
  if (!source) return event.preventDefault();
  event.dataTransfer.effectAllowed = 'move';
  event.dataTransfer.setData(FILEBOX_TAB, JSON.stringify(source));
}

function dropStudioFileTab(event, target = '') {
  const payload = event.dataTransfer?.getData(FILEBOX_TAB);
  if (!payload) return false;
  try {
    const tab = event.target.closest('.filebox-doc-tab');
    const index = tab ? Array.from(tab.parentElement.children).indexOf(tab) : -1;
    const occupied = event.target.closest('.node,.group-hdr,.ab-pill');
    if (target || !occupied) moveStudioFileTab(JSON.parse(payload), target, screenToWorld(event.clientX,event.clientY), index);
  } catch {}
  return true;
}

let fileTabSuppressClick = false;
function takeFileTabClick() {
  const suppress = fileTabSuppressClick;
  fileTabSuppressClick = false;
  return suppress;
}

function touchStudioFileTab(event, id, index) {
  fileTabSuppressClick = false;
  if (event.pointerType === 'mouse' || event.button !== 0) return;
  const source = fileTabSource(id, index);
  if (!source) return;
  const button = event.currentTarget;
  const handlers = new AbortController();
  const opts = {signal:handlers.signal};
  let moving = false;
  button.setPointerCapture(event.pointerId);
  button.addEventListener('pointermove', pointer => {
    if (pointer.pointerId !== event.pointerId || moving) return;
    if (Math.hypot(pointer.clientX - event.clientX, pointer.clientY - event.clientY) < 12) return;
    moving = true;
    button.classList.add('filebox-doc-moving');
  }, opts);
  for (const type of ['pointerup','pointercancel','lostpointercapture']) button.addEventListener(type, pointer => {
    if (pointer.pointerId !== event.pointerId) return;
    handlers.abort();
    button.classList.remove('filebox-doc-moving');
    if (!moving || type !== 'pointerup') return;
    fileTabSuppressClick = true;
    const hit = document.elementFromPoint(pointer.clientX, pointer.clientY);
    if (!hit?.closest('#viewport')) return;
    const target = hit.closest('.filebox')?.closest('.node')?.dataset.id;
    if (!target && hit.closest('.node,.group-hdr,.ab-pill')) return;
    const tab = hit.closest('.filebox-doc-tab');
    const at = tab ? Array.from(tab.parentElement.children).indexOf(tab) : -1;
    moveStudioFileTab(source, target, screenToWorld(pointer.clientX,pointer.clientY), at);
  }, opts);
}

function moveStudioFileTab(source, targetId, point, at = -1) {
  if (!source || source.cid !== CID || source.board !== BOARD.id) return;
  const from = studioNode(source.id), target = targetId ? studioNode(targetId) : null;
  const index = from?.assets?.findIndex(item => item.id === source.asset && item.name === source.name);
  if (!from || from.locked || index < 0 || index == null || (targetId && (!target || target.type !== 'filebox'))) return;
  if (target?.locked) return toast('此文件框已锁定');
  if (target === from && (at === -1 || index === at)) return;
  const asset = from.assets[index], fromView = fileboxView(from);
  const active = from.assets[fromView.index];
  const fileState = active === asset ? fromView : fromView.files.get(asset.id);
  const savedView = fileState ? {page:fileState.page, sheet:fileState.sheet, layers:fileState.layers, mode:fileState.mode} : {};
  if (target && target !== from && target.assets.some(file => file.id === asset.id && file.name === asset.name)) {
    return toast('目标文件框里已有这份文件');
  }
  pushHistory();
  if (!target && from.assets.length === 1) {
    from.x = Math.round(point.x - from.w / 2);
    from.y = Math.round(point.y - 20);
    SELECTED = new Set([from.id]);
  } else {
    from.assets.splice(index, 1);
    if (target === from) {
      from.assets.splice(at, 0, asset);
      fromView.index = from.assets.indexOf(active);
    } else {
      const to = target || studioNode(addFileboxNode(BOARD, [asset], point));
      if (target) to.assets.splice(at < 0 ? to.assets.length : at, 0, asset);
      else {
        to.w = from.w;
        to.x = Math.round(point.x - to.w / 2);
        to.y = Math.round(point.y - 20);
        to.fileboxHeight = from.fileboxHeight;
      }
      Object.assign(fileboxView(to), {index:to.assets.indexOf(asset), page:1, sheet:0, layers:false, mode:'scroll',
        ...savedView, open:false});
      fromView.index = from.assets.includes(active) ? from.assets.indexOf(active) : Math.max(0, index - 1);
      if (active === asset) Object.assign(fromView, {page:1, sheet:0, layers:false, mode:'scroll'},
        fromView.files.get(from.assets[fromView.index]?.id));
      for (const [key, edit] of Object.entries(from.layerEdits || {})) {
        if (!key.startsWith(asset.id + ':')) continue;
        (to.layerEdits ??= {})[key] = edit;
        if (!from.assets.some(file => file.id === asset.id)) delete from.layerEdits[key];
      }
      for (const node of BOARD.nodes) {
        const ref = node.sourceRef;
        if (ref?.boardId === BOARD.id && ref.nodeId === from.id && ref.asset_id === asset.id &&
            (!ref.name || ref.name === asset.name)) ref.nodeId = to.id;
      }
      if (!from.assets.length) {
        BOARD.nodes = BOARD.nodes.filter(node => node !== from);
        const seen = new Set();
        BOARD.edges = BOARD.edges.filter(edge => {
          if (edge.from === from.id) edge.from = to.id;
          if (edge.to === from.id) edge.to = to.id;
          const key = JSON.stringify([edge.from, edge.to, edge.label || '']);
          if (edge.from === edge.to || seen.has(key)) return false;
          seen.add(key);
          return true;
        });
      }
      SELECTED = new Set([to.id]);
    }
  }
  renderAll();
  saveDebounced();
}

function studioOcrModel() {
  try { return localStorage.getItem('studio-ocr-model') === 'medium' ? 'medium' : 'small'; }
  catch { return 'small'; }
}

function studioOcrSelect() {
  return `<select class="pill-select" name="ocr-model" aria-label="PP-OCRv6 模型"
    onchange="try{localStorage.setItem('studio-ocr-model',this.value)}catch{}">
    <option value="small">Small · 快速</option>
    <option value="medium" ${studioOcrModel() === 'medium' ? 'selected' : ''}>Medium · 精细</option>
  </select>`;
}

function openCanvasOcrPicker(id) {
  const cid = CID, boardId = BOARD.id;
  const dialog = showWorkflowDialog('识别图片文字', `<div class="filebox-capture-actions">${studioOcrSelect()}
    <button type="button" class="pill-btn spark" data-ocr>识别并放入画布</button></div>`);
  dialog.querySelector('[data-ocr]').onclick = () => {
    const model = dialog.querySelector('[name=ocr-model]').value;
    dialog.close();
    recognizeCanvasImage(id, cid, boardId, false, model);
  };
}

function setFileboxMode(id, mode, page) {
  const node = studioNode(id);
  Object.assign(fileboxView(node), {mode, ...(page ? {page} : {}), collapsed:false});
  refreshFileboxNode(id);
}

function fileboxContext(event, id, index) {
  event.preventDefault();
  event.stopPropagation();
  const node = studioNode(id);
  if (!node) return;
  const view = fileboxView(node);
  const active = index == null || index === view.index;
  const asset = node.assets[index ?? view.index];
  const page = Number(event.target.closest('[data-page]')?.dataset.page) || (active ? view.page : 1);
  const selected = window.getSelection();
  const text = active && selected?.anchorNode && selected.focusNode &&
    node.id === selected.anchorNode.parentElement?.closest('.type-filebox')?.dataset.id &&
    node.id === selected.focusNode.parentElement?.closest('.type-filebox')?.dataset.id ? String(selected).trim() : '';
  const current = document.getElementById('nd-' + id);
  if (current) current.fileboxSelection = text;
  const select = index == null ? '' : `selectFileboxAsset('${id}',${index});`;
  const command = (icon, title, action, cls = '') =>
    `<button type="button" class="rc-item ${cls}" onclick="rcExec(()=>{${select}${action}})"><span class="filebox-menu-symbol" aria-hidden="true">${icon}</span><span>${title}</span></button>`;
  const canArchive = FILEBOX_ARCHIVE_KINDS.has(asset?.kind);
  const analyzed = asset && findFileboxArchive(id,asset.id);
  const canBatch = node.assets.filter(item => FILEBOX_ARCHIVE_KINDS.has(item.kind)).length > 1;
  const anchor = event.currentTarget.getBoundingClientRect();
  showRcMenuAt(event.clientX || anchor.left, event.clientY || anchor.bottom,
    (asset ? `<div class="rc-hdr filebox-context-title" title="${esc(asset.name)}">${esc(asset.name)}</div>` +
      (canArchive ? command('▣', '解析归档', `archiveFilebox('${id}')`, 'spark') : '') +
      (analyzed ? command('↻', '重新解析', `archiveFilebox('${id}',false,true)`) : '') +
      (canBatch ? command('▦', '解析整个文件框', `archiveFilebox('${id}',true)`) : '') +
      (analyzed ? command('→', '打开制作台', `openProductionDesk('${analyzed.id}')`) : '') +
      (analyzed ? command('↗', '定位分析结果', `focusFileboxArchive('${id}')`) : '') +
      command('✂', '截图选区', `armFileboxCapture('${id}',${page})`) +
      (['pdf','word','excel','ai'].includes(asset.kind) ? command('≡', '提取文字', `extractFileboxText('${id}',${page})`) : '') +
      (asset.kind === 'pdf' ? `<div class="rc-sep"></div>` +
        command('↕', '连续滚动', `setFileboxMode('${id}','scroll',${page})`) +
        command('▭', '单页预览', `setFileboxMode('${id}','single',${page})`) +
        command('▦', '分页缩略图', `setFileboxMode('${id}','thumbs',${page})`) : '') +
      (['ai','psd'].includes(asset.kind) ? command('▱', '图层编辑', `openFileboxLayersInPlace('${id}',${page})`) : '') +
      command('🔄', '转换此文件格式…', `convertFileboxAsset('${id}',${index ?? view.index})`) +
      `<a class="rc-item" href="${esc(fileboxUrl(asset,'original',{name:asset.name}))}" onclick="closeAllMenus()"><span class="filebox-menu-symbol" aria-hidden="true">↓</span><span>下载原件</span></a>` : '') +
    (node.locked ? '' : `<div class="rc-sep"></div>` + command('⤢','大小与比例',`sizeStudioFilebox('${id}')`) +
      command('＋','添加文件',`chooseFileboxFiles('${id}')`) +
      (asset ? command('×','从文件框移除',`unlinkStudioFile('${id}',${index ?? view.index})`,'danger') : '')));
}

function openFileboxLayersInPlace(id, page) {
  const view = fileboxView(studioNode(id));
  openStudioReader(id, view.index, page, false, view.sheet, 'layers');
}

let cancelFileboxCapture;
function armFileboxCapture(id, page) {
  const node = studioNode(id), view = fileboxView(node);
  const item = node.assets[view.index];
  if (!item) return;
  cancelFileboxCapture?.();
  if (view.mode === 'thumbs' || view.collapsed) setFileboxMode(id, 'single', page);
  const panel = document.getElementById('nd-' + id)?.querySelector('.filebox-preview');
  if (!panel) return;
  const cid = CID, boardId = BOARD.id, sheet = view.sheet;
  panel.classList.add('reader-cropping');
  const handlers = new AbortController(), options = {signal:handlers.signal};
  let cancelSelection;
  const cleanup = () => {
    handlers.abort();
    cancelSelection?.();
    panel.classList.remove('reader-cropping');
    cancelFileboxCapture = null;
  };
  cancelFileboxCapture = cleanup;
  document.addEventListener('keydown', event => { if (event.key === 'Escape') cleanup(); }, options);
  document.addEventListener('pointerdown', event => { if (!panel.contains(event.target)) cleanup(); },
    {...options,capture:true});
  panel.addEventListener('pointerdown', event => {
    const media = event.target.closest('img,video,.filebox-word,table');
    cancelSelection = selectStudioCrop(event,media,panel,async crop => {
      cancelSelection = null;
      cleanup();
      try {
        const file = await studioCropFile(item,crop);
        if (cid !== CID || !fileboxBoard(cid,boardId)) return;
        openFileboxCaptureResult({file, item, page:crop.page, sheet, id, boardId, cid});
      } catch (error) { toast(error.message); }
    }, () => { cancelSelection = null; });
  }, options);
  toast('在文件预览上拖动框选');
}

function openFileboxCaptureResult(capture) {
  const {file,item,page,sheet,id,boardId,cid} = capture;
  const dialog = showWorkflowDialog('文件截图', `<div class="filebox-capture-result">
    <img alt="截图预览"><div class="filebox-capture-actions">${studioOcrSelect()}
      <button class="pill-btn" type="button" data-capture-ocr>识别文字</button>
      <button class="pill-btn primary" type="button" data-capture-place>放入画布</button></div>
      <textarea hidden rows="5" aria-label="识别结果"></textarea><output aria-live="polite"></output></div>`);
  const preview = URL.createObjectURL(file);
  dialog.querySelector('img').src = preview;
  dialog.addEventListener('close', () => URL.revokeObjectURL(preview), {once:true});
  const ocr = dialog.querySelector('[data-capture-ocr]'), place = dialog.querySelector('[data-capture-place]');
  const output = dialog.querySelector('output'), text = dialog.querySelector('textarea');
  let uploaded;
  async function operation(action) {
    ocr.disabled = place.disabled = true;
    try {
      if (cid !== CID || !fileboxBoard(cid,boardId)) throw new Error('原方案已关闭或移除');
      uploaded ??= await uploadFileboxAsset(file,cid);
      await action();
    } catch (error) { output.textContent = error.message; }
    finally { ocr.disabled = place.disabled = false; }
  }
  ocr.onclick = () => operation(async () => {
    output.textContent = '正在本机识别…';
    const result = await apiPost('/api/project/filebox-ocr', {cid, image:uploaded.image,
      model:dialog.querySelector('[name="ocr-model"]').value});
    if (!result.ok) throw new Error(result.error || '识别失败');
    text.value = result.text || '';
    text.hidden = false;
    output.textContent = text.value ? result.model : '截图中没有识别到文字';
  });
  place.onclick = () => operation(async () => {
    const status = await placeStudioReference(boardId,{title:item.name + ' · 截图', asset:item, page, sheet,
      uploaded, text:text.value, source:{nodeId:id,boardId}, linkSource:true});
    dialog.close();
    toast(status);
  });
}

async function extractFileboxText(id,page) {
  const node = studioNode(id), view = fileboxView(node), item = node.assets[view.index];
  const boardId = BOARD.id, cid = CID, sheet = view.sheet;
  try {
    const selection = document.getElementById('nd-' + id)?.fileboxSelection;
    const preview = !selection && ['word','excel'].includes(item.kind)
      ? await fileboxRequest(fileboxUrl(item,'preview',{sheet})) : null;
    const text = selection || (item.kind === 'excel' ? preview.rows.map(row => row.join('\t')).join('\n')
      : (preview || await fileboxRequest(fileboxUrl(item,'text',{page}))).text);
    if (!text?.trim()) return toast('本页没有文字层，可以截图后识别');
    if (cid !== CID) return;
    toast(await placeStudioReference(boardId,{title:item.name + ' · 摘录', asset:item, page, sheet,
      text, source:{nodeId:id,boardId}, linkSource:true}));
  } catch (error) { toast(error.message); }
}

function findFileboxArchive(id, assetId, board = BOARD) {
  return board.nodes.findLast(node => node.fileboxArchive?.sourceId === id &&
    node.fileboxArchive.analysis && (!assetId || node.fileboxArchive.assetId === assetId));
}

function focusFileboxArchive(id, assetId = studioNode(id)?.assets[fileboxView(studioNode(id)).index]?.id) {
  const archive = findFileboxArchive(id, assetId);
  if (archive) focusWorkspaceNode(archive.id);
}

function updateFileboxArchiveStatus(id) {
  const status = document.getElementById('nd-' + id)?.querySelector('.filebox-archive-status');
  if (!status) return;
  const job = FILEBOX_ARCHIVE_JOBS.get(JSON.stringify([CID, BOARD.id, id]));
  status.hidden = !job;
  status.textContent = job?.message || '';
  status.setAttribute('role', 'status');
  if (job?.result) {
    const link = document.createElement('button');
    link.type = 'button';
    link.textContent = '查看分析';
    link.onmousedown = event => event.stopPropagation();
    link.onclick = () => focusWorkspaceNode(job.result);
    const next = document.createElement('button');
    next.type='button';
    next.textContent='开始制作';
    next.onmousedown=event=>event.stopPropagation();
    next.onclick=()=>openProductionDesk(job.result);
    status.append(link,next);
  }
}

function fileboxEvidenceUnits(analysis) {
  const units = new Map();
  for (const card of analysis.cards) {
    for (const finding of card.findings) {
      const ref = analysis.sources[finding.source];
      if (!ref) continue;
      const key = ref.page ? 'page:' + ref.page : JSON.stringify([ref.sheet, ref.location]);
      if (!units.has(key)) units.set(key, {ref, quotes:new Set(), order:Number(finding.source)});
      units.get(key).quotes.add(finding.quote);
    }
  }
  return [...units.values()].sort((a,b)=>a.ref.page - b.ref.page || a.order - b.order);
}

async function uploadFileboxArchivePage(item, page, cid) {
  if (item.kind === 'image') return item;
  const image = await studioLoadImage(fileboxUrl(item, 'page', {page,quality:'source'}));
  const width = image.naturalWidth, height = image.naturalHeight;
  const scale = Math.min(1, 3200 / Math.max(width, height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(width * scale));
  canvas.height = Math.max(1, Math.round(height * scale));
  try {
    canvas.getContext('2d').drawImage(image, 0, 0, canvas.width, canvas.height);
    const file = await studioPng(canvas, item.name + ' · 第' + page + '页');
    return await uploadFileboxAsset(file, cid);
  } finally {
    canvas.width = canvas.height = 1;
  }
}

function fileboxAnalysisIsCompact(group) {
  return group?.fileboxArchive?.analysis && group.analysisView === 'compact';
}

function compactFileboxArchives(board) {
  return new Set(board.nodes.filter(fileboxAnalysisIsCompact).map(node=>node.id));
}

function setFileboxAnalysisView(id, view) {
  const group = studioNode(id);
  if (!group?.fileboxArchive?.analysis || !['compact','detail'].includes(view)) return;
  if (fileboxAnalysisIsCompact(group) === (view === 'compact')) return;
  const {sourceId, assetId} = group.fileboxArchive;
  const item = studioNode(sourceId)?.assets?.find(asset=>asset.id===assetId);
  if (item && !group.sourceRef) {
    group.sourceRef = {nodeId:sourceId,boardId:BOARD.id,asset_id:assetId,name:item.name,stage:'原始文件'};
  }
  group.analysisView = view;
  if (view === 'compact') {
    SELECTED = new Set([...SELECTED].filter(key => studioNode(key)?.archiveId !== id));
  }
  saveDebounced();
  focusWorkspaceNode(id);
}

const FILEBOX_ANALYSIS_SECTIONS = [
  ['方向','设计方向'], ['必交','必交内容'], ['合规','交稿红线'],
  ['评分','评审重点'], ['加分','可选延展'], ['待核对','待确认'],
];

function fileboxAnalysisSummary(group, board) {
  const notes = board.nodes.filter(node=>node.archiveId===group.id && node.analysisTopic);
  const deadline = notes.find(note=>note.analysisDeadline);
  const asset = board.nodes.find(node=>node.id===group.fileboxArchive.sourceId)?.assets
    ?.find(item=>item.id===group.fileboxArchive.assetId);
  const summaryRows = FILEBOX_ANALYSIS_SECTIONS.flatMap(([topic,label]) => {
    const members = notes.filter(note=>note.analysisTopic===topic);
    if (!members.length) return [];
    const note = members[0];
    const title = node => String(node.title || '').replace(/^0\.\d+\s+/, '');
    const useLead = note.analysisLead && (['方向','合规','评分','待核对'].includes(topic) || /^(提交清单|必交|交付)$/.test(title(note)));
    return [{label, note, text:useLead ? note.analysisLead : members.slice(0,2).map(title).join(' / '),
      more:members.length > 2 ? ' · +' + (members.length-2) : ''}];
  });
  const renderRow = (label, note, text, more = '') =>
    '<button type="button" class="analysis-summary-row" data-note="' + esc(note.id) +
    '" onclick="focusWorkspaceNode(this.dataset.note)" onmousedown="event.stopPropagation()">' +
    '<b>' + esc(label) + '</b><span>' + esc(text + more) + '</span><i aria-hidden="true">›</i></button>';
  return '<section class="analysis-summary" aria-label="资料解读摘要">' +
    (deadline ? renderRow('截稿',deadline,deadline.analysisDeadline) : '') +
    summaryRows.map(row=>renderRow(row.label,row.note,row.text,row.more)).join('') +
    '<footer><button type="button" onmousedown="event.stopPropagation()" data-group="' + esc(group.id) +
    '" onclick="openProductionDesk(this.dataset.group)">开始制作 →</button>' +
    (asset && group.sourceRef ? '<button type="button" onmousedown="event.stopPropagation()" data-group="' +
      esc(group.id) + '" onclick="openStudioReferenceSource(this.dataset.group)">打开原件 ↗</button>' : '') +
    '</footer></section>';
}

function fileboxAnalysisColumnLabels(group) {
  const layout = group.fileboxArchive?.layout;
  if (!layout || fileboxAnalysisIsCompact(group)) return '';
  return '<div class="analysis-column-title" style="left:16px">解读与制作清单</div>' +
    (layout.evidenceCount ? '<div class="analysis-column-title" style="left:' + Number(layout.evidenceX) +
      'px">原文证据 <span>' + layout.evidenceCount + ' 处</span></div>' : '');
}

function focusFileboxEvidence(id, index) {
  const note = studioNode(id), ref = note?.analysisSources?.[index];
  if (!ref) return;
  const evidence = BOARD.nodes.find(node=>node.archiveId===note.archiveId && node.analysisEvidence &&
    node.sourceRef?.location === ref.location && node.sourceRef?.sheet === ref.sheet);
  if (evidence) focusWorkspaceNode(evidence.id, 3);
  else openStudioReferenceSource(id, index);
}

function arrangeFileboxAnalysis(group, children) {
  const inset = 16, gap = 16;
  const notesWidth = 562, evidenceWidth = 506, evidenceX = inset + notesWidth + gap;
  const evidenceCount = children.filter(node=>node.analysisEvidence).length;
  const probe = document.createElement('div');
  probe.className = 'node type-markdown analysis-measure';
  document.body.append(probe);
  let notesY = 48, evidenceY = 48;
  try {
    for (const node of children) {
      const evidence = !!node.analysisEvidence;
      const columnWidth = evidence ? evidenceWidth : notesWidth;
      node.angle = 0;
      node.x = group.x + (evidence ? evidenceX : inset);
      node.y = group.y + (evidence ? evidenceY : notesY);
      node.w = columnWidth;
      let height;
      if (node.type === 'image') {
        const aspect = node.originalAsset.width / node.originalAsset.height;
        node.w = Math.max(1, Math.floor(Math.min(columnWidth, 665 * aspect)));
        node.x += Math.floor((columnWidth - node.w) / 2);
        height = Math.ceil(node.w / aspect) + 26;
      } else {
        delete node.analysisBodyHeight;
        probe.style.width = node.w+'px';
        probe.innerHTML = renderStudioMarkdownNode(node);
        if (node.analysisTopic) node.analysisBodyHeight = probe.querySelector('.md-body')?.offsetHeight + 2 || 0;
        height = probe.offsetHeight + 3;
      }
      if (evidence) evidenceY += height + gap;
      else notesY += height + gap;
    }
  } finally {
    probe.remove();
  }
  group.w = evidenceCount ? evidenceX + evidenceWidth + inset : notesWidth + inset * 2;
  group.h = Math.max(notesY,evidenceY);
  group.fileboxArchive.layout = {evidenceX,evidenceCount};
}

function addFileboxArchive(board, source, item, analysis, evidence) {
  const archiveId = studioNodeId();
  const children = [];
  const sourceRef = (ref, stage) => ({
    nodeId:source.id, boardId:board.id, asset_id:item.id, name:item.name, stage,
    page:ref.page, sheet:ref.sheet, location:ref.location, method:ref.method,
  });
  const clean = value => String(value).replace(/[\r\n]+/g,' ').trim();
  const cards = analysis.cards.slice();
  if (analysis.unread?.length || analysis.omitted) {
    const messages = [];
    if (analysis.unread?.length) messages.push(`文字不完整的来源：${analysis.unread.join('、')}。`);
    if (analysis.omitted) messages.push(`有 ${analysis.omitted} 条结论未能对上原文，已省略。`);
    cards.push({topic:'待核对', title:'分析覆盖范围', findings:[], action:messages.join(' ')});
  }
  const cardIds = cards.map(()=>studioNodeId());
  const slots = cards.map((card,index) => ({card,index})).sort((a,b) => {
    const topics = FILEBOX_ANALYSIS_SECTIONS.map(([topic])=>topic);
    return topics.indexOf(a.card.topic) - topics.indexOf(b.card.topic);
  });
  const workflow = (analysis.workflow || []).map(stage => ({label:stage.label,
    links:stage.links.map(link=>({id:cardIds[link.card],name:link.name}))}));
  if (workflow.length || analysis.keywords?.length) {
    children.push({id:studioNodeId(),type:'markdown',title:workflow.length?'创作路线与关键词':'关键词',text:'',
      archiveId,analysisCompact:true,analysisKeywords:analysis.keywords||[],analysisWorkflow:workflow,z:++TOP_Z});
  }

  for (const [order, {index,card}] of slots.entries()) {
    const refs = [...new Set(card.findings.map(finding => finding.source))]
      .map(number => sourceRef(analysis.sources[number], card.topic))
      .filter((ref, i, all) => all.findIndex(other => other.location === ref.location && other.sheet === ref.sheet) === i)
      .sort((a,b)=>a.page-b.page);
    const notes = card.findings.map(finding => {
      const ref = analysis.sources[finding.source];
      return `- ${clean(finding.meaning)}${ref.method?.includes('OCR') ? '（OCR 待核原件）' : ''}`;
    });
    const quotes = card.findings.filter(finding=>clean(finding.quote)!==clean(finding.meaning)).map(finding =>
      `- **${clean(analysis.sources[finding.source].location)}**　“${clean(finding.quote)}”`);
    const id = cardIds[index];
    const advice = card.work?.length && card.actionKind === 'generic' ? '' : clean(card.action || '');
    const text = [notes.join('\n'), advice && (notes.length ? '**制作建议**　' : '') + advice,
      quotes.length ? '**原文依据**\n\n' + quotes.join('\n') : ''].filter(Boolean).join('\n\n');
    const deadline = card.topic === '必交' && card.findings.find(finding =>
      /(?:截稿|征集|征稿|投稿|报名).{0,16}截止|截止(?:为|日期|时间)/.test(finding.meaning) && /\d/.test(finding.meaning));
    const note = {id,type:'markdown',title:`0.${order+1}  ${card.title}`,text,
      color:FILEBOX_ARCHIVE_TOPICS[card.topic],archiveId,analysisTopic:card.topic,analysisCompact:true,
      analysisWork:card.work||[],analysisTerms:card.terms||[],sourceRef:refs[0],analysisSources:refs,
      analysisDeadline:deadline ? clean(deadline.meaning) : undefined,
      analysisLead:clean(card.findings[0]?.meaning || advice),
      analysisPageLinks:true,z:++TOP_Z};
    children.push(note);
  }
  for (const {ref, quotes, uploaded} of evidence) {
    const common = {id:studioNodeId(), archiveId, analysisEvidence:true, z:++TOP_Z,
      sourceRef:sourceRef(ref,'原文证据')};
    if (uploaded?.image && uploaded.width > 0 && uploaded.height > 0) {
      children.push({...common,type:'image',title:ref.location + (item.kind === 'image' ? ' · 完整图' : ' · 整页'),
        img:uploaded.image,originalAsset:uploaded});
    } else {
      children.push({...common,type:'markdown',title:ref.location + ' · 原文摘录',
        text:[...quotes].map(quote=>'- '+clean(quote)).join('\n'),analysisCompact:true,
        analysisSources:[common.sourceRef]});
    }
  }
  const group = {id:archiveId,type:'group',title:`资料分析 · ${item.name}`,color:'#2563eb',
    x:0,y:0,z:1,analysisView:'compact',sourceRef:sourceRef({},'原始文件'),
    fileboxArchive:{sourceId:source.id,assetId:item.id,analysis:true,model:analysis.model}};
  arrangeFileboxAnalysis(group,children);
  const {w:width, h:height} = group;
  const occupied = board.nodes.map(node => {
    const box = getNodeBox(node);
    return fileboxAnalysisIsCompact(node) ? {...box,w:node.w,h:node.h} : box;
  });
  const origin = getNodeBox(source);
  let x = origin.x + origin.w + 64, top = origin.y;
  const rightOf = (initialX, startY) => {
    let next = initialX;
    for (const box of occupied.filter(box => box.y < startY + height + 30 && box.y + box.h > startY - 30)
      .sort((a,b) => a.x - b.x)) {
      if (box.x < next + width + 34 && box.x + box.w > next - 34) next = box.x + box.w + 46;
    }
    return next;
  };
  x = rightOf(x, top);
  const below = origin.y + origin.h + 56;
  const belowX = rightOf(origin.x, below);
  if (Math.hypot(belowX-origin.x, below-origin.y) < x-origin.x) {
    x = belowX;
    top = below;
  }
  group.x = x;
  group.y = top;
  board.nodes.push(group);
  board.nodes.push(...children.map(node => ({...node, x:node.x+x, y:node.y+top})));
  board.edges.push({id:studioNodeId(),from:source.id,to:archiveId,label:'资料分析'});
  group.productionPlan=productionSeed(group,board);
  return archiveId;
}

async function archiveFilebox(id, all = false, refresh = false) {
  const node = studioNode(id), cid = CID, boardId = BOARD.id;
  const key = JSON.stringify([cid, boardId, id]);
  if (FILEBOX_ARCHIVE_JOBS.get(key)?.running) return toast('这个文件框正在分析');
  const files = (all ? node.assets : [node.assets[fileboxView(node).index]])
    .filter(item => FILEBOX_ARCHIVE_KINDS.has(item?.kind));
  if (!files.length) return;
  const job = {running:true, message:'读取原文件…'};
  FILEBOX_ARCHIVE_JOBS.set(key, job);
  updateFileboxArchiveStatus(id);
  let added = 0, skipped = 0, issue = '', history = false;
  const target = item => {
    const board = fileboxBoard(cid, boardId);
    const source = board?.nodes.find(candidate => candidate.id === id && candidate.assets?.some(asset => asset.id === item.id));
    return {board, source};
  };
  try {
    for (const [index, item] of files.entries()) {
      const current = target(item);
      if (!current.source) continue;
      const existing = findFileboxArchive(id, item.id, current.board);
      if (existing && !refresh) {
        job.result ||= existing.id;
        skipped++;
        continue;
      }
      job.message = `本机读取并分析文件 ${index + 1}/${files.length}…`;
      updateFileboxArchiveStatus(id);
      try {
        const analysis = await fileboxRequest(fileboxUrl(item,'analysis'));
        if (!target(item).source) continue;
        job.message = '整理分析卡和原文证据…';
        updateFileboxArchiveStatus(id);
        const evidence = fileboxEvidenceUnits(analysis);
        for (const unit of evidence) {
          if (!target(item).source) break;
          if (!unit.ref.page) continue;
          try {
            unit.uploaded = await uploadFileboxArchivePage(item, unit.ref.page, cid);
          } catch (error) { issue ||= error.message; }
        }
        const {board, source} = target(item);
        if (!source || findFileboxArchive(id, item.id, board)?.id !== existing?.id) continue;
        if (board === BOARD && !history) { pushHistory(); history = true; }
        job.result = addFileboxArchive(board, source, item, analysis, evidence);
        added++;
        if (board === BOARD) renderAll();
        saveDebounced();
      } catch (error) { issue ||= error.message; }
    }
    if (!fileboxBoard(cid, boardId)) return;
    if (added) {
      job.message = `已分析 ${added} 份资料`;
      if (!await saveImmediate()) {
        job.message += ' · 等待同步';
        saveDebounced();
      }
    } else {
      job.message = skipped ? '这份资料已有分析结果' : issue || '没有生成分析卡';
    }
    toast(added && issue ? `${job.message} · ${issue}` : job.message);
  } catch (error) {
    job.message = error.message;
    toast(job.message);
  } finally {
    job.running = false;
    updateFileboxArchiveStatus(id);
    setTimeout(() => {
      if (FILEBOX_ARCHIVE_JOBS.get(key) !== job) return;
      FILEBOX_ARCHIVE_JOBS.delete(key);
      updateFileboxArchiveStatus(id);
    }, 9000);
  }
}

function stopFileboxPreview(preview) {
  if (!preview) return;
  if (preview.classList.contains('reader-cropping')) cancelFileboxCapture?.();
  FILEBOX_OBSERVER.unobserve(preview);
  preview.querySelector('.filebox-scroll')?.pageObserver?.disconnect();
  preview.querySelector('video')?.pause();
}

function renderFileboxCards(layer, html) {
  const templates = document.createElement('template');
  templates.innerHTML = html;
  const old = new Map(Array.from(layer.children, card => [card.id, card]));
  for (const card of Array.from(templates.content.children)) {
    const previous = old.get(card.id);
    if (card.classList.contains('type-filebox') && previous?.classList.contains('type-filebox')) {
      const node = studioNode(card.dataset.id);
      const signature = JSON.stringify([CID, BOARD.id, node.assets, !!node.locked, node.fileboxHeight]);
      if (previous.dataset.signature === signature) {
        previous.className = card.className;
        previous.style.cssText = card.style.cssText;
        old.delete(card.id);
        card.remove();
        continue;
      }
      card.dataset.signature = signature;
    } else if (card.classList.contains('type-filebox')) {
      const node = studioNode(card.dataset.id);
      card.dataset.signature = JSON.stringify([CID, BOARD.id, node.assets, !!node.locked, node.fileboxHeight]);
    }
  }
  for (const card of old.values()) {
    stopFileboxPreview(card.querySelector('.filebox-preview'));
    card.remove();
  }
  layer.append(templates.content);
  hydrateFileboxes(layer);
}

const FILEBOX_OBSERVER = new IntersectionObserver(entries => {
  for (const {target, isIntersecting} of entries) {
    if (!isIntersecting) continue;
    FILEBOX_OBSERVER.unobserve(target);
    loadFileboxPreview(target);
  }
}, {rootMargin:'160px'});

function hydrateFileboxes(layer) {
  layer.querySelectorAll('.filebox-preview:not([data-observed])').forEach(preview => {
    updateFileboxArchiveStatus(preview.dataset.filebox);
    preview.dataset.observed = '1';
    FILEBOX_OBSERVER.observe(preview);
  });
}

async function loadFileboxPreview(panel) {
  const node = studioNode(panel.dataset.filebox);
  if (!node || !panel.isConnected) return;
  const view = fileboxView(node);
  const asset = node.assets[view.index];
  if (!asset) return;
  if (asset.kind === 'image') {
    panel.innerHTML = `<div class="filebox-scroll filebox-image"><img class="filebox-page" alt="${esc(asset.name)}" draggable="false" src="${esc(fileboxUrl(asset,'image'))}" onload="onCardImgLoad()"></div>`;
    return;
  }
  if (asset.kind === 'video') {
    const player = document.createElement('video');
    player.controls = true;
    player.playsInline = true;
    player.preload = 'metadata';
    player.src = fileboxUrl(asset, 'video');
    player.addEventListener('error', () => {
      const message = document.createElement('div');
      message.className = 'filebox-status';
      message.textContent = '当前浏览器无法播放，建议使用 MP4（H.264）。';
      player.replaceWith(message);
    });
    panel.replaceChildren(player);
    return;
  }
  try {
    panel.innerHTML = '<div class="filebox-status">读取中…</div>';
    const data = await fileboxRequest(fileboxUrl(asset, 'preview', {sheet:view.sheet}));
    if (!panel.isConnected) return;
    if (asset.kind === 'word' || asset.kind === 'pptx') {
      panel.innerHTML = `<div class="filebox-word">${esc(data.text || '文档没有可预览的文字')}</div>`;
    } else if (asset.kind === 'excel') {
      panel.innerHTML = `${data.sheets.length > 1 ? `<select aria-label="工作表" class="filebox-sheet" onchange="changeFileboxSheet('${node.id}',this.value)">
        ${data.sheets.map((name, index) => `<option value="${index}" ${index === view.sheet ? 'selected' : ''}>${esc(name)}</option>`).join('')}</select>` : ''}
        <div class="filebox-grid"><table aria-label="工作表预览"><tbody>${data.rows.map(row =>
          `<tr>${row.map(cell => `<td>${esc(cell)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
    } else if (asset.kind === 'pdf' && view.mode !== 'single') {
      renderFileboxPdf(panel, asset, data.pages, data.aspect, view.mode === 'thumbs');
    } else {
      view.page = Math.max(1, Math.min(view.page, data.pages || 1));
      panel.innerHTML = `<div class="filebox-single"><img class="filebox-page" data-page="${view.page}" alt="${esc(asset.name)}" draggable="false" src="${esc(fileboxUrl(asset,'page',{page:view.page}))}" onload="onCardImgLoad()" onerror="this.alt='此页无法预览'"></div>
        ${data.pages > 1 ? `<div class="filebox-pages">
          <button type="button" aria-label="上一页" onclick="turnFileboxPage('${node.id}',-1)" ${view.page <= 1 ? 'disabled' : ''}>‹</button>
          <span>${view.page} / ${data.pages}</span>
          <button type="button" aria-label="下一页" onclick="turnFileboxPage('${node.id}',1)" ${view.page >= data.pages ? 'disabled' : ''}>›</button></div>` : ''}
        ${view.layers ? renderFileboxLayers(node, data.layers || []) : ''}`;
    }
    requestAnimationFrame(renderWires);
  } catch (error) {
    if (!panel.isConnected) return;
    panel.innerHTML = `<div class="filebox-status">${esc(error.message)}</div>`;
  }
}

function renderFileboxPdf(panel, asset, pages, aspect, thumbs) {
  const scroller = document.createElement('div');
  scroller.className = 'filebox-scroll';
  if (thumbs) scroller.classList.add('filebox-thumbs');
  scroller.tabIndex = 0;
  scroller.setAttribute('aria-label', asset.name + ' 滚动预览');
  scroller.style.setProperty('--pdf-aspect', String(Math.max(0.3, Math.min(4, Number(aspect) || 0.707))));
  const observer = new IntersectionObserver(entries => {
    for (const {target, isIntersecting} of entries) {
      if (!isIntersecting) continue;
      observer.unobserve(target);
      if (target.dataset.more) {
        target.remove();
        appendPages();
        continue;
      }
      target.addEventListener('load', () => {
        target.style.aspectRatio = String(target.naturalWidth / target.naturalHeight);
      }, {once:true});
      target.addEventListener('error', () => { target.alt = '第 ' + target.dataset.page + ' 页无法预览'; }, {once:true});
      target.src = fileboxUrl(asset, 'page', {page:target.dataset.page});
    }
  }, {root:scroller, rootMargin:'250px'});
  scroller.pageObserver = observer;
  let nextPage = 1;
  function appendPages() {
    const end = Math.min(pages, nextPage + 49);
    for (; nextPage <= end; nextPage++) {
      const image = document.createElement('img');
      image.className = 'filebox-page';
      image.alt = '第 ' + nextPage + ' 页';
      image.dataset.page = nextPage;
      image.draggable = false;
      if (thumbs) {
        const page = nextPage;
        const button = document.createElement('button');
        button.type = 'button';
        button.dataset.page = page;
        button.onclick = () => setFileboxMode(panel.dataset.filebox,'single',page);
        button.append(image, document.createTextNode(String(page)));
        scroller.append(button);
      } else scroller.append(image);
      observer.observe(image);
    }
    if (nextPage <= pages) {
      const more = document.createElement('div');
      more.className = 'filebox-status';
      more.dataset.more = 'true';
      more.textContent = '加载后续页面…';
      scroller.append(more);
      observer.observe(more);
    }
  }
  panel.replaceChildren(scroller);
  appendPages();
  if (!thumbs) {
    const view = fileboxView(studioNode(panel.dataset.filebox));
    if (view.page > 1) {
      while (nextPage <= Math.min(view.page,pages)) {
        const more = scroller.querySelector('[data-more]');
        observer.unobserve(more);
        more.remove();
        appendPages();
      }
      const current = scroller.querySelector(`[data-page="${view.page}"]`);
      if (current) scroller.scrollTop = current.offsetTop - scroller.offsetTop;
    }
    let scrollFrame;
    scroller.addEventListener('scroll', () => {
      cancelAnimationFrame(scrollFrame);
      scrollFrame = requestAnimationFrame(() => {
        const bounds = scroller.getBoundingClientRect();
        const page = Array.from(scroller.children).find(image => image.getBoundingClientRect().bottom > bounds.top);
        if (page?.dataset.page) view.page = Number(page.dataset.page);
      });
    });
  }
}

function changeFileboxSheet(id, sheet) {
  fileboxView(studioNode(id)).sheet = Number(sheet);
  refreshFileboxNode(id);
}

function turnFileboxPage(id, delta) {
  fileboxView(studioNode(id)).page += delta;
  refreshFileboxNode(id);
}

function renderFileboxLayers(node, layers) {
  return `<div class="filebox-layers" aria-label="图层">${layers.map(layer => `<div class="filebox-row"
    ${layer.extractable ? `draggable="true" ondragstart="dragFileboxLayer(event,'${node.id}',${layer.index},this)"` : 'aria-disabled="true"'}>
    <span title="${esc(layer.name)}">${esc(layer.name)}</span>
    ${layer.extractable ? `<button type="button" class="filebox-icon" title="放入画布" aria-label="放入图层 ${esc(layer.name)}" onclick="placeFileboxLayer('${node.id}',${layer.index},this)">＋</button>` : ''}
    </div>`).join('') || '<div class="filebox-status">此文件没有可读取的图层</div>'}</div>`;
}

function dragFileboxLayer(event, id, layer, row) {
  event.dataTransfer.effectAllowed = 'copy';
  event.dataTransfer.setData('application/x-studio-layer', JSON.stringify({id, layer, name:row.querySelector('span').textContent}));
}

async function placeFileboxLayer(id, index, button = null, position = null, name = '') {
  const node = studioNode(id);
  if (!node || node.type !== 'filebox') return;
  const targetCid = CID, targetBoard = BOARD.id;
  const view = fileboxView(node), asset = node.assets[view.index];
  const title = name || button?.parentElement.querySelector('span')?.textContent || asset.name + ' 图层';
  if (button) button.disabled = true;
  try {
    const result = await fileboxRequest(fileboxUrl(asset,'layer',{layer:index, page:view.page}));
    const target = fileboxBoard(targetCid, targetBoard);
    if (!target) return;
    const width = Math.min(420, Math.max(90, result.width));
    const point = position || {x:node.x + node.w + 30 + width/2, y:node.y + 70};
    pushHistory();
    const newId = studioNodeId();
    target.nodes.push({id:newId, type:'image', title, img:result.image, frameless:true, cutout:true, w:width,
      x:Math.round(point.x - width/2), y:Math.round(point.y - 60), z:++TOP_Z, badge:'源文件图层',
      sourceRef:{nodeId:id, boardId:targetBoard, asset_id:asset.id, name:asset.name, page:view.page, stage:'视觉与样机'}});
    if (target === BOARD) { SELECTED = new Set([newId]); renderAll(); }
    saveImmediate();
  } catch (error) {
    toast(error.message);
  } finally {
    if (button) button.disabled = false;
  }
}

async function recognizeCanvasImage(id, cid = CID, boardId = BOARD.id, silent = false, model = studioOcrModel()) {
  const target = fileboxBoard(cid, boardId);
  const source = target?.nodes.find(node => node.id === id);
  if (!source?.img || FILEBOX_OCR.has(id)) return;
  FILEBOX_OCR.add(id);
  if (!silent) toast('正在本机识别文字…');
  try {
    const result = await fileboxRequest('/api/project/filebox-ocr', {
      method:'POST', headers:{'Content-Type':'application/json'},
      body:JSON.stringify({cid, image:source.img, model})
    });
    const current = fileboxBoard(cid, boardId);
    const image = current?.nodes.find(node => node.id === id && node.img === source.img);
    if (!image) return;
    if (!result.text.trim()) { if (!silent) toast('图片里没有识别到文字'); return; }
    pushHistory();
    const noteId = studioNodeId();
    current.nodes.push({id:noteId, type:'markdown', title:'图片文字', text:result.text,
      x:image.x + image.w + 30, y:image.y, w:360, angle:0, color:'#2563eb', z:++TOP_Z});
    current.edges.push({id:studioNodeId(), from:id, to:noteId, label:'文字识别'});
    if (current === BOARD) renderAll();
    saveImmediate();
    toast('文字已提取到可编辑卡片');
  } catch (error) {
    toast(error.message || '文字识别失败');
  } finally {
    FILEBOX_OCR.delete(id);
  }
}

document.addEventListener('pointerdown', event => {
  if (event.target.closest('.filebox-switch')) return;
  document.querySelectorAll('.filebox-switch[data-open]').forEach(menu => {
    const node = studioNode(menu.closest('.node').dataset.id);
    if (node) fileboxView(node).open = false;
    menu.removeAttribute('data-open');
    menu.querySelector('button').setAttribute('aria-expanded', 'false');
  });
});
