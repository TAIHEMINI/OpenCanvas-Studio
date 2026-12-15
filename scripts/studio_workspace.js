/* Workspace navigation, object review and project checkpoints. */

const WORKSPACE_STAGES = [
  ['立项', [
    ['赛题速查', () => toggleBriefPopover(true)], ['比赛追踪', () => toggleDrawer('tracking', true)],
    ['官方资料', () => openProjectMaterials()], ['制作台', () => openProductionDesk()],
    ['项目 Brief', () => openProjectSetup()], ['工期与交稿红线', () => openWorkspaceProduction()],
    ['制作排期', () => addTimelineCard(centerWorldPos())],
  ]],
  ['调研与构思', [
    ['灵感图库', () => toggleDrawer('insp', true)], ['主体与氛围参考', () => openProjectSetup('references')],
    ['头脑风暴', () => openBrainstormModal()], ['方案对比', () => addCompareCard(centerWorldPos())],
    ['素材来源与授权', () => openWorkspaceAssetRights()],
    ['方向归档', () => openProjectSetup('archive')],
  ]],
  ['视觉与样机', [
    ['上传素材', () => document.getElementById('img-file-in').click()],
    ['AI 抠图', () => openCutoutPicker()], ['品牌配色', () => addPaletteCard(undefined, undefined, centerWorldPos())],
    ['导入 SVG', () => openVectorImport()], ['刀模', () => openCartonPlanner()], ['样机', () => toggleDrawer('mockups', true)],
  ]],
  ['排版', [
    ['展板和分镜模板', () => toggleDrawer('artboards', true)], ['文字', () => addHeadingCard(centerWorldPos())],
    ['字体库', () => toggleDrawer('fonts', true)], ['自动排布', () => autoLayoutCanvas()],
  ]],
  ['审阅', [
    ['修改意见', () => openWorkspaceReview()], ['版本存档', () => openWorkspaceVersions(), true],
    ['三秒预览与质检', () => openDeliveryReview()], ['方案相似度', () => openSimilarityReview()],
  ]],
  ['交付与跟进', [
    ['字体授权', () => openProjectSetup('fonts')], ['素材来源与授权', () => openWorkspaceAssetRights()],
    ['AI 使用记录', () => openAiHistory()],
    ['印前检查', () => openPressReview()], ['印刷五件套', () => openPrintHandoff()],
    ['导出', () => openExportModal()], ['投递回执', () => openSubmission(), true],
  ]],
];

function workspaceViewport() {
  const rail = document.querySelector('.workspace-rail').getBoundingClientRect();
  const drawer = document.getElementById('asset-drawer');
  const bounds = drawer.getBoundingClientRect();
  const left = rail.right + 16;
  const openLeft = left + bounds.width + 12;
  const drawingLeft = !drawer.inert && window.innerWidth - openLeft > 220 ? openLeft : left;
  return {left:drawingLeft, top:Math.max(66, rail.top + 14),
    width:Math.max(90, window.innerWidth - drawingLeft - 16), height:Math.max(120, window.innerHeight - 159)};
}

function toggleWorkspaceRail() {
  const root = document.documentElement;
  const button = document.getElementById('workspace-rail-toggle');
  const compact = root.dataset.workspaceRail !== 'compact';
  root.dataset.workspaceRail = compact ? 'compact' : 'wide';
  button.querySelector('b').textContent = compact ? '»' : '«';
  button.title = compact ? '展开导航' : '收窄导航';
  button.setAttribute('aria-label', button.title);
  button.setAttribute('aria-expanded', String(!compact));
}

async function toggleWorkspaceFullscreen() {
  const root = document.documentElement;
  if (document.fullscreenElement) {
    await document.exitFullscreen();
  } else if (root.dataset.workspaceFocus === 'true') {
    delete root.dataset.workspaceFocus;
  } else if (root.requestFullscreen) {
    try { await root.requestFullscreen(); }
    catch { root.dataset.workspaceFocus = 'true'; }
  } else {
    root.dataset.workspaceFocus = 'true';
  }
  updateWorkspaceFullscreen();
}

function updateWorkspaceFullscreen() {
  const active = !!document.fullscreenElement || document.documentElement.dataset.workspaceFocus === 'true';
  const button = document.getElementById('workspace-fullscreen');
  button.setAttribute('aria-pressed', String(active));
  button.title = active ? '退出全屏' : '全屏';
  button.setAttribute('aria-label', button.title);
  button.querySelector('span').textContent = active ? '退出' : '全屏';
}

document.addEventListener('fullscreenchange', updateWorkspaceFullscreen);
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && !document.querySelector('dialog[open]') &&
      document.documentElement.dataset.workspaceFocus === 'true') {
    delete document.documentElement.dataset.workspaceFocus;
    updateWorkspaceFullscreen();
  }
});

function updateWorkspaceNav() {
  const drawer = document.getElementById('asset-drawer');
  const pane = drawer.dataset.pane || 'insp';
  document.querySelectorAll('.workspace-nav[data-pane]').forEach(button => {
    button.setAttribute('aria-expanded', String(!drawer.inert && button.dataset.pane === pane));
  });
  const title = document.getElementById('workspace-panel-title');
  title.textContent = {production:'制作台', tools:'AI 与全格式工具箱', flow:'设计流程', outline:'图层管理', tracking:'赛题与进度', artboards:'展板与模板', mockups:'样机与 3D'}[pane] || '';
  title.hidden = !title.textContent;
  drawer.querySelector('.dtab-group').hidden = !title.hidden;
}

function renderWorkspaceBoards() {
  const strip = document.getElementById('workspace-boards');
  const row = STORE.boards.map(board => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'pill-btn workspace-board';
    button.textContent = button.title = board.name;
    button.setAttribute('aria-current', String(board === BOARD));
    button.onclick = () => { if (board !== BOARD) switchBoard(board.id); };
    button.ondblclick = () => manageStudioBoard(board.id);
    return button;
  });
  const add = document.createElement('button');
  add.type = 'button';
  add.className = 'pill-btn workspace-board';
  add.textContent = '＋';
  add.setAttribute('aria-label', '新建方案');
  add.onclick = createBoard;
  const manage = document.createElement('button');
  manage.type = 'button';
  manage.className = 'pill-btn workspace-board';
  manage.textContent = '···';
  manage.setAttribute('aria-label', '管理当前方案');
  manage.onclick = () => manageStudioBoard(BOARD.id);
  strip.replaceChildren(...row, add, manage);
  strip.querySelector('[aria-current="true"]')?.scrollIntoView({block:'nearest', inline:'nearest'});
}

function refreshWorkspacePanel() {
  const drawer = document.getElementById('asset-drawer');
  if (drawer.dataset.pane === 'flow') {
    const pane = document.getElementById('dpane-flow');
    if (!pane.firstElementChild) {
      pane.innerHTML = WORKSPACE_STAGES.map(([name, actions], stage) =>
        `<details ${stage === 0 ? 'open' : ''}><summary>${name}</summary><div class="workflow-actions">
        ${actions.map(([label, , host], index) =>
          `<button class="pill-btn" type="button" ${host ? 'data-host-only' : ''}
             onclick="runWorkspaceAction(${stage},${index})">${label}</button>`).join('')}</div></details>`).join('');
    }
  } else if (drawer.dataset.pane === 'production') {
    renderProductionDesk();
  } else if (['tracking','artboards','mockups'].includes(drawer.dataset.pane)) {
    renderStudioDesignPane(drawer.dataset.pane);
  } else if (drawer.dataset.pane === 'tools') {
    if (typeof renderProToolboxPane === 'function') renderProToolboxPane();
  } else if (drawer.dataset.pane === 'brand') {
    if (typeof renderBrandKitPane === 'function') renderBrandKitPane();
  } else if (drawer.dataset.pane === 'outline') {
    const pane = document.getElementById('dpane-outline');
    if (!pane.firstElementChild) {
      pane.innerHTML = '<input class="pill-select" type="search" placeholder="搜索图层或文字内容…" aria-label="搜索画布图层"><div class="workspace-outline"></div>';
      pane.querySelector('input').oninput = renderWorkspaceOutline;
    }
    renderWorkspaceOutline();
  }
}

function runWorkspaceAction(stage, index) {
  if (!CID) { toast('请先打开一个项目'); return; }
  WORKSPACE_STAGES[stage][1][index][1]();
}

function openWorkspaceProduction() {
  openProductionWorkspace();
}

function studioDisambiguatedLabels(nodes) {
  const typeNames = {artboard:'展板', group:'分组', filebox:'文件', image:'图片', text:'文字', heading:'标题', note:'笔记', markdown:'文档', ink:'笔迹', svg:'SVG', link:'链接'};
  const baseOf = node => {
    const raw = String(node.title || node.role || (node.type === 'heading' ? String(node.text || '').split('\n')[0].trim().slice(0, 22) : '') || '').trim();
    return raw || typeNames[node.type] || '画布对象';
  };
  const counts = new Map();
  for (const node of nodes) {
    const base = baseOf(node);
    counts.set(base, (counts.get(base) || 0) + 1);
  }
  const used = new Map();
  const labels = new Map();
  for (const node of nodes) {
    const base = baseOf(node);
    let candidate = base;
    if ((counts.get(base) || 0) > 1) {
      const srcName = (node.sourceRef?.name || '').replace(/\.[^.]+$/, '').slice(0, 12);
      const pageHint = node.sourceRef?.page ? `第${node.sourceRef.page}页` : (node.analysisSources?.[0]?.location || '');
      const parts = [srcName, pageHint].filter(p => p && !base.replace(/\s+/g, '').includes(p.replace(/\s+/g, '')));
      candidate = parts.length ? `${base} (${parts.join(' · ')})` : base;
    }
    const n = (used.get(candidate) || 0) + 1;
    used.set(candidate, n);
    labels.set(node.id, n > 1 || ((counts.get(base) || 0) > 1 && candidate === base) ? `${candidate} (#${n})` : candidate);
  }
  return labels;
}

function renderWorkspaceOutline() {
  const pane = document.getElementById('dpane-outline');
  const query = pane.querySelector('input').value.trim().toLowerCase();
  const row = pane.querySelector('.workspace-outline');
  const items = BOARD.nodes.filter(node => !(BOARD.hideBrief && (node.isBriefGroup || node.isBriefItem)));
  const labelMap = studioDisambiguatedLabels(items);
  const typeIcons = {artboard:'📐', group:'📦', filebox:'📁', image:'🖼️', model3d:'🧊', heading:'🔤', note:'📝', markdown:'📄', svg:'✒️', palette:'🎨', link:'🔗', checklist:'✅'};

  const makeLayerRow = (node, indent = false) => {
    const name = labelMap.get(node.id) || '画布对象';
    const wrap = document.createElement('div');
    wrap.className = 'layer-row' + (indent ? ' layer-child' : '') + (node.hidden ? ' layer-hidden' : '');
    const main = document.createElement('button');
    main.type = 'button';
    main.className = 'pill-btn layer-main';
    main.title = name;
    main.textContent = `${typeIcons[node.type] || '◇'} ${name}`;
    main.setAttribute('aria-current', String(SELECTED.has(node.id)));
    main.onclick = () => focusWorkspaceNode(node.id);

    const eye = document.createElement('button');
    eye.type = 'button';
    eye.className = 'layer-act';
    eye.title = node.hidden ? '显示图层' : '隐藏图层';
    eye.textContent = node.hidden ? '🙈' : '👁';
    eye.onclick = e => { e.stopPropagation(); toggleNodeHidden?.(node.id); };

    const lock = document.createElement('button');
    lock.type = 'button';
    lock.className = 'layer-act';
    lock.title = node.locked ? '解锁' : '锁定';
    lock.textContent = node.locked ? '🔒' : '🔓';
    lock.onclick = e => { e.stopPropagation(); pushHistory(); node.locked = !node.locked; renderAll(); saveDebounced(); };

    wrap.append(main, eye, lock);
    if (!isContainer(node)) {
      const up = document.createElement('button');
      up.type = 'button'; up.className = 'layer-act'; up.title = '上移一层'; up.textContent = '↑';
      up.onclick = e => { e.stopPropagation(); nudgeNodeZ?.(node.id, 2); };
      wrap.append(up);
    }
    return wrap;
  };

  const els = [];
  if (query) {
    for (const node of items) {
      const name = labelMap.get(node.id) || '画布对象';
      const searchable = [name, node.text, node.prompt, node.notes, node.badge, node.url].filter(Boolean).join(' ').toLowerCase();
      if (!searchable.includes(query)) continue;
      els.push(makeLayerRow(node, false));
    }
  } else {
    const containers = items.filter(isContainer);
    const placed = new Set();
    for (const c of containers) {
      placed.add(c.id);
      const kids = getNodesInsideContainer(c).filter(k => !placed.has(k.id)).sort((a, b) => (b.z || 0) - (a.z || 0));
      kids.forEach(k => placed.add(k.id));
      const det = document.createElement('details');
      det.className = 'layer-group';
      det.open = c.type === 'artboard' && SELECTED.has(c.id);
      const sum = document.createElement('summary');
      sum.append(makeLayerRow(c, false));
      det.append(sum);
      for (const k of kids) det.append(makeLayerRow(k, true));
      els.push(det);
    }
    const free = items.filter(n => !placed.has(n.id)).sort((a, b) => (b.z || 0) - (a.z || 0));
    for (const n of free) els.push(makeLayerRow(n, false));
  }
  row.replaceChildren(...els);
  if (!els.length) row.innerHTML = '<div class="workspace-empty">没有匹配的图层</div>';
}

function focusWorkspaceNode(id, maxZoom = 1) {
  closeAllMenus?.();
  const node = studioNode(id);
  if (!node || (BOARD.hideBrief && (node.isBriefGroup || node.isBriefItem))) {
    toast('找不到该对象，可能已删除或隐藏');
    return;
  }
  const archive = node.archiveId && studioNode(node.archiveId);
  if (fileboxAnalysisIsCompact(archive)) {
    archive.analysisView = 'detail';
    saveDebounced();
  }
  if (window.innerWidth < 620 && !document.getElementById('asset-drawer').inert) toggleDrawer();
  if (!document.getElementById('nd-' + id) || fileboxAnalysisIsCompact(node)) renderAll();
  const area = workspaceViewport(), box = getNodeBox(node);
  const openingAnalysis = node.fileboxArchive?.analysis && !fileboxAnalysisIsCompact(node);
  const widthZoom = Math.min(maxZoom, (area.width - 30) / box.w);
  const z = Math.max(0.045, openingAnalysis ? widthZoom : Math.min(widthZoom, (area.height - 30) / box.h));
  const centerY = box.y + Math.min(box.h, (area.height - 76) / z) / 2;
  SELECTED = new Set([id]);
  CAM = {x:area.left + area.width / 2 - (box.x + box.w / 2) * z,
    y:area.top + area.height / 2 - (openingAnalysis ? centerY : box.y + box.h / 2) * z, z};
  renderAll();
  applyCam();
}

function openWorkspaceReview() {
  const board = BOARD, cid = CID;
  const items = board.reviewItems || [];
  const node = SELECTED.size === 1 ? studioNode(SELECTED.values().next().value) : null;
  const dialog = showWorkflowDialog('修改意见', `<form>
    <label>修改意见<textarea class="clean-ta" name="note" maxlength="800" rows="3" required></textarea></label>
    ${node ? `<label><input type="checkbox" name="link" checked> 关联对象 · ${esc(node.title || '当前对象')}</label>` : ''}
    <button type="submit" class="pill-btn primary">添加意见</button><p class="workflow-error"></p>
    </form><div class="workspace-meta">待修改 ${items.filter(item => !item.done).length} / ${items.length}</div>
    <div class="workspace-review-list">${items.map((item, index) => `<article class="workspace-review-entry" data-done="${!!item.done}">
      <p>${esc(item.text)}</p><div class="workflow-actions">
        <button class="pill-btn" type="button" data-review-toggle="${index}">${item.done ? '重新打开' : '标为已解决'}</button>
        ${item.nodeId ? `<button class="pill-btn" type="button" data-review-focus="${index}">定位对象</button>` : ''}
      </div></article>`).join('')}</div>`);
  const content = dialog.querySelector('#workflow-content');
  content.querySelectorAll('[data-review-toggle]').forEach(button => {
    const id = items[Number(button.dataset.reviewToggle)].id;
    button.onclick = () => {
      const item = CID === cid && BOARD.id === board.id && BOARD.reviewItems?.find(entry => entry.id === id);
      if (!item) return;
      item.done = !item.done;
      saveDebounced();
      openWorkspaceReview();
    };
  });
  content.querySelectorAll('[data-review-focus]').forEach(button => {
    button.onclick = () => { dialog.close(); focusWorkspaceNode(items[Number(button.dataset.reviewFocus)].nodeId); };
  });
  workflowForm(data => {
    if (CID !== cid || BOARD.id !== board.id) throw new Error('请重新打开当前方案的修改意见');
    const note = data.get('note').trim();
    if (!note) throw new Error('请输入修改意见');
    BOARD.reviewItems ||= [];
    BOARD.reviewItems.unshift({id:studioNodeId(), text:note, nodeId:data.has('link') ? node?.id || '' : '',
      done:false, createdAt:new Date().toISOString()});
    saveDebounced();
    openWorkspaceReview();
  });
}

function openWorkspaceAssetRights(requestedId = '') {
  const assets = BOARD.nodes.filter(node => node.img || node.svg || node.assets?.length);
  if (!assets.length) { toast('先放入待登记的图片、矢量或文件'); return; }
  const node = assets.find(item => item.id === requestedId) ||
    assets.find(item => SELECTED.has(item.id)) || assets[0];
  const record = node.assetRights || {};
  const source = SYS?.inspirations?.find(item => item.insp_id === node.insp_id);
  const dialog = showWorkflowDialog('素材来源与授权', `<form>
    <div class="workspace-meta">本方案已确认授权 ${assets.filter(item => item.assetRights?.status === 'verified').length} / ${assets.length}</div>
    <div class="workflow-grid">
      <label>素材<select class="pill-select" name="asset">
        ${assets.map(item => `<option value="${esc(item.id)}" ${item === node ? 'selected' : ''}>${esc(item.title || item.type)}</option>`).join('')}
      </select></label>
      <label>状态<select class="pill-select" name="status">
        ${[['pending','待核实'],['verified','已确认授权'],['reference','仅供参考']].map(([value,text]) =>
          `<option value="${value}" ${record.status === value ? 'selected' : ''}>${text}</option>`).join('')}
      </select></label>
      <label>来源链接<input class="pill-select" name="source" maxlength="500" value="${esc(record.source ?? source?.url ?? '')}"></label>
      <label>作者或权利方<input class="pill-select" name="author" maxlength="130" value="${esc(record.author || '')}"></label>
      <label>授权范围或凭证<textarea name="license" rows="3" maxlength="800">${esc(record.license || '')}</textarea></label>
    </div>
    <button type="submit" class="pill-btn primary">保存授权记录</button><p class="workflow-error" role="alert"></p>
    </form>`);
  dialog.querySelector('[name=asset]').onchange = event => openWorkspaceAssetRights(event.target.value);
  const cid = CID, boardId = BOARD.id;
  workflowForm(data => {
    const current = CID === cid && BOARD.id === boardId && studioNode(node.id);
    if (!current) throw new Error('画布对象已变更');
    const license = data.get('license').trim();
    if (data.get('status') === 'verified' && !license) throw new Error('请填写授权范围或凭证');
    current.assetRights = {status:data.get('status'), source:data.get('source').trim(),
      author:data.get('author').trim(), license};
    saveDebounced();
    openWorkspaceAssetRights(node.id);
    toast('已保存授权记录');
  });
}

function openWorkspaceVersions() {
  const cid = CID, boardId = BOARD.id;
  const url = '/api/project/canvas-versions?' + new URLSearchParams({cid, board:boardId});
  const dialog = showWorkflowDialog('版本存档', `<form>
    <label>版本名称<input class="pill-select" name="name" maxlength="80" required placeholder="如 结构定稿 R1"></label>
    <button type="submit" class="pill-btn primary">保存当前版本</button><p class="workflow-error"></p>
    </form><div class="workspace-review-list" id="workspace-versions">读取中…</div>`);
  const list = dialog.querySelector('#workspace-versions');
  workflowForm(async data => {
    if (CID !== cid || BOARD.id !== boardId || !(await saveImmediate(true))) throw new Error('当前方案还有未保存的改动');
    await fileboxRequest(url, {method:'POST', headers:{'Content-Type':'application/json'},
      body:JSON.stringify({name:data.get('name'), revision:sharedCanvasRevision})});
    if (list.isConnected && dialog.open) openWorkspaceVersions();
    toast('已保存版本');
  });
  fileboxRequest(url).then(result => {
    if (!list.isConnected) return;
    list.replaceChildren();
    if (!result.versions.length) list.textContent = '还没有存档版本';
    for (const version of result.versions) {
      const row = document.createElement('div');
      row.className = 'workspace-review-entry';
      const label = document.createElement('p');
      label.textContent = version.name + ' · ' + version.created_at;
      const restore = document.createElement('button');
      restore.className = 'pill-btn';
      restore.textContent = '复制为新方案';
      restore.onclick = async () => {
        restore.disabled = true;
        try {
          const result = await fileboxRequest(url + '&id=' + encodeURIComponent(version.id));
          if (CID !== cid || !list.isConnected || !(await saveImmediate()) || CID !== cid) return;
          const copy = result.snapshot;
          copy.id = 'b' + studioNodeId();
          copy.name = version.name + ' · 恢复副本';
          STORE.boards.push(copy);
          STORE.activeBoardId = copy.id;
          dialog.close();
          switchBoard(copy.id);
          if (await saveImmediate()) toast('已复制为新方案');
        } catch (error) { toast(error.message); }
        finally { restore.disabled = false; }
      };
      row.append(label, restore);
      list.append(row);
    }
  }).catch(error => { if (list.isConnected) list.textContent = error.message; });
}


function syncStudioRoute() {
  const url=new URL(location.href), q=url.searchParams;
  if ((q.has('cid') && q.get('cid')!==CID) || (q.has('board') && q.get('board')!==BOARD.id)) {
    for (const key of ['task','reader','file','page','sheet','add_insp']) q.delete(key);
  }
  q.set('cid',CID); q.set('board',BOARD.id);
  history.replaceState(null,'',url);
  if (window.parent!==window && window.parent.rememberStudio) window.parent.rememberStudio(CID,BOARD.id);
}
async function studioReturn() {
  if (COLLABORATOR) return;
  if (CID && (!STORE.boards.length || !await saveImmediate())) return toast('尚未保存成功，请检查连接与冲突草稿后重试');
  if (parent!==window && parent.returnFromStudio) return parent.returnFromStudio(CID,BOARD?.id||'');
  location.assign('/?'+new URLSearchParams({view:'kanban',cid:CID,board:BOARD?.id||''}));
}
async function studioExcel() {
  if (COLLABORATOR) return;
  const result=await apiPost('/api/local/open',{path:'__EXCEL_V3__'});
  toast(result.ok?'已请求打开主表 · 点击参赛进行库的赛事名称返回画布':result.error||'主表打开失败');
}
