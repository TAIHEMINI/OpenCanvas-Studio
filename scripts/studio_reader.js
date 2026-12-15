/* Document capture and source-resolution layer workspace. */

const STUDIO_LAYER_EDITS = new Map();

function unlinkStudioFile(id, index) {
  const node = studioNode(id);
  if (!node || node.locked || !node.assets[index]) return;
  pushHistory();
  node.assets.splice(index, 1);
  Object.assign(fileboxView(node), {index:0, page:1, sheet:0, layers:false, mode:'scroll'});
  refreshFileboxNode(id);
  saveDebounced();
}

function sizeStudioFilebox(id) {
  const node = studioNode(id);
  if (!node || node.locked) return;
  const dialog = showWorkflowDialog('文件框尺寸', `<form><div class="workflow-grid">
    <label>宽 <input name="width" type="number" min="180" max="2000" required value="${Number(node.w) || 350}"></label>
    <label>预览高 <input name="height" type="number" min="120" max="1500" required value="${Number(node.fileboxHeight) || 420}"></label>
    <label>比例 <select name="ratio"><option value="">自定义</option><option value="1.7777778">16∶9</option>
      <option value="1">1∶1</option><option value=".75">3∶4</option><option value=".5625">9∶16</option></select></label>
    </div><button class="pill-btn primary">应用</button></form>`);
  const form = dialog.querySelector('form');
  const resize = () => {
    if (form.ratio.value) form.height.value = Math.min(1500, Math.max(120, Math.round(form.width.value / form.ratio.value)));
  };
  form.ratio.onchange = form.width.oninput = resize;
  form.height.oninput = () => { form.ratio.value = ''; };
  form.onsubmit = event => {
    event.preventDefault();
    pushHistory();
    node.w = Number(form.width.value);
    node.fileboxHeight = Number(form.height.value);
    dialog.close();
    renderAll();
    refreshFileboxNode(id);
    saveDebounced();
  };
}

function studioImageUrl(path) {
  return '/media/' + path.split('/').map(encodeURIComponent).join('/');
}

function studioLoadImage(url) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('图片加载失败'));
    image.src = url;
  });
}

function studioPng(canvas, title) {
  return new Promise((resolve, reject) => canvas.toBlob(blob => {
    if (!blob) return reject(new Error('无法生成 PNG'));
    resolve(new File([blob], title.slice(0, 90) + '.png', {type:'image/png'}));
  }, 'image/png'));
}

function studioOfficeSnapshot(media, crop) {
  const bounds = media.getBoundingClientRect();
  const left = bounds.left + crop.x * bounds.width, top = bounds.top + crop.y * bounds.height;
  const width = crop.w * bounds.width, height = crop.h * bounds.height;
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(width * 2));
  canvas.height = Math.max(1, Math.round(height * 2));
  const context = canvas.getContext('2d');
  context.scale(2, 2);
  const background = getComputedStyle(media).backgroundColor;
  context.fillStyle = background === 'rgba(0, 0, 0, 0)' ? '#fff' : background;
  context.fillRect(0, 0, width, height);
  context.translate(-left, -top);
  const intersects = rect => rect.right >= left && rect.left <= left + width && rect.bottom >= top && rect.top <= top + height;
  const areas = media.matches('table') ? media.querySelectorAll('td') : [media];
  const range = document.createRange();
  const segmenter = new Intl.Segmenter(undefined, {granularity:'word'});
  const graphemes = new Intl.Segmenter();
  for (const area of areas) {
    const border = area.getBoundingClientRect();
    if (!intersects(border)) continue;
    const style = getComputedStyle(area);
    if (area.matches('td')) {
      context.strokeStyle = style.borderColor;
      context.strokeRect(border.left,border.top,border.width,border.height);
    }
    context.fillStyle = style.color;
    const scale = border.width / Math.max(1, area.offsetWidth);
    context.font = `${style.fontWeight} ${parseFloat(style.fontSize) * scale}px ${style.fontFamily}`;
    context.textBaseline = 'middle';
    const node = area.firstChild;
    if (node?.nodeType !== Node.TEXT_NODE) continue;
    for (const {segment,index} of segmenter.segment(node.data)) {
      if (!segment.trim()) continue;
      range.setStart(node,index);
      range.setEnd(node,index+segment.length);
      const rects = range.getClientRects();
      if (rects.length === 1 && intersects(rects[0])) {
        const rect = rects[0];
        context.fillText(segment,rect.left,rect.top+rect.height/2);
      } else if (rects.length > 1) for (const {segment:letter,index:offset} of graphemes.segment(segment)) {
        range.setStart(node,index+offset);
        range.setEnd(node,index+offset+letter.length);
        const rect = range.getBoundingClientRect();
        if (intersects(rect)) context.fillText(letter,rect.left,rect.top+rect.height/2);
      }
    }
  }
  return canvas;
}

function selectStudioCrop(event, media, surface, onSelected, onCancel = () => {}) {
  if (event.button !== 0 || !media || (media.matches('img,video') && !(media.naturalWidth || media.videoWidth))) return;
  event.preventDefault();
  event.stopPropagation();
  const bounds = media.getBoundingClientRect();
  if (!bounds.width || !bounds.height) return;
  const ratio = point => [
    Math.max(0, Math.min(1, (point.clientX - bounds.left) / bounds.width)),
    Math.max(0, Math.min(1, (point.clientY - bounds.top) / bounds.height)),
  ];
  const [x0, y0] = ratio(event);
  const box = document.createElement('div');
  box.className = 'reader-crop-box';
  document.body.append(box);
  surface.setPointerCapture(event.pointerId);
  const events = new AbortController(), options = {signal:events.signal};
  surface.addEventListener('pointermove', point => {
    if (point.pointerId !== event.pointerId) return;
    const [x, y] = ratio(point);
    Object.assign(box.style,{left:bounds.left + Math.min(x0,x)*bounds.width + 'px',
      top:bounds.top + Math.min(y0,y)*bounds.height + 'px', width:Math.abs(x-x0)*bounds.width+'px',
      height:Math.abs(y-y0)*bounds.height+'px'});
  }, options);
  const cancel = () => { events.abort(); box.remove(); onCancel(); };
  for (const type of ['pointerup','pointercancel','lostpointercapture']) surface.addEventListener(type, point => {
    if (point.pointerId !== event.pointerId) return;
    const [x,y] = ratio(point);
    if (type !== 'pointerup' || Math.abs(x-x0)*bounds.width < 5 || Math.abs(y-y0)*bounds.height < 5) return cancel();
    events.abort();
    box.remove();
    onSelected({media, page:Number(media.dataset.page) || 1, x:Math.min(x,x0), y:Math.min(y,y0),
      w:Math.abs(x-x0), h:Math.abs(y-y0)});
  }, options);
  return cancel;
}

async function studioCropFile(item, crop) {
  const {media,x,y,w,h,page} = crop;
  if (media.matches('article,table,.filebox-word')) return studioPng(studioOfficeSnapshot(media,crop), item.name + ' 截图');
  const original = media.tagName === 'VIDEO' || item.kind === 'image' ? media
    : await studioLoadImage(fileboxUrl(item,'page',{page, quality:'source'}));
  const width = original.naturalWidth || original.videoWidth;
  const height = original.naturalHeight || original.videoHeight;
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(w * width));
  canvas.height = Math.max(1, Math.round(h * height));
  canvas.getContext('2d').drawImage(original, x*width, y*height, w*width, h*height, 0, 0, canvas.width, canvas.height);
  return studioPng(canvas, item.name + ' 截图');
}

async function placeStudioReference(target, detail) {
  if (!CID || !STORE.boards.some(item => item.id === target)) throw new Error('目标方案已关闭或移除');
  const cid = CID;
  const uploaded = detail.uploaded || (detail.file ? await uploadFileboxAsset(detail.file, cid) : null);
  const board = fileboxBoard(cid, target);
  if (!board) throw new Error('原项目位置发生变化');
  const spot = board === BOARD ? findCleanArtboardPos(360) : {
    x:Math.max(0, ...board.nodes.map(n => (n.x || 0) + (n.w || 260))) + 45, y:80,
  };
  if (board === BOARD) pushHistory();
  const id = studioNodeId();
  const sourceRef = {asset_id:detail.asset?.id, name:detail.asset?.name, page:detail.page, stage:detail.stage,
    nodeId:detail.source?.nodeId, boardId:detail.source?.boardId, sheet:detail.sheet};
  const title = detail.title || detail.asset?.name || '素材';
  const imagePath = uploaded?.image || detail.image;
  if (imagePath) board.nodes.push({id, type:'image', title, img:imagePath, originalAsset:uploaded || undefined,
    w:Math.min(420, uploaded?.width || detail.width || 420), x:spot.x, y:spot.y, z:++TOP_Z,
    frameless:true, cutout:!!detail.transparent, badge:detail.stage || '文件参考', sourceRef});
  if (detail.text?.trim()) {
    const note = {id:imagePath ? studioNodeId() : id, type:'markdown', title, text:detail.text.trim().slice(0, 60000),
      w:360, x:spot.x + (imagePath ? 450 : 0), y:spot.y, z:++TOP_Z, color:'#2563eb', sourceRef};
    board.nodes.push(note);
    if (imagePath) board.edges.push({id:studioNodeId(), from:id, to:note.id, label:'截图提取文字'});
  }
  if (detail.linkSource && target === sourceRef.boardId && board.nodes.some(node => node.id === sourceRef.nodeId)) {
    board.edges.push({id:studioNodeId(), from:sourceRef.nodeId, to:id, label:imagePath ? '文件截图' : '文件摘录'});
  }
  if (board === BOARD) { SELECTED = new Set([id]); renderAll(); }
  if (!await saveImmediate()) {
    saveDebounced();
    return '已放入「' + board.name + '」，等待同步';
  }
  return '已同步到「' + board.name + '」';
}

function openStudioReferenceSource(id, index) {
  const node = studioNode(id);
  const source = index == null ? node?.sourceRef : node?.analysisSources?.[index];
  if (!source) return;
  if (source.kind === 'markdown') return openStudioMarkdownSource(source);
  const boxes = fileboxBoard(CID, source.boardId)?.nodes.filter(node => node.type === 'filebox') || [];
  const matches = item => item.id === source.asset_id && (!source.name || item.name === source.name);
  const box = boxes.find(node => node.id === source.nodeId && node.assets.some(matches)) || boxes.find(node => node.assets.some(matches));
  const file = box?.assets.findIndex(matches);
  if (file == null || file < 0) return toast('来源文件已从文件框移除');
  if (BOARD.id !== source.boardId) switchBoard(source.boardId);
  const view = fileboxView(box);
  Object.assign(view, {index:file, page:source.page || 1, sheet:Number(source.sheet) || 0, collapsed:false});
  if (['pdf','ai','psd'].includes(box.assets[file].kind)) view.mode = 'single';
  SELECTED = new Set([box.id]);
  refreshFileboxNode(box.id);
  renderAll();
  fitView();
}

function openStudioReader(id, initialIndex = 0, initialPage = 1, detached = false, initialSheet = 0, initialMode = '') {
  const source = {nodeId:id, boardId:BOARD.id};
  const node = studioNode(id);
  const shell = document.getElementById('studio-reader');
  const back = document.getElementById('studio-reader-back');
  const link = document.getElementById('studio-reader-canvas');
  link.href = '/studio/?' + new URLSearchParams({cid:CID, board:BOARD.id});
  link.hidden = !detached;
  back.hidden = detached;
  back.onclick = () => {
    shell.hidden = true;
    document.body.classList.remove('studio-reading');
    shell.querySelector('.reader-viewport').pageObserver?.disconnect();
    shell.querySelector('.reader-viewport').replaceChildren();
    document.title = previousTitle;
  };
  shell.hidden = false;
  document.body.classList.add('studio-reading');
  const bar = shell.querySelector('.reader-controls');
  const content = shell.querySelector('.reader-viewport');
  const controls = shell.querySelector('.reader-reference');
  const previousTitle = document.title;
  document.title = node ? node.title + ' · 文件工作区' : '文件工作区';
  if (!node?.assets.length) {
    bar.replaceChildren();
    controls.replaceChildren();
    content.textContent = '这个文件框暂无附件';
    return;
  }
  bar.innerHTML = `<select class="pill-select" name="file" aria-label="切换文件">${node.assets.map((asset, index) =>
    `<option value="${index}">${esc(asset.name)}</option>`).join('')}</select>
    <select class="pill-select" name="mode" aria-label="预览方式"><option value="single">单页</option><option value="scroll">连续滚动</option><option value="thumbs">分页缩略图</option><option value="layers">图层编辑</option></select>
    <label>页 <input name="page" type="number" min="1" value="1"></label><span class="reader-total"></span>
    <label>表 <select class="pill-select" name="sheet"></select></label>
    <select class="pill-select" name="zoom" aria-label="缩放"><option value="1">适合宽度</option><option value=".6">60%</option><option value="1.25">125%</option><option value="1.75">175%</option><option value="2.5">250%</option></select>
    <a class="pill-btn reader-original">下载原件</a>`;
  controls.innerHTML = `<button type="button" class="pill-btn" data-action="text">提取正文</button>
    <button type="button" class="pill-btn" data-action="crop">截图选区</button>
    <button type="button" class="pill-btn" data-action="ocr">识别选区文字</button>
    ${studioOcrSelect()}
    <select class="pill-select" name="target" aria-label="目标方案">${STORE.boards.map(board => `<option value="${esc(board.id)}">${esc(board.name)}</option>`).join('')}</select>
    <select class="pill-select" name="stage" aria-label="参考阶段"><option>调研与构思</option><option>视觉与样机</option><option>排版</option><option>审阅</option></select>
    <input type="search" name="term" placeholder="筛选正文关键词" aria-label="筛选正文关键词">
    <textarea name="excerpt" rows="3" placeholder="选中文档正文，或提取当前页后编辑" aria-label="参考文字"></textarea>
    <button type="button" class="pill-btn primary" data-action="place">送入下一阶段</button>
    <output class="reader-status" aria-live="polite"></output>`;
  const field = name => shell.querySelector(`[name="${name}"]`);
  const status = message => { controls.querySelector('output').textContent = message; };
  const actions = Object.fromEntries([...controls.querySelectorAll('[data-action]')].map(button => [button.dataset.action, button]));
  field('target').value = BOARD.id;
  field('file').value = node.assets[initialIndex] ? initialIndex : 0;
  field('page').value = initialPage;
  if (node.assets[Number(field('file').value)].kind === 'excel') {
    field('sheet').append(new Option('',initialSheet));
  }
  let metadata, sourceText = '', selectedText = '', crop = null, version = 0;
  const asset = () => node.assets[Number(field('file').value)];
  const preferredMode = item => item.kind === 'pdf' ? 'scroll' : ['ai','psd'].includes(item.kind) ? 'layers' : 'single';
  const pageNumber = () => Math.min(metadata?.pages || 1, Math.max(1, Number(field('page').value) || 1));
  async function render(reset = false) {
    const token = ++version;
    const item = asset();
    const pageable = ['pdf','ai','psd'].includes(item.kind);
    const layerable = ['ai','psd'].includes(item.kind);
    if (reset) {
      field('mode').value = preferredMode(item);
      field('page').value = 1;
      field('sheet').replaceChildren();
      field('excerpt').value = '';
      sourceText = '';
      selectedText = '';
    }
    crop = null;
    actions.crop.disabled = actions.ocr.disabled = true;
    content.pageObserver?.disconnect();
    content.pageObserver = null;
    content.onscroll = null;
    content.className = 'reader-viewport';
    content.textContent = '正在加载…';
    status('');
    field('mode').hidden = !pageable;
    field('mode').querySelector('[value="layers"]').hidden = !layerable;
    field('page').parentElement.hidden = !pageable || item.kind === 'psd';
    field('sheet').parentElement.hidden = item.kind !== 'excel';
    bar.querySelector('.reader-original').href = fileboxUrl(item,'original',{name:item.name});
    actions.text.disabled = !['word','excel','pdf','ai'].includes(item.kind);
    const sheet = Number(field('sheet').value) || 0;
    try {
      metadata = await fileboxRequest(fileboxUrl(item,'preview',{sheet}));
      if (token !== version) return;
      actions.crop.disabled = actions.ocr.disabled = false;
      const page = pageNumber();
      field('page').max = metadata.pages || 1;
      field('page').value = page;
      bar.querySelector('.reader-total').textContent = pageable && item.kind !== 'psd' ? '/ ' + metadata.pages : '';
      content.replaceChildren();
      if (pageable && field('mode').value === 'layers') {
        actions.crop.disabled = actions.ocr.disabled = true;
        renderStudioLayers(content, item, metadata, page, field('zoom'), () => field('target').value, status, source);
      } else if (pageable) {
        const mode = field('mode').value;
        content.classList.toggle('reader-thumbs', mode === 'thumbs');
        const start = mode === 'single' ? page : Math.max(1, page - 4);
        let next = start;
        const appendPage = number => {
          const figure = document.createElement('figure');
          const image = document.createElement('img');
          image.alt = '第 ' + number + ' 页';
          image.dataset.page = String(number);
          image.loading = number <= start + 1 ? 'eager' : 'lazy';
          image.draggable = false;
          if (mode === 'scroll') {
            image.style.aspectRatio = String(metadata.aspect || .707);
            image.onload = () => { image.style.aspectRatio = 'auto'; };
            figure.dataset.page = number;
          }
          image.src = fileboxUrl(item,'page',{page:number, ...(mode === 'single' ? {quality:'source'} : {})});
          const caption = document.createElement('button');
          caption.className = 'pill-btn';
          caption.textContent = '第 ' + number + ' 页';
          caption.onclick = () => { field('page').value = number; field('mode').value = 'single'; render(); };
          if (mode === 'thumbs') image.onclick = caption.onclick;
          figure.append(image, caption);
          content.append(figure);
          return figure;
        };
        const more = document.createElement('button');
        more.className = 'pill-btn reader-more';
        more.textContent = '加载后续页面';
        function appendBatch() {
          content.pageObserver?.unobserve(more);
          more.remove();
          const end = Math.min(metadata.pages, next + 23);
          for (; next <= end; next++) appendPage(next);
          if (next <= metadata.pages) {
            content.append(more);
            if (mode === 'scroll') content.pageObserver.observe(more);
          }
        }
        if (mode === 'scroll') {
          content.pageObserver = new IntersectionObserver(entries => {
            if (token === version && entries.some(entry => entry.isIntersecting)) appendBatch();
          }, {root:content, rootMargin:'300px'});
          content.onscroll = () => {
            if (crop || document.activeElement === field('page')) return;
            const rect = content.getBoundingClientRect();
            const middle = document.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2);
            const visible = middle?.closest('figure[data-page]');
            if (visible) field('page').value = visible.dataset.page;
          };
        }
        more.onclick = appendBatch;
        if (mode === 'single') appendPage(page);
        else appendBatch();
        if (mode === 'scroll' && page !== start) requestAnimationFrame(() => {
          content.querySelector(`figure[data-page="${page}"]`)?.scrollIntoView({block:'start'});
        });
      } else if (item.kind === 'image') {
        const figure = document.createElement('figure');
        const image = document.createElement('img');
        image.alt = item.name;
        image.draggable = false;
        image.src = fileboxUrl(item,'image');
        figure.append(image);
        content.append(figure);
      } else if (item.kind === 'video') {
        const video = document.createElement('video');
        video.controls = video.playsInline = true;
        video.preload = 'metadata';
        video.src = fileboxUrl(item,'video');
        content.append(video);
      } else if (item.kind === 'word') {
        const block = document.createElement('article');
        block.textContent = metadata.text || '未找到可提取的正文';
        content.append(block);
      } else if (item.kind === 'excel') {
        field('sheet').replaceChildren(...metadata.sheets.map((name, index) => new Option(name, index)));
        field('sheet').value = sheet;
        const table = document.createElement('table');
        for (const row of metadata.rows) {
          const tr = table.insertRow();
          for (const value of row) tr.insertCell().textContent = value;
        }
        content.append(table);
      }
      applyZoom();
      content.scrollTop = 0;
    } catch (error) {
      if (token === version) content.textContent = error.message;
    }
  }
  function applyZoom() {
    content.style.setProperty('--reader-zoom', Number(field('zoom').value));
  }
  function useSelection() {
    const selection = window.getSelection();
    return selection?.anchorNode && content.contains(selection.anchorNode) ? selection.toString().trim() : '';
  }
  field('file').onchange = () => render(true);
  field('page').onchange = field('mode').onchange = field('sheet').onchange = () => render();
  field('zoom').onchange = applyZoom;
  controls.onpointerdown = () => { const selected = useSelection(); if (selected) selectedText = selected; };
  function showExcerpt() {
    const term = field('term').value.trim().toLocaleLowerCase();
    field('excerpt').value = term ? sourceText.split('\n').filter(line => line.toLocaleLowerCase().includes(term)).join('\n') : sourceText;
    if (term && !field('excerpt').value) status('正文中没有匹配的行');
  }
  field('term').oninput = showExcerpt;
  async function operation(button, task) {
    button.disabled = true;
    try { await task(); } catch (error) { status(error.message); }
    finally { button.disabled = false; }
  }
  actions.text.onclick = () => operation(actions.text, async () => {
    const item = asset();
    sourceText = (useSelection() || selectedText || (item.kind === 'word' ? metadata.text
      : item.kind === 'excel' ? metadata.rows.map(row => row.join('\t')).join('\n')
      : (await fileboxRequest(fileboxUrl(item,'text',{page:pageNumber()}))).text) || '').trim();
    showExcerpt();
    selectedText = '';
    if (!sourceText.trim()) status('本页没有文字层，可截图后识别');
  });
  actions.crop.onclick = () => {
    crop = null;
    content.classList.add('reader-cropping');
    status('在预览上拖动框选');
  };
  content.onpointerdown = event => {
    if (!content.classList.contains('reader-cropping')) return;
    selectStudioCrop(event, event.target.closest('img,video,article,table'), content, selection => {
      crop = {...selection, item:asset()};
      content.classList.remove('reader-cropping');
      field('page').value = crop.page;
      status('截图选区已就绪');
    }, () => status('请重新拖动框选'));
  };
  async function getCrop() {
    if (!crop) throw new Error('请先截图选区');
    return studioCropFile(crop.item,crop);
  }
  actions.ocr.onclick = () => operation(actions.ocr, async () => {
    const image = await uploadFileboxAsset(await getCrop(), CID);
    const result = await apiPost('/api/project/filebox-ocr', {cid:CID, image:image.image, model:field('ocr-model').value});
    if (!result.ok) throw new Error(result.error || '识别失败');
    sourceText = result.text || ''; showExcerpt();
    if (!sourceText) status('截图中没有识别到文字');
  });
  actions.place.onclick = () => operation(actions.place, async () => {
    const snippet = field('excerpt').value.trim() || useSelection() || selectedText;
    if (!snippet && !crop) throw new Error('先提取文字、选中文本或截图');
    status(await placeStudioReference(field('target').value, {title:asset().name + ' · 参考', asset:asset(),
      stage:field('stage').value, page:crop?.page || pageNumber(), sheet:asset().kind === 'excel' ? field('sheet').value : undefined,
      text:snippet, file:crop ? await getCrop() : null, source}));
  });
  field('mode').value = initialMode || preferredMode(asset());
  render();
}

function renderStudioLayers(content, asset, metadata, page, zoom, target, status, source) {
  const editable = metadata.layers?.filter(layer => layer.extractable) || [];
  if (!editable.length) {
    const preview = document.createElement('img');
    preview.className = 'reader-flat';
    preview.alt = '合成图';
    preview.src = fileboxUrl(asset,'page',{page, quality:'source'});
    content.append(preview, '此文件没有可单独编辑的像素图层');
    return;
  }
  content.classList.add('reader-layer-view');
  content.innerHTML = `<div class="layer-preview"><canvas aria-label="透明图层预览"></canvas></div>
    <section class="layer-controls"><div><button class="pill-btn" data-save="all">合成可见图层</button>
    <button class="pill-btn" data-save="one">放入当前图层</button>
    <button class="pill-btn" type="button" data-layer-settings>保存图层设置</button></div><ul></ul></section>`;
  const screen = content.querySelector('canvas');
  const list = content.querySelector('ul');
  const cache = new Map();
  const fileKey = [asset.id,page].join(':');
  const stateKey = [asset.cid,source.boardId,source.nodeId,fileKey].join(':');
  const sourceNode = () => fileboxBoard(asset.cid,source.boardId)?.nodes.find(node => node.id === source.nodeId);
  const saved = sourceNode()?.layerEdits?.[fileKey] || {};
  const state = STUDIO_LAYER_EDITS.get(stateKey) ||
    editable.map(layer => ({...layer, shown:layer.visible !== false, alpha:layer.opacity ?? 1, tint:'', ...saved[layer.index]}));
  STUDIO_LAYER_EDITS.set(stateKey,state);
  let active = state[0];
  let version = 0;
  const settings = content.querySelector('[data-layer-settings]');
  settings.disabled = !!sourceNode()?.locked;
  settings.onclick = async () => {
    const node = sourceNode();
    if (!node || node.locked) return status('来源文件框不可编辑');
    settings.disabled = true;
    try {
      node.layerEdits ||= {};
      node.layerEdits[fileKey] = Object.fromEntries(state.map(({index, shown, alpha, tint}) => [index,{shown,alpha,tint}]));
      status(await saveImmediate() ? '图层设置已保存到项目' : '图层设置等待同步');
    } finally { settings.disabled = false; }
  };
  function load(layer) {
    if (!cache.has(layer.index)) {
      if (cache.size >= 12) cache.delete(cache.keys().next().value);
      cache.set(layer.index, fileboxRequest(fileboxUrl(asset,'layer',{page, layer:layer.index}))
        .then(async result => ({...result, source:await studioLoadImage(studioImageUrl(result.image))}))
        .catch(error => { cache.delete(layer.index); throw error; }));
    }
    return cache.get(layer.index);
  }
  async function blend(canvas, layers, full, isolated = false) {
    const dimensions = await load(layers[0] || active);
    const width = isolated ? dimensions.width : dimensions.canvasWidth;
    const height = isolated ? dimensions.height : dimensions.canvasHeight;
    const scale = full ? 1 : Math.min(1, 900 / Math.max(width, height));
    canvas.width = Math.max(1, Math.round(width * scale));
    canvas.height = Math.max(1, Math.round(height * scale));
    const context = canvas.getContext('2d');
    const tint = document.createElement('canvas');
    for (const layer of [...layers].reverse()) {
      const img = await load(layer);
      const drawWidth = Math.max(1, Math.round(img.width * scale)), drawHeight = Math.max(1, Math.round(img.height * scale));
      let source = img.source;
      if (layer.tint) {
        tint.width = drawWidth; tint.height = drawHeight;
        const mask = tint.getContext('2d');
        mask.drawImage(source, 0, 0, drawWidth, drawHeight);
        mask.globalCompositeOperation = 'source-in';
        mask.fillStyle = layer.tint;
        mask.fillRect(0, 0, drawWidth, drawHeight);
        source = tint;
      }
      context.globalAlpha = layer.alpha;
      context.drawImage(source, isolated ? 0 : Math.round(img.x*scale), isolated ? 0 : Math.round(img.y*scale),
        drawWidth, drawHeight);
    }
    context.globalAlpha = 1;
  }
  async function redraw() {
    const current = ++version;
    const temporary = document.createElement('canvas');
    try {
      await blend(temporary, state.filter(layer => layer.shown), false);
      if (current !== version || !screen.isConnected) return;
      screen.width = temporary.width; screen.height = temporary.height;
      screen.getContext('2d').drawImage(temporary, 0, 0);
    } catch (error) { if (current === version) status(error.message); }
  }
  for (const layer of state) {
    const row = document.createElement('li');
    row.innerHTML = `<input type="checkbox" aria-label="显示 ${esc(layer.name)}">
      <button class="pill-btn" type="button"></button><input type="range" min="0" max="1" step=".01" aria-label="图层不透明度">
      <input type="color" value="#f14151" aria-label="图层替换色"><button class="pill-btn" type="button" aria-label="恢复原色">↺</button>`;
    const [visibility, select, opacity, color, reset] = row.children;
    visibility.checked = layer.shown; opacity.value = layer.alpha; select.textContent = layer.name;
    if (layer.tint) color.value = layer.tint;
    select.setAttribute('aria-current', String(layer === active));
    select.onclick = () => {
      list.querySelector('[aria-current="true"]')?.setAttribute('aria-current','false');
      active = layer; select.setAttribute('aria-current', 'true');
    };
    visibility.onchange = () => { layer.shown = visibility.checked; redraw(); };
    opacity.oninput = () => { layer.alpha = Number(opacity.value); redraw(); };
    color.oninput = () => { layer.tint = color.value; redraw(); };
    reset.onclick = () => { layer.tint = ''; redraw(); };
    row.draggable = true;
    row.ondragstart = event => {
      event.dataTransfer.effectAllowed = 'copy';
      event.dataTransfer.setData('application/x-studio-detached-layer', String(layer.index));
      select.click();
    };
    list.append(row);
  }
  content.querySelector('.layer-preview').ondragover = event => event.preventDefault();
  content.querySelector('.layer-preview').ondrop = event => {
    if (!event.dataTransfer.types.includes('application/x-studio-detached-layer')) return;
    event.preventDefault();
    content.querySelector('[data-save="one"]').click();
  };
  for (const button of content.querySelectorAll('[data-save]')) button.onclick = async () => {
    button.disabled = true;
    try {
      const single = button.dataset.save === 'one';
      const layers = single ? [active] : state.filter(layer => layer.shown);
      if (!layers.length) throw new Error('请保留至少一个可见图层');
      const output = document.createElement('canvas');
      await blend(output, layers, true, single);
      const title = single ? active.name : asset.name + ' · 可见图层';
      const file = await studioPng(output, title);
      status(await placeStudioReference(target(), {title, file, asset, page, transparent:true, stage:'视觉与样机', source}));
    } catch (error) { status(error.message); }
    finally { button.disabled = false; }
  };
  if (state.some(layer => layer.tint) || state.some((layer,i) => layer.shown !== (editable[i].visible !== false) ||
    layer.alpha !== (editable[i].opacity ?? 1))) redraw();
  else {
    studioLoadImage(fileboxUrl(asset,'page',{page})).then(image => {
      if (version || !screen.isConnected) return;
      screen.width = image.naturalWidth; screen.height = image.naturalHeight;
      screen.getContext('2d').drawImage(image,0,0);
    }).catch(error => { if (!version && screen.isConnected) status(error.message); });
  }
}
