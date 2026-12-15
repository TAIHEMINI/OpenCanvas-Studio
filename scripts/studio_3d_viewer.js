/* Minimalist 720° Unrestricted 3D Showcase Card & Hunyuan3D-Style Studio Generator. */

const STUDIO_3D_EXT = /\.(glb|gltf|obj|stl|ply|off|3mf|fbx|blend|dae|wrl|3ds)$/i;
const studio3dLiveCards = new Map();
const studio3dStaticThumbs = new Map();
const STUDIO_3D_MAX_LIVE = 2;

async function studio3dEngine() {
  openMockupEngine ??= import('/studio/mockup3d-engine.js').catch(err => {
    openMockupEngine = null;
    throw err;
  });
  return openMockupEngine;
}

function disposeStale3dCards() {
  for (const [id, entry] of studio3dLiveCards.entries()) {
    if (!entry.el || !entry.el.isConnected) {
      try { entry.ctrl?.dispose(); } catch {}
      studio3dLiveCards.delete(id);
    }
  }
}

async function importStudio3dFile(file, position = null) {
  if (!CID) { toast('请先打开一个项目'); return null; }
  if (!file || !STUDIO_3D_EXT.test(file.name)) {
    toast('支持导入 .glb / .gltf / .obj / .stl / .ply / .3mf / .fbx / .blend / .dae / .wrl');
    return null;
  }
  if (file.size > 200 * 1024 * 1024) {
    toast('单个 3D 模型文件不能超过 200 MB');
    return null;
  }
  toast(`🧊 正在导入 3D 模型「${file.name}」（${(file.size / 1024 / 1024).toFixed(1)} MB）…`);
  try {
    const url = '/api/studio/upload-3d?' + new URLSearchParams({ cid: CID, name: file.name });
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/octet-stream' },
      body: file,
    });
    const res = await response.json().catch(() => ({ ok: false, error: `服务器返回 ${response.status}` }));
    if (!response.ok || !res.ok) {
      toast('3D 导入失败：' + (res.error || `HTTP ${response.status}`));
      return null;
    }
    return spawnModel3dNode(res, position || centerWorldPos());
  } catch (err) {
    toast('3D 导入连接中断：请确认本地中控服务正在运行（' + (err?.message || '网络错误') + '）');
    return null;
  }
}

function spawnModel3dNode(info, pos) {
  const id = addStudioNode({
    type: 'model3d',
    title: (info.name || '3D模型').replace(/\.[^.]+$/, ''),
    modelUrl: info.url,
    modelRel: info.rel,
    vertices: info.vertices || 0,
    faces: info.faces || 0,
    sizeKb: info.size_kb || 0,
    x: Math.round(pos.x - 170),
    y: Math.round(pos.y - 140),
    w: 340,
    angle: 0,
  });
  if (typeof focusWorkspaceNode === 'function') setTimeout(() => focusWorkspaceNode(id, 1), 60);
  toast('🧊 3D 模型已置入画布：直接拖拽即可 720° 无死角旋转，右键可输出四视图');
  return id;
}

// ==============================================================================
// Minimalist 3D Card (Default Live 720° Unrestricted Rotation, Zero Button Clutter)
// ==============================================================================

function renderModel3dCard(node) {
  const stats = node.faces ? `${Number(node.faces).toLocaleString()} 面` : `${node.sizeKb || 0} KB`;
  if (node.modelUrl) {
    queueMicrotask(() => mountCard3dLive(node));
  }
  return `
    <div class="node-note-hdr model3d-min-hdr">
      <div class="node-hdr-left">
        <span class="tone-dot" style="background:#7c3aed"></span>
        <span contenteditable="true" onmousedown="event.stopPropagation()" onblur="editField('${node.id}','title',this.textContent)">${esc(node.title || '3D 模型')}</span>
      </div>
      <div class="model3d-hdr-acts" onmousedown="event.stopPropagation()">
        <button type="button" class="model3d-min-btn" title="展开 720° 全屏影棚与材质调节" onclick="openStudio3dShowcase('${node.id}')">⤢</button>
        <button type="button" class="filebox-conv-pill" style="--fmt-col:#7c3aed" title="转换 3D 格式（GLB / OBJ / STL / PLY）" onclick="openQuickNodeConverter('${node.id}')"><span>GLB</span><b>🔄</b></button>
      </div>
    </div>
    <div class="model3d-stage model3d-live-stage" id="m3d-stage-${node.id}"
      onmousedown="event.stopPropagation()"
      onpointerenter="activateCard3dLive('${node.id}')"
      onpointerdown="activateCard3dLive('${node.id}')"
      ondblclick="event.stopPropagation();openStudio3dShowcase('${node.id}')"
      title="按住左键 720° 无死角自由旋转 · 双击全屏影棚 · 右键输出四视图">
      <div class="model3d-loading">🧊 启动 720° 实时视口…</div>
      <div class="model3d-hover-hint">${esc(stats)} · 拖拽 720° 旋转 · 右键四视图</div>
    </div>`;
}

function demoteCard3dToStatic(id) {
  const entry = studio3dLiveCards.get(id);
  if (!entry) return;
  try {
    const c = entry.el?.querySelector('canvas');
    if (c && c.width > 0) studio3dStaticThumbs.set(entry.url, c.toDataURL('image/png'));
  } catch {}
  try { entry.ctrl?.dispose(); } catch {}
  studio3dLiveCards.delete(id);
  if (entry.el?.isConnected) {
    const thumb = studio3dStaticThumbs.get(entry.url);
    const hint = entry.el.querySelector('.model3d-hover-hint');
    entry.el.replaceChildren();
    if (thumb) {
      const img = document.createElement('img');
      img.src = thumb; img.alt = '3D'; img.style.cssText = 'width:100%;height:100%;object-fit:contain;display:block;';
      entry.el.appendChild(img);
    }
    if (hint) entry.el.appendChild(hint);
  }
}

function activateCard3dLive(id) {
  const node = studioNode(id);
  if (!node?.modelUrl) return;
  if (studio3dLiveCards.has(id)) return;
  mountCard3dLive(node);
}

async function mountCard3dLive(node) {
  disposeStale3dCards();
  const stage = document.getElementById('m3d-stage-' + node.id);
  if (!stage || !node?.modelUrl) return;
  const prev = studio3dLiveCards.get(node.id);
  if (prev && prev.el === stage && prev.url === node.modelUrl) return;
  if (prev) demoteCard3dToStatic(node.id);

  // Enforce max live WebGL contexts (LRU) so browsers never hit WebGL context limits with many 3D cards
  while (studio3dLiveCards.size >= STUDIO_3D_MAX_LIVE) {
    const oldestId = studio3dLiveCards.keys().next().value;
    if (!oldestId) break;
    demoteCard3dToStatic(oldestId);
  }

  const slot = document.createElement('div');
  slot.className = 'model3d-canvas-host';
  const hint = stage.querySelector('.model3d-hover-hint');
  stage.replaceChildren(slot);
  if (hint) stage.appendChild(hint);
  const entry = { el: stage, url: node.modelUrl, ctrl: null };
  studio3dLiveCards.set(node.id, entry);
  try {
    const eng = await studio3dEngine();
    if (!stage.isConnected || studio3dLiveCards.get(node.id) !== entry) return;
    entry.ctrl = await eng.mountInteractiveShowcase(slot, node.modelUrl, {
      yaw: 28, pitch: 18, zoom: 1.0, lightPreset: 'warm', background: '#e9eef5', tint: 'keep', autoSpin: false, captureWheel: false,
    });
  } catch (err) {
    studio3dLiveCards.delete(node.id);
    if (stage.isConnected) {
      // Fallback to shared single-context snapshot renderer so the preview still displays crisply
      try {
        const eng = await studio3dEngine();
        const snap = await eng.renderShowcaseModel(node.modelUrl, { yaw: 28, pitch: 18, background: '#e9eef5', lightPreset: 'warm' }, 440, () => stage.isConnected);
        if (snap && stage.isConnected) {
          const url = snap.toDataURL('image/png');
          studio3dStaticThumbs.set(node.modelUrl, url);
          slot.innerHTML = `<img src="${url}" alt="3D" style="width:100%;height:100%;object-fit:contain;display:block;">`;
          return;
        }
      } catch {}
      slot.innerHTML = `<div class="model3d-loading">预览加载失败：${esc(err.message)}</div>`;
    }
  }
}

// ==============================================================================
// Minimalist Hunyuan3D-Style Studio Modal (Image-to-3D & Text-to-3D)
// ==============================================================================

function openTextTo3dModal() {
  return openHunyuan3dStudio('text', '');
}

function openHunyuan3dStudio(initMode = 'image', prefillNodeId = '') {
  if (!CID) return toast('请先打开一个项目');
  const imgNodes = BOARD.nodes.filter(n => n.type === 'image' && n.img);
  const preNode = prefillNodeId
    ? studioNode(prefillNodeId)
    : imgNodes.find(n => SELECTED.has(n.id)) || null;
  let mode = initMode === 'text' ? 'text' : 'image';
  let pickedNodeId = preNode?.id || '';
  let pickedLocalFile = null;
  let generatedInfo = null;
  let previewCtrl = null;

  const dialog = showWorkflowDialog('🧊 3D 创作台（混元 3D 极简模式）', `
    <div class="hy3d-shell">
      <div class="hy3d-left">
        <div class="hy3d-tabs" role="tablist">
          <button type="button" class="hy3d-tab ${mode === 'image' ? 'active' : ''}" data-hy-mode="image">🖼️ 图生 3D</button>
          <button type="button" class="hy3d-tab ${mode === 'text' ? 'active' : ''}" data-hy-mode="text">💬 文生 3D</button>
        </div>

        <div id="hy-pane-image" style="display:${mode === 'image' ? 'grid' : 'none'};gap:8px;">
          <label class="hy3d-drop" id="hy-drop">
            <input type="file" id="hy-file" accept=".png,.jpg,.jpeg,.webp,.bmp" hidden>
            <img id="hy-img-prev" alt="参考图预览" style="display:none;">
            <div id="hy-drop-empty">
              <b>＋ 点击或拖入参考图</b>
              <small>支持 PNG / JPG / WebP（白底主体效果最佳）</small>
            </div>
          </label>
          ${imgNodes.length ? `
            <div class="hy3d-strip-wrap">
              <small>或点选画布图片：</small>
              <div class="hy3d-strip" id="hy-strip">
                ${imgNodes.slice(0, 12).map(n => `
                  <button type="button" class="hy3d-thumb ${n.id === pickedNodeId ? 'active' : ''}" data-nid="${esc(n.id)}" title="${esc(n.title || '图片')}">
                    <img src="${esc(mediaUrl(n.img))}" alt="">
                  </button>`).join('')}
              </div>
            </div>` : ''}
        </div>

        <div id="hy-pane-text" style="display:${mode === 'text' ? 'grid' : 'none'};gap:8px;">
          <textarea id="hy-prompt" class="clean-ta hy3d-ta" rows="4" placeholder="描述你想生成的 3D 主体造型、比例与风格，例如：国潮胖熊猫盲盒公仔，光滑陶瓷质感，正面站立"></textarea>
          <div class="hy3d-chips">
            <button type="button" data-chip="国潮卡通IP盲盒公仔，圆润Q版造型">🧸 盲盒公仔</button>
            <button type="button" data-chip="传统浮雕印章，方形石雕结构">🪨 浮雕印章</button>
            <button type="button" data-chip="极简高端文创礼盒包装结构">🎁 文创礼盒</button>
            <button type="button" data-chip="釉面陶瓷马克杯，人体工学把手">☕ 陶瓷器皿</button>
            <button type="button" data-chip="圆形金属纪念徽章，精细浮雕纹样">🏅 纪念徽章</button>
          </div>
        </div>

        <div class="hy3d-opts">
          <div class="hy3d-row">
            <span>材质模式</span>
            <div class="hy3d-seg">
              <button type="button" class="active" data-mat="white">白模雕塑</button>
              <button type="button" data-mat="pbr">PBR 纹理</button>
            </div>
          </div>
          <label class="hy3d-select-row">
            <span>生成引擎</span>
            <select id="hy-provider" class="pill-select">
              <option value="parametric_blank">⚡ 本机秒出白模（免等权重，立即可 720° 旋转）</option>
              <option value="local_hunyuan3d">🧊 本机混元 3D-2mini（需启动本地推理服务）</option>
              <option value="cloud_hunyuan3d">☁️ 云端混元 3D / Tripo API</option>
            </select>
          </label>
        </div>

        <div class="hy3d-go-row">
          <button type="button" class="pill-btn spark" id="hy-go" style="flex:1;justify-content:center;min-height:36px;">✨ 立即生成 3D 模型</button>
          <button type="button" class="pill-btn" onclick="openEnginesModal()" title="配置混元 3D 与模型拉取">⚙️</button>
        </div>
        <p class="workflow-error" id="hy-err" role="alert"></p>
      </div>

      <div class="hy3d-right">
        <div class="hy3d-stage" id="hy-stage">
          <div class="hy3d-placeholder">
            <b>720° 无死角实时预览区</b>
            <small>左侧输入图片或描述后点「立即生成」<br>生成结果可直接 720° 拖转检查并置入画布</small>
          </div>
        </div>
        <div class="hy3d-stage-bar" id="hy-bar" style="display:none;">
          <button type="button" class="pill-btn soft" id="hy-wire">线框</button>
          <button type="button" class="pill-btn soft" id="hy-spin">🔄 自动转</button>
          <a class="pill-btn" id="hy-dl" download>↓ GLB</a>
          <button type="button" class="pill-btn primary" id="hy-place" style="margin-left:auto;">📌 置入画布</button>
        </div>
      </div>
    </div>`);

  dialog.classList.add('hy3d-dialog');
  const paneImg = dialog.querySelector('#hy-pane-image');
  const paneTxt = dialog.querySelector('#hy-pane-text');
  const fileIn = dialog.querySelector('#hy-file');
  const prevImg = dialog.querySelector('#hy-img-prev');
  const dropEmpty = dialog.querySelector('#hy-drop-empty');
  const promptEl = dialog.querySelector('#hy-prompt');
  const provSel = dialog.querySelector('#hy-provider');
  const goBtn = dialog.querySelector('#hy-go');
  const errEl = dialog.querySelector('#hy-err');
  const stage = dialog.querySelector('#hy-stage');
  const bar = dialog.querySelector('#hy-bar');
  let wireOn = false, spinOn = false;

  function showPickedPreview() {
    if (pickedLocalFile) {
      prevImg.src = URL.createObjectURL(pickedLocalFile);
      prevImg.style.display = 'block';
      dropEmpty.style.display = 'none';
      return;
    }
    const n = pickedNodeId ? studioNode(pickedNodeId) : null;
    if (n?.img) {
      prevImg.src = mediaUrl(n.img);
      prevImg.style.display = 'block';
      dropEmpty.style.display = 'none';
    } else {
      prevImg.style.display = 'none';
      dropEmpty.style.display = 'grid';
    }
  }
  showPickedPreview();

  dialog.querySelectorAll('[data-hy-mode]').forEach(btn => {
    btn.onclick = () => {
      mode = btn.dataset.hyMode;
      dialog.querySelectorAll('[data-hy-mode]').forEach(b => b.classList.toggle('active', b === btn));
      paneImg.style.display = mode === 'image' ? 'grid' : 'none';
      paneTxt.style.display = mode === 'text' ? 'grid' : 'none';
      errEl.textContent = '';
    };
  });

  dialog.querySelectorAll('.hy3d-seg button').forEach(btn => {
    btn.onclick = () => {
      dialog.querySelectorAll('.hy3d-seg button').forEach(b => b.classList.toggle('active', b === btn));
    };
  });

  dialog.querySelectorAll('[data-chip]').forEach(btn => {
    btn.onclick = () => { promptEl.value = btn.dataset.chip; promptEl.focus(); };
  });

  const dropBox = dialog.querySelector('#hy-drop');
  dropBox.ondragover = e => { e.preventDefault(); dropBox.classList.add('over'); };
  dropBox.ondragleave = () => dropBox.classList.remove('over');
  dropBox.ondrop = e => {
    e.preventDefault(); dropBox.classList.remove('over');
    const f = e.dataTransfer?.files?.[0];
    if (f) { pickedLocalFile = f; pickedNodeId = ''; dialog.querySelectorAll('.hy3d-thumb').forEach(b => b.classList.remove('active')); showPickedPreview(); }
  };
  fileIn.onchange = () => {
    if (fileIn.files[0]) { pickedLocalFile = fileIn.files[0]; pickedNodeId = ''; dialog.querySelectorAll('.hy3d-thumb').forEach(b => b.classList.remove('active')); showPickedPreview(); }
  };
  dialog.querySelectorAll('.hy3d-thumb').forEach(btn => {
    btn.onclick = () => {
      pickedNodeId = btn.dataset.nid;
      pickedLocalFile = null;
      dialog.querySelectorAll('.hy3d-thumb').forEach(b => b.classList.toggle('active', b === btn));
      showPickedPreview();
    };
  });

  dialog.addEventListener('close', () => {
    previewCtrl?.dispose();
    previewCtrl = null;
  }, { once: true });

  goBtn.onclick = async () => {
    errEl.textContent = '';
    goBtn.disabled = true;
    goBtn.textContent = '⏳ 正在生成 3D 模型…';
    try {
      let res;
      if (mode === 'text') {
        const prompt = (promptEl.value || '').trim();
        if (!prompt) throw new Error('请输入 3D 造型描述词');
        res = await apiPost('/api/ai/text-to-3d', { cid: CID, prompt, provider: provSel.value });
      } else {
        let imgRel = '';
        if (pickedLocalFile) {
          const asset = await uploadFileboxAsset(pickedLocalFile, CID);
          imgRel = asset.image;
        } else if (pickedNodeId) {
          imgRel = studioNode(pickedNodeId)?.img || '';
        }
        if (!imgRel) throw new Error('请先上传一张参考图，或在下方点选一张画布图片');
        if (provSel.value === 'parametric_blank') {
          const n = pickedNodeId ? studioNode(pickedNodeId) : null;
          res = await apiPost('/api/ai/text-to-3d', { cid: CID, prompt: n?.title || pickedLocalFile?.name || '文创模型', provider: 'parametric_blank' });
        } else {
          res = await apiPost('/api/ai/image-to-3d', { cid: CID, img: imgRel });
        }
      }
      if (!res.ok) throw new Error(res.error || '3D 生成失败');
      generatedInfo = res;
      previewCtrl?.dispose();
      stage.innerHTML = '<div class="model3d-loading">🧊 正在加载 720° 实时预览…</div>';
      const eng = await studio3dEngine();
      previewCtrl = await eng.mountInteractiveShowcase(stage, res.url, {
        yaw: 28, pitch: 18, zoom: 1.0, lightPreset: 'warm', background: '#e9eef5', tint: 'keep', wireframe: false, autoSpin: true,
      });
      spinOn = true; wireOn = false;
      dialog.querySelector('#hy-spin').classList.add('primary');
      dialog.querySelector('#hy-wire').classList.remove('primary');
      dialog.querySelector('#hy-dl').href = res.url;
      bar.style.display = 'flex';
    } catch (err) {
      errEl.textContent = err.message;
    } finally {
      goBtn.disabled = false;
      goBtn.textContent = '✨ 立即生成 3D 模型';
    }
  };

  dialog.querySelector('#hy-wire').onclick = e => {
    wireOn = !wireOn;
    e.currentTarget.classList.toggle('primary', wireOn);
    previewCtrl?.setOptions({ wireframe: wireOn });
  };
  dialog.querySelector('#hy-spin').onclick = e => {
    spinOn = !spinOn;
    e.currentTarget.classList.toggle('primary', spinOn);
    previewCtrl?.setOptions({ autoSpin: spinOn });
  };
  dialog.querySelector('#hy-place').onclick = () => {
    if (!generatedInfo) return;
    const srcNode = pickedNodeId ? studioNode(pickedNodeId) : null;
    const pos = srcNode ? { x: srcNode.x + (srcNode.w || 300) + 210, y: srcNode.y + 120 } : centerWorldPos();
    dialog.close();
    const id3d = spawnModel3dNode(generatedInfo, pos);
    if (srcNode?.id && id3d) addStudioWire(srcNode.id, id3d, false);
    if (typeof renderProToolboxPane === 'function') renderProToolboxPane();
  };
}

// ==============================================================================
// Fullscreen 720° Studio Modal (Triggered by Double-Click / ⤢ / Right-Click)
// ==============================================================================

function openStudio3dShowcase(nodeId) {
  const node = studioNode(nodeId);
  if (!node?.modelUrl) return;
  const board = BOARD, cid = CID;
  const dialog = showWorkflowDialog('🧊 720° 无死角 3D 影棚 · ' + (node.title || '模型'), `
    <div class="studio3d-modal">
      <div class="studio3d-viewport" id="s3d-vp" title="按住左键 720° 任意翻滚旋转 · 滚轮缩放">
        <div class="model3d-loading">加载 720° 实时影棚…</div>
      </div>
      <div class="workspace-meta" style="display:flex;justify-content:space-between;align-items:center;margin-top:4px;">
        <span>💡 按住左键 720° 无死角球面旋转 · 滚轮缩放</span>
        <b id="s3d-angle-lbl">水平 28° · 翻滚 18° · 100%</b>
      </div>
      <div class="workflow-grid" style="margin-top:6px;">
        <label>灯光影棚 <select id="s3d-light">
          <option value="warm">雕塑暖光（立体层次）</option>
          <option value="soft">柔光白棚（三视图清晰）</option>
          <option value="cool">冷调轮廓（工业/金属）</option>
        </select></label>
        <label>背景底色 <select id="s3d-bg">
          <option value="#e9eef5">影棚浅灰（白模清晰）</option>
          <option value="">透明底（直贴展板）</option>
          <option value="#ffffff">纯白底</option>
          <option value="#111827">暗黑展台</option>
        </select></label>
        <label>材质覆色 <select id="s3d-tint">
          <option value="keep">保留模型原材质</option>
          <option value="#d6dde8">雕塑灰模（检视起伏）</option>
          <option value="#d4af37">鎏金材质</option>
          <option value="#dc2626">中国红漆</option>
          <option value="#10b981">翡翠哑光绿</option>
        </select></label>
      </div>
      <div class="workflow-actions" style="margin-top:10px;">
        <button type="button" class="pill-btn soft" id="s3d-spin">🔄 自动旋转</button>
        <button type="button" class="pill-btn" id="s3d-wire">🕸️ 线框</button>
        <button type="button" class="pill-btn" data-preset="0,0">正</button>
        <button type="button" class="pill-btn" data-preset="90,0">侧</button>
        <button type="button" class="pill-btn" data-preset="180,0">背</button>
        <button type="button" class="pill-btn" data-preset="0,90">顶</button>
        <button type="button" class="pill-btn primary" id="s3d-snap">📷 截当前视角</button>
        <button type="button" class="pill-btn spark" id="s3d-four">📸 输出四视图</button>
      </div>
      <p class="workflow-error" id="s3d-err" role="alert"></p>
    </div>`);

  const vp = dialog.querySelector('#s3d-vp');
  const lightIn = dialog.querySelector('#s3d-light');
  const bgIn = dialog.querySelector('#s3d-bg');
  const tintIn = dialog.querySelector('#s3d-tint');
  const spinBtn = dialog.querySelector('#s3d-spin');
  const wireBtn = dialog.querySelector('#s3d-wire');
  const angleLbl = dialog.querySelector('#s3d-angle-lbl');
  const errEl = dialog.querySelector('#s3d-err');

  let ctrl = null, autoSpin = false, wireframe = false;
  const getOpts = () => ({
    lightPreset: lightIn.value,
    background: bgIn.value,
    tint: tintIn.value,
    shadow: bgIn.value !== '',
    autoSpin,
    wireframe,
  });

  function updateReadout(st) {
    angleLbl.textContent = `水平 ${Math.round(st.yaw)}° · 翻滚 ${Math.round(st.pitch)}° · ${Math.round((st.zoom || 1) * 100)}%`;
  }
  function pushOpts(extra = {}) {
    if (!ctrl) return;
    ctrl.setOptions({ ...getOpts(), ...extra });
    updateReadout(ctrl.getState());
  }

  for (const el of [lightIn, bgIn, tintIn]) el.oninput = () => pushOpts();
  dialog.querySelectorAll('[data-preset]').forEach(btn => {
    btn.onclick = () => {
      autoSpin = false; spinBtn.classList.remove('primary');
      const [y, p] = btn.dataset.preset.split(',').map(Number);
      pushOpts({ yaw: y, pitch: p });
    };
  });
  spinBtn.onclick = () => {
    autoSpin = !autoSpin;
    spinBtn.classList.toggle('primary', autoSpin);
    spinBtn.textContent = autoSpin ? '⏸ 暂停' : '🔄 自动旋转';
    pushOpts();
  };
  wireBtn.onclick = () => {
    wireframe = !wireframe;
    wireBtn.classList.toggle('primary', wireframe);
    pushOpts();
  };

  dialog.addEventListener('close', () => {
    ctrl?.dispose();
    ctrl = null;
  }, { once: true });

  dialog.querySelector('#s3d-snap').onclick = async () => {
    try {
      const eng = await studio3dEngine();
      const st = ctrl ? ctrl.getState() : { yaw: 28, pitch: 18, zoom: 1 };
      const canvas = await eng.renderShowcaseModel(node.modelUrl, { ...getOpts(), yaw: st.yaw, pitch: st.pitch, zoom: st.zoom, quat: st.quat }, 1600, () => true);
      const file = await studioPng(canvas, `${node.title || '3D'}_视角图`);
      dialog.close();
      if (BOARD === board && CID === cid) {
        toast(await placeStudioReference(board.id, { title: `${node.title || '3D'} · 渲染图`, file, stage: '视觉与样机' }));
      }
    } catch (e) { errEl.textContent = e.message; }
  };

  dialog.querySelector('#s3d-four').onclick = async () => {
    const opts = ctrl ? { ...getOpts(), ...ctrl.getState() } : getOpts();
    dialog.close();
    await capture3dFourViews(node.id, opts);
  };

  (async () => {
    try {
      const eng = await studio3dEngine();
      if (!vp.isConnected) return;
      ctrl = await eng.mountInteractiveShowcase(vp, node.modelUrl, { yaw: 28, pitch: 18, zoom: 1, ...getOpts() }, st => {
        if (vp.isConnected) updateReadout(st);
      });
    } catch (e) {
      if (vp.isConnected) errEl.textContent = e.message;
    }
  })();
}

async function capture3dFourViews(nodeId, baseOpts = {}) {
  const node = studioNode(nodeId);
  if (!node?.modelUrl || !CID) return;
  const board = BOARD, cid = CID;
  toast('📸 正在渲染正/侧/背/45°四视图（1400px 透明底）…');
  try {
    const eng = await studio3dEngine();
    const views = [
      ['正视图', 0, 0],
      ['侧视图', 90, 0],
      ['背视图', 180, 0],
      ['45° 透视图', 35, 18],
    ];
    const originX = node.x + (node.w || 340) + 40;
    const originY = node.y;
    for (let i = 0; i < views.length; i++) {
      const [label, yaw, pitch] = views[i];
      const canvas = await eng.renderShowcaseModel(node.modelUrl, {
        lightPreset: baseOpts.lightPreset || 'soft',
        tint: baseOpts.tint || 'keep',
        background: '',
        shadow: false,
        zoom: baseOpts.zoom || 1,
        yaw,
        pitch,
      }, 1400, () => BOARD === board && CID === cid);
      if (!canvas) return;
      const file = await studioPng(canvas, `${node.title || '3D'}_${label}`);
      const asset = await uploadFileboxAsset(file, cid);
      if (BOARD !== board || CID !== cid) return;
      pushHistory();
      BOARD.nodes.push({
        id: studioNodeId(),
        type: 'image',
        img: asset.image,
        originalAsset: asset,
        title: `${node.title || '3D'} · ${label}`,
        badge: '3D标准视图',
        frameless: true,
        cutout: true,
        x: Math.round(originX + (i % 2) * 310),
        y: Math.round(originY + Math.floor(i / 2) * 310),
        w: 290,
        angle: 0,
        z: ++TOP_Z,
      });
    }
    renderAll();
    saveDebounced();
    toast('✅ 已生成 4 张标准三视图并整齐排入画布！');
  } catch (err) {
    toast('四视图渲染失败：' + err.message);
  }
}
