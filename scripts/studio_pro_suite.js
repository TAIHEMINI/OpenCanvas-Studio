/* Pro AI Production Suite, Universal Format Converter, Global Artboard Master, Brand Kit, Tree Layers & PS/AI Hot Reload. */

// ==============================================================================
// 1. AI Deep Creative Planner (Brief -> 3 Directions + 350-word Statement + Prompts)
// ==============================================================================

function gatherProjectBriefText() {
  const parts = [];
  const c = getCurrentContest();
  if (c) {
    parts.push(`赛事名称：${c.title || ''}\n主办方：${c.organizer || ''}\n赛道：${c.category || ''}\n奖金：${c.prize_desc || c.max_prize || ''}\n要求：${c.submit_info || ''}`);
  }
  const briefNotes = BOARD.nodes.filter(n => n.analysisTopic || n.isBriefItem || n.type === 'markdown');
  for (const n of briefNotes.slice(0, 12)) {
    const txt = (n.text || n.note || '').trim();
    if (txt) parts.push(`【${n.title || n.analysisTopic || '资料'}】\n${txt.slice(0, 900)}`);
  }
  return parts.join('\n\n').slice(0, 5800);
}

function openAiPlannerModal() {
  if (!CID) return toast('请先打开一个项目');
  const c = getCurrentContest();
  const brief = gatherProjectBriefText();
  const dialog = showWorkflowDialog('🧠 本地 AI 深度策划引擎', `
    <form id="ai-plan-form">
      <label>项目主题<input name="title" value="${esc(c?.title || BOARD.name)}" required></label>
      <label>策划目标<input name="goal" value="产出3套差异化高奖率参赛方向、350字专业设计说明与主KV生图提示词"></label>
      <label>已自动汇总简章与分析资料（可补充修改）<textarea name="brief" rows="5">${esc(brief)}</textarea></label>
      <div class="workflow-actions">
        <button type="submit" class="pill-btn spark" id="ai-plan-go">⚡ 启动本地强模型深度策划</button>
        <button type="button" class="pill-btn" onclick="openEnginesModal()">⚙ 切换/查看模型</button>
      </div>
      <p class="workflow-error" role="alert"></p>
    </form>
    <div id="ai-plan-out" style="margin-top:12px;"></div>`);

  const form = dialog.querySelector('#ai-plan-form');
  const out = dialog.querySelector('#ai-plan-out');
  const errEl = form.querySelector('.workflow-error');
  const btn = dialog.querySelector('#ai-plan-go');

  form.onsubmit = async e => {
    e.preventDefault();
    errEl.textContent = '';
    btn.disabled = true;
    btn.textContent = '⏳ 正在深度推理策划（约 10–30 秒）…';
    try {
      const fd = new FormData(form);
      const res = await apiPost('/api/ai/plan', {
        title: fd.get('title'),
        goal: fd.get('goal'),
        brief: fd.get('brief'),
      });
      if (!res.ok) throw new Error(res.error || '策划生成失败');
      const plan = res.plan || {};
      const dirs = Array.isArray(plan.directions) ? plan.directions : [];
      out.innerHTML = `
        <div class="workspace-meta">生成引擎：<b>${esc(res.engine || 'Ollama')}</b></div>
        ${dirs.map((d, i) => `
          <article class="workspace-review-entry">
            <b>方向 ${i + 1}：${esc(d.name || '创意方向')}</b>
            <p>${esc(d.positioning || '')}<br><small>视觉母题：${esc(d.visual_motif || '')} ｜ 避坑：${esc(d.pitfall || '')}</small></p>
            <div style="display:flex;gap:5px;align-items:center;margin:6px 0;">
              ${(d.palette || []).slice(0, 5).map(hex => `<span style="display:inline-block;width:22px;height:22px;border-radius:6px;background:${esc(hex)};border:1px solid var(--border);" title="${esc(hex)}"></span>`).join('')}
              <button type="button" class="pill-btn soft" data-apply-dir="${i}">＋ 放进画布（方向卡 + 5色卡）</button>
            </div>
          </article>`).join('')}
        ${plan.design_statement ? `
          <article class="workspace-review-entry">
            <b>📝 专业设计说明（${plan.design_statement.length} 字）</b>
            <textarea class="clean-ta" id="ai-stmt-ta" rows="5" style="border:1px solid var(--border);border-radius:8px;padding:7px;margin-top:5px;">${esc(plan.design_statement)}</textarea>
            <div class="workflow-actions" style="margin-top:6px;">
              <button type="button" class="pill-btn primary" id="ai-stmt-place">放进画布文字卡</button>
              <button type="button" class="pill-btn" id="ai-stmt-copy">复制文案</button>
            </div>
          </article>` : ''}
        ${(plan.image_prompt_zh || plan.image_prompt_en) ? `
          <article class="workspace-review-entry">
            <b>✨ 主 KV 生图提示词</b>
            <p>${esc(plan.image_prompt_zh || '')}</p>
            <p><small>${esc(plan.image_prompt_en || '')}</small></p>
            <button type="button" class="pill-btn soft" id="ai-prompt-place">＋ 生成 AI 提示词卡</button>
          </article>` : ''}`;

      out.querySelectorAll('[data-apply-dir]').forEach(b => {
        b.onclick = () => {
          const d = dirs[Number(b.dataset.applyDir)];
          const p = centerWorldPos();
          addStudioNode({
            type: 'note', color: '#2563eb', x: Math.round(p.x - 160), y: Math.round(p.y - 90), w: 320,
            title: `💡 方向：${d.name || '创意方案'}`,
            text: `【差异定位】${d.positioning || ''}\n【视觉母题】${d.visual_motif || ''}\n【避坑红线】${d.pitfall || ''}`,
          });
          if (Array.isArray(d.palette) && d.palette.length) {
            const hexes = d.palette.filter(h => /^#[0-9a-f]{6}$/i.test(h)).slice(0, 5);
            if (hexes.length) addPaletteCard(hexes, `${d.name || '方向'} · 配色`, { x: p.x + 190, y: p.y - 90 });
          }
          toast('已将方向卡与配色卡放进画布');
        };
      });
      const stmtPlace = out.querySelector('#ai-stmt-place');
      if (stmtPlace) stmtPlace.onclick = () => {
        const txt = out.querySelector('#ai-stmt-ta').value;
        const p = centerWorldPos();
        addStudioNode({ type: 'markdown', title: '📝 参赛设计说明（AI深度生成）', text: txt, x: Math.round(p.x - 180), y: Math.round(p.y - 100), w: 380, color: '#059669' });
        toast('已放入设计说明卡');
      };
      const stmtCopy = out.querySelector('#ai-stmt-copy');
      if (stmtCopy) stmtCopy.onclick = () => copyStudioText(out.querySelector('#ai-stmt-ta').value).then(() => toast('已复制设计说明'));
      const prPlace = out.querySelector('#ai-prompt-place');
      if (prPlace) prPlace.onclick = () => {
        const p = centerWorldPos();
        addStudioNode({
          type: 'prompt', title: '✨ 主 KV 生图提示词', color: '#7c3aed',
          prompt: [plan.image_prompt_zh, plan.image_prompt_en].filter(Boolean).join('\n\n'),
          negative: '文字, 水印, 模糊, 畸形手指, 杂乱背景, text, watermark, blurry',
          params: '--ar 16:9 --stylize 250',
          x: Math.round(p.x - 160), y: Math.round(p.y - 80), w: 340,
        });
        toast('已生成 AI 提示词卡');
      };
    } catch (err) {
      errEl.textContent = err.message;
    } finally {
      btn.disabled = false;
      btn.textContent = '⚡ 启动本地强模型深度策划';
    }
  };
}

// ==============================================================================
// 2. AI Image Production Tools (4x Upscale / Brush Inpaint / Lineart / Polish / Vision / 2D->3D)
// ==============================================================================

function openAiImageTools(nodeId) {
  const node = studioNode(nodeId);
  if (!node?.img) return toast('请先选中一张图片');
  const dialog = showWorkflowDialog('✨ AI 图像制作与格式工具 · ' + (node.title || '图片'), `
    <div class="workflow-grid">
      <button type="button" class="pill-btn primary" data-ait="up2">✨ 2x 超清锐化放大</button>
      <button type="button" class="pill-btn primary" data-ait="up4">🚀 4x 印刷级超清放大</button>
      <button type="button" class="pill-btn soft" data-ait="hqcut">✂️ 发丝级高精抠图（去白边+投影）</button>
      <button type="button" class="pill-btn soft" data-ait="inpaint">🧹 笔刷局部消除 / 去水印</button>
      <button type="button" class="pill-btn soft" data-ait="lines">✏️ 一键提取手绘线稿</button>
      <button type="button" class="pill-btn soft" data-ait="depth">🗺️ 一键生成深度图（Depth Map）</button>
      <button type="button" class="pill-btn soft" data-ait="polish">🪄 抠图去白边 + 接触投影</button>
      <button type="button" class="pill-btn soft" data-ait="vision">👁️ 本地 AI 看图拆解反推</button>
      <button type="button" class="pill-btn" data-ait="to3d">🧊 2D 图转 3D 模型（混元3D）</button>
      <button type="button" class="pill-btn" data-ait="convert">🔄 格式转换（CMYK/PSD/TIFF/PPTX…）</button>
      ${COLLABORATOR ? '' : '<button type="button" class="pill-btn" data-ait="external">🎨 用本机 PS/软件打开并监听热更新</button>'}
    </div>
    <p id="ait-status" class="workspace-meta" style="margin-top:10px;"></p>
    <p class="workflow-error" id="ait-err" role="alert"></p>`);

  const statusEl = dialog.querySelector('#ait-status');
  const errEl = dialog.querySelector('#ait-err');

  async function runAndPlace(url, payload, titleSuffix, badge) {
    errEl.textContent = '';
    statusEl.textContent = '⏳ 正在本地 GPU/CPU 处理中…';
    try {
      const res = await apiPost(url, { cid: CID, img: node.img, ...payload });
      if (!res.ok) throw new Error(res.error || '处理失败');
      dialog.close();
      addStudioNode({
        type: 'image', img: res.rel, title: `${node.title || '图片'} · ${titleSuffix}`,
        badge: badge || res.engine || titleSuffix, frameless: true, cutout: true,
        x: Math.round(node.x + (node.w || 280) + 32), y: node.y, w: node.w || 280, angle: 0,
      });
      toast(`✅ ${titleSuffix}完成（${res.width}×${res.height} · ${res.engine || ''}）`);
    } catch (e) {
      statusEl.textContent = '';
      errEl.textContent = e.message;
    }
  }

  dialog.querySelectorAll('[data-ait]').forEach(btn => {
    btn.onclick = async () => {
      const act = btn.dataset.ait;
      if (act === 'up2') return runAndPlace('/api/ai/upscale', { scale: 2 }, '2x超清', '2x超清');
      if (act === 'up4') return runAndPlace('/api/ai/upscale', { scale: 4 }, '4x印刷超清', '4x超清');
      if (act === 'hqcut') return runAndPlace('/api/ai/hq-cutout', { model: 'isnet-general-use', defringe: 1, shadow: true }, '发丝高精抠图', '发丝高精抠图');
      if (act === 'lines') return runAndPlace('/api/ai/extract-lines', { transparent: true }, '线稿过程稿', '手绘线稿');
      if (act === 'depth') return runAndPlace('/api/ai/depth-map', { colorize: false }, '深度图', '深度图');
      if (act === 'polish') return runAndPlace('/api/ai/cutout-polish', { defringe: 1, shadow: true }, '去白边精修', '精修抠图');
      if (act === 'inpaint') { dialog.close(); return openInpaintModal(nodeId); }
      if (act === 'convert') { dialog.close(); return openUniversalConverterModal(nodeId); }
      if (act === 'external') {
        try {
          const r = await apiPost('/api/studio/open-external', { rel: node.img });
          if (!r.ok) throw new Error(r.error);
          startExternalHotReload();
          dialog.close();
          toast(`🎨 已用本机软件打开 ${r.opened}，保存后画布将自动热更新！`);
        } catch (e) { errEl.textContent = e.message; }
        return;
      }
      if (act === 'vision') {
        errEl.textContent = '';
        statusEl.textContent = '👁️ 正在调用视觉模型拆解构图与配色…';
        try {
          const res = await apiPost('/api/ai/vision-analyze', { img: node.img });
          if (!res.ok) throw new Error(res.error);
          const a = res.analysis || {};
          dialog.close();
          const newId = addStudioNode({
            type: 'note', color: '#7c3aed',
            title: `👁️ 视觉拆解 · ${(node.title || '参考图').slice(0, 14)}`,
            text: `【风格】${a.style || ''}\n【构图动线】${a.composition || ''}\n【配色逻辑】${a.color_logic || ''}\n【材质工艺】${a.craft_material || ''}\n【复用公式】${a.reusable_formula || ''}\n【中文反推】${a.prompt_zh || ''}\n【EN Prompt】${a.prompt_en || ''}`,
            x: Math.round(node.x + (node.w || 280) + 36), y: node.y, w: 340,
          });
          addStudioWire(node.id, newId, false);
          toast(`✅ 视觉拆解完成（${res.engine}）`);
        } catch (e) { statusEl.textContent = ''; errEl.textContent = e.message; }
        return;
      }
      if (act === 'to3d') {
        errEl.textContent = '';
        statusEl.textContent = '🧊 正在调用 3D 生成引擎（约 15–60 秒）…';
        try {
          const res = await apiPost('/api/ai/image-to-3d', { cid: CID, img: node.img });
          if (!res.ok) throw new Error(res.error);
          dialog.close();
          const id3d = spawnModel3dNode(res, { x: node.x + (node.w || 280) + 200, y: node.y + 120 });
          if (id3d) addStudioWire(node.id, id3d, false);
        } catch (e) { statusEl.textContent = ''; errEl.textContent = e.message; }
      }
    };
  });
}

function openInpaintModal(nodeId) {
  const node = studioNode(nodeId);
  if (!node?.img) return;
  const dialog = showWorkflowDialog('🧹 笔刷局部消除 / 去水印 · ' + (node.title || '图片'), `
    <div class="brush-controls">
      <label>笔刷大小 <input type="range" id="inp-size" min="8" max="90" value="28"></label>
      <button type="button" class="pill-btn" id="inp-clear">清空涂抹</button>
      <button type="button" class="pill-btn primary" id="inp-go">✨ 立即消除并生成新图</button>
    </div>
    <p class="workspace-meta">用红色画笔涂抹需要消除的水印、废字或杂物，松手后点「立即消除」。</p>
    <div style="position:relative;display:grid;place-items:center;background:var(--sub);border-radius:8px;overflow:hidden;">
      <canvas id="inp-view" style="max-width:100%;max-height:56dvh;cursor:crosshair;touch-action:none;"></canvas>
    </div>
    <p class="workflow-error" id="inp-err" role="alert"></p>`);

  const view = dialog.querySelector('#inp-view');
  const vctx = view.getContext('2d');
  const maskCanvas = document.createElement('canvas');
  const mctx = maskCanvas.getContext('2d');
  const sizeIn = dialog.querySelector('#inp-size');
  const errEl = dialog.querySelector('#inp-err');
  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.src = studioImageUrl(node.img);
  img.onload = () => {
    const s = Math.min(1, 1400 / Math.max(img.naturalWidth, img.naturalHeight));
    view.width = maskCanvas.width = Math.max(1, Math.round(img.naturalWidth * s));
    view.height = maskCanvas.height = Math.max(1, Math.round(img.naturalHeight * s));
    redraw();
  };
  function redraw() {
    vctx.clearRect(0, 0, view.width, view.height);
    vctx.drawImage(img, 0, 0, view.width, view.height);
    vctx.save(); vctx.globalAlpha = 0.55; vctx.drawImage(maskCanvas, 0, 0); vctx.restore();
  }
  let drawing = false;
  const pt = e => {
    const r = view.getBoundingClientRect();
    return [(e.clientX - r.left) * view.width / r.width, (e.clientY - r.top) * view.height / r.height];
  };
  view.onpointerdown = e => {
    drawing = true; view.setPointerCapture(e.pointerId);
    const [x, y] = pt(e);
    mctx.fillStyle = mctx.strokeStyle = '#ef4444';
    mctx.lineWidth = Number(sizeIn.value) * (view.width / Math.max(1, view.getBoundingClientRect().width));
    mctx.lineCap = 'round'; mctx.beginPath(); mctx.moveTo(x, y); mctx.lineTo(x + 0.1, y); mctx.stroke();
    redraw();
  };
  view.onpointermove = e => {
    if (!drawing) return;
    const [x, y] = pt(e);
    mctx.lineTo(x, y); mctx.stroke();
    redraw();
  };
  view.onpointerup = view.onpointercancel = () => { drawing = false; };
  dialog.querySelector('#inp-clear').onclick = () => { mctx.clearRect(0, 0, maskCanvas.width, maskCanvas.height); redraw(); };
  dialog.querySelector('#inp-go').onclick = async () => {
    const btn = dialog.querySelector('#inp-go');
    btn.disabled = true; errEl.textContent = '';
    try {
      const res = await apiPost('/api/ai/inpaint', { cid: CID, img: node.img, mask: maskCanvas.toDataURL('image/png') });
      if (!res.ok) throw new Error(res.error);
      dialog.close();
      addStudioNode({
        type: 'image', img: res.rel, title: `${node.title || '图片'} · 消除修复`,
        badge: res.engine || '局部消除', frameless: true,
        x: Math.round(node.x + (node.w || 280) + 32), y: node.y, w: node.w || 280, angle: 0,
      });
      toast('✅ 局部消除完成并已放进画布');
    } catch (e) { errEl.textContent = e.message; }
    finally { btn.disabled = false; }
  };
}

// ==============================================================================
// 3. Universal Office / Design / 3D Format Converter Modal
// ==============================================================================

async function studioConvertFileRequest({ cid = CID, file = null, blob = null, name = 'file', src_rel = '', target_fmt = 'pdf', save_to_project = true, options = {} }) {
  try {
    if (file || blob) {
      const f = file || blob;
      const qs = new URLSearchParams({
        cid: cid || '',
        name: name || f.name || 'file',
        target_fmt,
        save_to_project: save_to_project ? '1' : '0',
        dpi: String(options.dpi || 300),
        max_mb: String(options.max_mb || 0),
        text_to_path: options.text_to_path ? '1' : '0',
      });
      const response = await fetch('/api/studio/convert?' + qs.toString(), {
        method: 'POST',
        headers: { 'Content-Type': 'application/octet-stream' },
        body: f,
      });
      const data = await response.json().catch(() => ({ ok: false, error: `服务器返回 ${response.status}` }));
      if (!response.ok || !data.ok) throw new Error(data.error || `转换失败 (${response.status})`);
      return data;
    }
    const res = await apiPost('/api/studio/convert', { cid, name, src_rel, target_fmt, save_to_project, options });
    if (!res.ok) throw new Error(res.error || '转换失败');
    return res;
  } catch (err) {
    if (String(err?.message || '').toLowerCase().includes('failed to fetch')) {
      throw new Error('与本地中控连接中断（请确认服务已启动，或文件未超过 200 MB）');
    }
    throw err;
  }
}

function openUniversalConverterModal(prefillNodeId = '') {
  const preNode = prefillNodeId ? studioNode(prefillNodeId) : null;
  const dialog = showWorkflowDialog('🔄 全格式万能转换中心（办公 / PS / AI / 矢量 / 3D）', `
    <form id="conv-form">
      ${preNode?.img
        ? `<p>当前已选画布素材：<b>${esc(preNode.title || preNode.img)}</b>（也可另选本地文件覆盖）</p>`
        : '<p>支持图片（PNG/JPG/WebP/TIFF/BMP）、PSD、AI/EPS/SVG/PDF、Office（DOCX/XLSX/PPTX）及 3D（OBJ/STL/FBX → GLB）。</p>'}
      <div class="workflow-grid">
        <label>选择本地文件<input type="file" name="file" accept=".png,.jpg,.jpeg,.webp,.avif,.tif,.tiff,.bmp,.psd,.psb,.ai,.eps,.svg,.pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.obj,.stl,.ply,.glb,.gltf,.fbx,.blend"></label>
        <label>目标输出格式<select name="target_fmt">
          <optgroup label="光栅与印刷图片">
            <option value="png">PNG（无损透明）</option>
            <option value="jpg">JPG（RGB 网申控体积）</option>
            <option value="cmyk_jpg">CMYK JPG（印刷防偏色）</option>
            <option value="webp">WebP（超轻网页图）</option>
            <option value="cmyk_tiff">CMYK TIFF（300DPI 印厂母图）</option>
            <option value="psd">PSD（Photoshop 分层格式）</option>
          </optgroup>
          <optgroup label="矢量与印前（AI / SVG / PDF）">
            <option value="pdf">PDF（通用文档/印前）</option>
            <option value="svg">SVG（可编辑矢量）</option>
            <option value="eps">EPS（Illustrator 矢量）</option>
          </optgroup>
          <optgroup label="办公与 3D">
            <option value="pptx">PPTX（PDF/图片转 16:9 演示稿）</option>
            <option value="docx">DOCX（PDF/PPTX 转可编辑 Word）</option>
            <option value="glb">GLB（3D 模型转网页标准格式）</option>
          </optgroup>
        </select></label>
        <label>输出 DPI<input type="number" name="dpi" value="300" min="72" max="600"></label>
        <label>体积上限 MB（0=不限）<input type="number" name="max_mb" value="0" min="0" max="100" step="0.5"></label>
        <label class="workflow-check"><input type="checkbox" name="text_to_path"> 矢量导出时文字转曲（需 Inkscape）</label>
        <label class="workflow-check"><input type="checkbox" name="save_to_project" checked> 同步归档到本项目成品目录</label>
      </div>
      <div class="workflow-actions">
        <button type="button" class="pill-btn spark" id="conv-place">📌 转换并放入画布</button>
        <button type="submit" class="pill-btn primary" id="conv-go">📥 转换并导出下载</button>
      </div>
      <p class="workflow-error" role="alert"></p>
      <div id="conv-res" class="workspace-meta"></div>
    </form>`);

  const form = dialog.querySelector('#conv-form');
  const errEl = form.querySelector('.workflow-error');
  const resBox = form.querySelector('#conv-res');
  let lastConvRes = null;
  async function execUniversalConvert(placeMode) {
    errEl.textContent = ''; resBox.textContent = '⏳ 正在转换…';
    const fd = new FormData(form);
    const file = fd.get('file');
    const hasFile = file && file.size > 0;
    if (!hasFile && !preNode?.img) { errEl.textContent = '请先选择待转换的文件'; resBox.textContent = ''; return; }
    try {
      const res = await studioConvertFileRequest({
        cid: CID,
        file: hasFile ? file : null,
        name: hasFile ? file.name : ((preNode.title || 'asset') + '.png'),
        src_rel: hasFile ? '' : preNode.img,
        target_fmt: fd.get('target_fmt'),
        save_to_project: placeMode || fd.has('save_to_project'),
        options: { dpi: Number(fd.get('dpi') || 300), max_mb: Number(fd.get('max_mb') || 0), text_to_path: fd.has('text_to_path') },
      });
      lastConvRes = res;
      if (placeMode) {
        dialog.close();
        await placeConvertedResultToCanvas(res, preNode);
      } else {
        resBox.innerHTML = `✅ 转换成功：<a href="${esc(res.download_url)}" download>${esc(res.filename)}</a>（${res.size_kb} KB${res.saved_rel ? ' · 已归档' : ''}） <button type="button" class="pill-btn soft" id="conv-res-place" style="margin-left:6px;">📌 放入画布</button>`;
        resBox.querySelector('#conv-res-place').onclick = async () => { dialog.close(); await placeConvertedResultToCanvas(lastConvRes, preNode); };
        const a = document.createElement('a'); a.href = res.download_url; a.download = res.filename; a.click();
      }
    } catch (err) {
      resBox.textContent = ''; errEl.textContent = err.message;
    }
  }
  form.onsubmit = e => { e.preventDefault(); execUniversalConvert(false); };
  const placeBtn = dialog.querySelector('#conv-place');
  if (placeBtn) placeBtn.onclick = () => execUniversalConvert(true);
}

// ==============================================================================
// 4. Global Artboard Master Page (1-Click Sync Across All P01..P12 Artboards!)
// ==============================================================================

function openMasterPageModal() {
  const boards = studioArtboards();
  if (!boards.length) return toast('当前画布还没有展板，请先创建展板或套用 12 页模板');
  const dialog = showWorkflowDialog('🎛️ 展板全局母版（一键同步全套 ' + boards.length + ' 页）', `
    <form id="master-form">
      <div class="workflow-grid">
        <label>统一展板底色<select name="bgKey">
          <option value="">保持各自不变</option>
          <option value="white">纯白极简 (#ffffff)</option>
          <option value="paper">宣纸暖米 (#faf6ee)</option>
          <option value="slate">冷灰科技 (#f1f5f9)</option>
          <option value="dark">暗夜黑金 (#0f172a)</option>
        </select></label>
        <label>统一大标题文字色<input type="color" name="titleColor" value="#172033"></label>
        <label class="workflow-check"><input type="checkbox" name="applyTitleColor"> 应用统一标题色到全部展板大字</label>
        <label>统一页脚文字（留空不改）<input name="footerText" placeholder="如：2026 参赛作品 · 原创版权所有"></label>
      </div>
      <div class="workflow-actions">
        <button type="submit" class="pill-btn primary">⚡ 一键同步到全部 ${boards.length} 张展板</button>
      </div>
    </form>`);

  dialog.querySelector('#master-form').onsubmit = e => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const bgKey = fd.get('bgKey');
    const applyTitleColor = fd.has('applyTitleColor');
    const titleColor = fd.get('titleColor');
    const footerText = String(fd.get('footerText') || '').trim();
    pushHistory();
    let touched = 0;
    for (const ab of boards) {
      if (ab.locked) continue;
      if (bgKey) { ab.bgKey = bgKey; touched++; }
      const inside = getNodesInsideContainer(ab);
      if (applyTitleColor) {
        for (const n of inside) {
          if (n.type === 'heading' && !n.locked && Number(n.fontSize || 24) >= 24) n.color = titleColor;
        }
      }
      if (footerText) {
        const bottomText = inside.find(n => n.type === 'heading' && !n.locked && n.y > ab.y + ab.h * 0.84 && n.id !== ab.storyPageLabel);
        if (bottomText) bottomText.text = footerText;
        else {
          BOARD.nodes.push({
            id: studioNodeId(), type: 'heading', text: footerText,
            x: Math.round(ab.x + ab.w * 0.046), y: Math.round(ab.y + ab.h * 0.91),
            w: Math.round(ab.w * 0.78), fontSize: Math.max(12, Math.round(Math.min(ab.w, ab.h) * 0.017)),
            fontWeight: '500', fontFamily: 'system-ui', color: bgKey === 'dark' ? '#94a3b8' : '#526179', z: ++TOP_Z,
          });
        }
      }
    }
    dialog.close();
    renderAll(); saveDebounced();
    toast(`✅ 全局母版已同步应用到 ${boards.length} 张展板`);
  };
}

// ==============================================================================
// 5. Batch 4-Piece Merch Mockup Generator (1 Hero Artwork -> 4 Merch Shots!)
// ==============================================================================

async function openBatchMockupModal() {
  const sources = BOARD.nodes.filter(n => (n.type === 'image' && n.img) || n.type === 'artboard');
  if (!CID || !sources.length) return toast('请先上传设计图或创建展板');
  const labels = typeof studioDisambiguatedLabels === 'function' ? studioDisambiguatedLabels(sources) : null;
  const dialog = showWorkflowDialog('🎁 一键批量套全套周边样机', `
    <form id="batch-mk-form">
      <label>选择主视觉图稿或展板
        <select name="source">${sources.map((n, i) => `<option value="${i}" ${SELECTED.has(n.id) ? 'selected' : ''}>${esc(labels?.get(n.id) || n.title || '图稿')}</option>`).join('')}</select>
      </label>
      <p>自动将所选图稿一键套用到 4 件高频参赛文创周边（纯棉 T 恤、日光帆布袋、釉面陶瓷杯、咖啡自立袋），并以 2×2 矩阵排入画布。</p>
      <button type="submit" class="pill-btn spark" id="batch-mk-go">🚀 一键生成 4 件套周边样机</button>
      <p class="workflow-error" role="alert"></p>
    </form>`);

  dialog.querySelector('#batch-mk-form').onsubmit = async e => {
    e.preventDefault();
    const btn = dialog.querySelector('#batch-mk-go');
    const errEl = dialog.querySelector('.workflow-error');
    btn.disabled = true; btn.textContent = '⏳ 正在批量渲染 4 件套…';
    try {
      const node = sources[Number(new FormData(e.target).get('source'))];
      const img = node.img ? await studioLoadImage(studioImageUrl(node.img)) : await studioArtboardImage(node, Math.min(1, 1400 / Math.max(node.w, node.h)), false, 'canvas');
      const keys = ['cotton', 'linen', 'glaze', 'kraft'];
      const p = centerWorldPos();
      const board = BOARD, cid = CID;
      for (let i = 0; i < keys.length; i++) {
        const preset = STUDIO_MOCKUPS[keys[i]];
        const scene = await studioPhotoScene(preset, img, { fit: 'contain', zoom: 0.92, dx: 0, dy: 0, ink: 0.95, white: true });
        const file = await studioPng(scene, `${preset.label}_${node.title || '周边'}`);
        const asset = await uploadFileboxAsset(file, cid);
        if (BOARD !== board || CID !== cid) return;
        pushHistory();
        BOARD.nodes.push({
          id: studioNodeId(), type: 'image', img: asset.image, originalAsset: asset,
          title: `${preset.label} · ${node.title || '主图'}`, badge: '批量周边样机',
          frameless: true, x: Math.round(p.x - 320 + (i % 2) * 330), y: Math.round(p.y - 260 + Math.floor(i / 2) * 330),
          w: 310, angle: 0, z: ++TOP_Z,
        });
      }
      dialog.close(); renderAll(); saveDebounced();
      toast('✅ 4 件套文创周边样机已排入画布！');
    } catch (err) { errEl.textContent = err.message; }
    finally { btn.disabled = false; btn.textContent = '🚀 一键生成 4 件套周边样机'; }
  };
}

// ==============================================================================
// 6. Cross-Platform AI & CLI Engines Config Modal (Windows RTX + macOS M4 Ready!)
// ==============================================================================

const STUDIO_MODEL_CATALOG = [
  { group: '🧠 2026 最新最强策划与多模态主力（原生支持看图+策划）', items: [
    { id: 'qwen3.5:9b', size: '5.8 GB', hw: ['3060 6G ✓', 'M4 16G 必装'], desc: '2026 最新 Qwen3.5 9B，原生图文多模态 + 中文策划逻辑最强甜点' },
    { id: 'qwen3:14b', size: '9.3 GB', hw: ['M4 16G 满血'], desc: 'Mac M4 16G 统一内存重装中文策划与多文档长链推理' },
    { id: 'deepseek-r1:8b', size: '4.9 GB', hw: ['3060 6G ✓', 'M4 16G ✓'], desc: '深度思维链推理，擅长复杂竞赛评分拆解与策略推导' },
    { id: 'deepseek-r1:14b', size: '9.0 GB', hw: ['M4 16G 满血'], desc: '14B 满血深度推理，商业全案定位与提案大纲必备' },
    { id: 'gemma3:12b', size: '8.1 GB', hw: ['M4 16G ✓'], desc: 'Google 12B 原生图文多模态 + 极强创意文案与英文润色' },
  ]},
  { group: '🔓 最新无审核 / 去审查创意解放（Abliterated · 零拒答不降智）', items: [
    { id: 'huihui_ai/qwen3.5-abliterated', size: '5.8 GB', hw: ['3060 6G ✓', 'M4 16G 必装', '🔓 无审核'], desc: '最新 Qwen3.5 消融去审查版，中文极强、零道德说教且不降智' },
    { id: 'huihui_ai/deepseek-r1-abliterated:14b', size: '9.0 GB', hw: ['M4 16G 满血', '🔓 无审核'], desc: 'DeepSeek-R1 14B 去审查推理版，先锋/暗黑/潮玩创意零拦截' },
    { id: 'huihui_ai/deepseek-r1-abliterated:8b', size: '4.9 GB', hw: ['3060 6G ✓', 'M4 16G ✓', '🔓 无审核'], desc: 'DeepSeek-R1 8B 去审查版，本机 3060 6G 流畅跑深度脑暴' },
    { id: 'dolphin-llama3:8b', size: '4.7 GB', hw: ['3060 6G ✓', 'M4 16G ✓', '🔓 无审核'], desc: '经典无审核模型，反推英文 Midjourney / 即梦 Prompt 极佳' },
  ]},
  { group: '👁️ 专精看图拆解 / 视觉多模态（拖图反推构图与 Prompt）', items: [
    { id: 'qwen2.5vl:7b', size: '6.0 GB', hw: ['3060 6G ✓', 'M4 16G ✓'], desc: '中文看图拆解王牌，精准分析获奖图构图、配色与材质工艺' },
    { id: 'minicpm-v:8b', size: '5.5 GB', hw: ['3060 6G ✓', 'M4 16G ✓'], desc: '面壁开源高精 OCR + 画面细节识别极强' },
    { id: 'llama3.2-vision:11b', size: '7.9 GB', hw: ['M4 16G ✓'], desc: '海外设计风格分析与英文提示词反推极佳' },
  ]},
];

async function openEnginesModal() {
  const dialog = showWorkflowDialog('⚙️ AI 模型与跨平台引擎中心（RTX 3060 / Mac M4 16G）', '<p>正在检测本机硬件、Ollama 模型与外部引擎…</p>');
  dialog.classList.add('hy3d-dialog');
  const body = dialog.querySelector('#workflow-content');
  try {
    const res = await fetch('/api/studio/engines').then(r => r.json());
    if (!res.ok) throw new Error(res.error || '读取失败');
    const hw = res.hardware || {}, ol = res.ollama || {}, cap = res.capabilities || {}, cfg = res.config || {};
    const installedNames = new Set((ol.models || []).map(m => m.name));
    const chip = (ok, label) => `<span style="padding:2px 8px;border-radius:99px;font-size:11px;font-weight:700;background:${ok ? 'var(--green-soft)' : 'var(--sub)'};color:${ok ? 'var(--green)' : 'var(--text-muted)'};border:1px solid var(--border);">${ok ? '✓ ' : '○ '}${label}</span>`;
    body.innerHTML = `
      <div class="workspace-meta">本机环境：<b>${esc(hw.os)} (${esc(hw.arch)})</b> · GPU：<b>${esc(hw.gpu)}${hw.vram_mb ? ` (${Math.round(hw.vram_mb / 1024)} GB)` : ''}</b></div>
      <div style="display:flex;flex-wrap:wrap;gap:5px;margin:8px 0;">
        ${chip(ol.online, `Ollama ${ol.online ? '在线' : '离线'}`)}
        ${chip(cap.pptx_export, 'PPTX 提案')}
        ${chip(cap.docx_export, 'DOCX 申报')}
        ${chip(cap.psd_layered_export, '分层 PSD')}
        ${chip(cap.trimesh_3d, '720° 3D 展台')}
        ${chip(cap.opencv_ai, '超清/去水印/线稿')}
        ${chip(cap.hunyuan3d_local, '混元 3D 本地')}
        ${chip(!!cap.inkscape, 'Inkscape 转曲')}
        ${chip(!!cap.libreoffice, 'LibreOffice')}
        ${chip(!!cap.blender, 'Blender 渲染')}
      </div>
      <div style="background:var(--sub);padding:8px 10px;border-radius:8px;margin-bottom:10px;font-size:12px;">
        <b>已安装本机 Ollama 模型（${(ol.models || []).length} 个，存 D 盘 / Mac 本地）</b>：${(ol.models || []).map(m => `${esc(m.name)} (${m.size_gb}G)`).join('、') || '无'}
        <div style="display:flex;gap:6px;margin-top:7px;">
          <input class="clean-in" id="eng-custom-pull" placeholder="输入任意模型名或 hf.co/... 直接拉取（如 qwen3:14b）" style="flex:1;">
          <button type="button" class="pill-btn primary" id="eng-custom-go">⬇ 拉取自定义模型</button>
        </div>
      </div>

      <details open class="eng-catalog-wrap">
        <summary style="font-weight:800;font-size:12.5px;cursor:pointer;margin-bottom:6px;">📦 精选模型一键拉取库（适配 3060 6G & Mac mini M4 16G，含无审核）</summary>
        ${STUDIO_MODEL_CATALOG.map(grp => `
          <div style="margin:8px 0 4px;font-size:12px;font-weight:700;color:var(--text-dim);">${grp.group}</div>
          <div class="eng-model-grid">
            ${grp.items.map(it => {
              const has = installedNames.has(it.id);
              return `<div class="eng-model-card">
                <div class="eng-model-top">
                  <b title="${esc(it.id)}">${esc(it.id.replace(/^hf\.co\/[^/]+\//, ''))}</b>
                  <small>${esc(it.size)}</small>
                </div>
                <div class="eng-tags">${it.hw.map(t => `<span class="eng-tag ${t.includes('无审核') ? 'uncensored' : t.includes('M4') ? 'm4' : ''}">${esc(t)}</span>`).join('')}</div>
                <p>${esc(it.desc)}</p>
                <div class="eng-model-acts">
                  <button type="button" class="pill-btn ${has ? 'soft' : 'primary'}" data-pull="${esc(it.id)}">${has ? '✓ 已装（重拉）' : '⬇ 一键拉取'}</button>
                  <button type="button" class="pill-btn" data-copy-cmd="ollama pull ${esc(it.id)}" title="复制终端命令（关闭代理 TUN 后运行更稳）">📋 命令</button>
                </div>
              </div>`;
            }).join('')}
          </div>`).join('')}
        <div style="margin:10px 0 4px;font-size:12px;font-weight:700;color:var(--text-dim);">🧊 本地 3D 生成 & 视觉精修引擎（放 D:\DesignStudio_Engines 或 Mac ~/DesignStudio_Engines）</div>
        <div class="eng-model-grid">
          <div class="eng-model-card">
            <div class="eng-model-top"><b>Hunyuan3D-2mini (0.6B)</b><small>~3.5 GB</small></div>
            <div class="eng-tags"><span class="eng-tag">3060 6G ✓</span><span class="eng-tag m4">M4 16G 满血</span></div>
            <p>腾讯官方轻量 3D，支持图生/文生高精度白模，端口 8081 自动对接</p>
            <div class="eng-model-acts"><button type="button" class="pill-btn" data-copy-cmd="git clone https://github.com/Tencent-Hunyuan/Hunyuan3D-2.git">📋 克隆命令</button></div>
          </div>
          <div class="eng-model-card">
            <div class="eng-model-top"><b>Hunyuan3D-2 / 2.1 (含 PBR 贴图)</b><small>~11 GB</small></div>
            <div class="eng-tags"><span class="eng-tag m4">M4 16G 满血</span></div>
            <p>M4 16G 统一内存可跑完整白模 + 高清 PBR 材质贴图生成</p>
            <div class="eng-model-acts"><button type="button" class="pill-btn" data-copy-cmd="huggingface-cli download tencent/Hunyuan3D-2mini --local-dir D:\\DesignStudio_Engines\\hunyuan3d">📋 下载命令</button></div>
          </div>
          <div class="eng-model-card">
            <div class="eng-model-top"><b>TripoSR + Real-ESRGAN / LaMa</b><small>~1.2 GB</small></div>
            <div class="eng-tags"><span class="eng-tag">3060 6G 秒出</span><span class="eng-tag m4">M4 16G 秒出</span></div>
            <p>10 秒极速图生 3D + 4x 放大 + 笔刷去水印 ONNX 轻量套件</p>
            <div class="eng-model-acts"><button type="button" class="pill-btn" data-copy-cmd="git clone https://github.com/VAST-AI-Research/TripoSR.git">📋 克隆命令</button></div>
          </div>
        </div>
      </details>

      <details style="margin-top:10px;">
        <summary style="font-weight:700;font-size:12.5px;cursor:pointer;">🔧 高级接口与云端 API 配置（Ollama / 混元 3D / DeepSeek / Tripo）</summary>
        <form id="eng-form" style="margin-top:8px;">
          <div class="workflow-grid">
            <label>Ollama 地址<input name="ollama_url" value="${esc(cfg.ollama_url || 'http://127.0.0.1:11434')}"></label>
            <label>主策划模型（留空自动选最强）<input name="planner_model" value="${esc(cfg.planner_model || '')}" placeholder="当前自动：${esc(ol.active_planner || 'qwen3:8b')}"></label>
            <label>看图视觉模型（留空自动选）<input name="vision_model" value="${esc(cfg.vision_model || '')}" placeholder="当前自动：${esc(ol.active_vision || 'qwen2.5vl:7b')}"></label>
            <label>外部引擎根目录（迁 Mac 改 ~/DesignStudio_Engines）<input name="engines_dir" value="${esc(cfg.engines_dir || '')}"></label>
            <label>云端 LLM 接口（可选 OpenAI 兼容）<input name="cloud_llm_base" value="${esc(cfg.cloud_llm_base || '')}" placeholder="https://api.deepseek.com/v1"></label>
            <label>云端 LLM 模型<input name="cloud_llm_model" value="${esc(cfg.cloud_llm_model || '')}" placeholder="deepseek-chat / gemini-2.5-flash"></label>
            <label>云端 LLM Key（留空不改）<input type="password" name="cloud_llm_key" placeholder="${cfg.cloud_llm_key ? '已保存（留空保留）' : 'sk-...'}"></label>
            <label>3D 生成引擎<select name="model3d_provider">
              <option value="local_hunyuan3d" ${cfg.model3d_provider === 'local_hunyuan3d' ? 'selected' : ''}>本地 混元 3D-2mini 服务</option>
              <option value="local_triposr" ${cfg.model3d_provider === 'local_triposr' ? 'selected' : ''}>本地 TripoSR 服务</option>
              <option value="cloud_hunyuan3d" ${cfg.model3d_provider === 'cloud_hunyuan3d' ? 'selected' : ''}>云端 混元 3D API</option>
              <option value="cloud_tripo" ${cfg.model3d_provider === 'cloud_tripo' ? 'selected' : ''}>云端 Tripo3D API</option>
            </select></label>
            <label>3D 推理接口地址<input name="model3d_endpoint" value="${esc(cfg.model3d_endpoint || 'http://127.0.0.1:8081')}"></label>
            <label>云端 3D API Key（留空不改）<input type="password" name="model3d_api_key" placeholder="${cfg.model3d_api_key ? '已保存（留空保留）' : ''}"></label>
          </div>
          <button type="submit" class="pill-btn primary">💾 保存引擎配置</button>
          <p class="workflow-error" role="alert"></p>
        </form>
      </details>`;

    async function triggerPull(m, btn) {
      if (!m) return toast('请输入要拉取的模型名');
      if (btn) { btn.disabled = true; btn.textContent = '⏳ 拉取中…'; }
      const r = await apiPost('/api/studio/engines', { action: 'pull_ollama', model: m });
      toast(r.ok ? `✅ 已启动后台下载 ${m}（存 D 盘 / 本地），完成后刷新即可使用` : (r.error || '拉取失败'));
      if (btn) { btn.disabled = false; btn.textContent = '✓ 已触发拉取'; }
    }
    body.querySelectorAll('[data-pull]').forEach(btn => {
      btn.onclick = () => triggerPull(btn.dataset.pull, btn);
    });
    body.querySelector('#eng-custom-go').onclick = () => {
      const val = (body.querySelector('#eng-custom-pull').value || '').trim();
      triggerPull(val, body.querySelector('#eng-custom-go'));
    };
    body.querySelectorAll('[data-copy-cmd]').forEach(btn => {
      btn.onclick = () => copyStudioText(btn.dataset.copyCmd).then(() => toast('📋 已复制终端下载命令'));
    });
    body.querySelector('#eng-form').onsubmit = async e => {
      e.preventDefault();
      const data = Object.fromEntries(new FormData(e.target).entries());
      if (!data.cloud_llm_key) delete data.cloud_llm_key;
      if (!data.model3d_api_key) delete data.model3d_api_key;
      const r = await apiPost('/api/studio/engines', data);
      if (r.ok) { dialog.close(); toast('✅ 跨平台引擎配置已保存'); }
      else body.querySelector('.workflow-error').textContent = r.error || '保存失败';
    };
  } catch (err) {
    body.innerHTML = `<p class="workflow-error">${esc(err.message)}</p>`;
  }
}

// ==============================================================================
// 7. Brand Kit Pane & Hierarchical Tree Layer Panel
// ==============================================================================

function renderBrandKitPane() {
  const pane = document.getElementById('dpane-brand');
  if (!pane) return;
  const kit = (STORE.brandKit ||= {
    colors: ['#DB0A17', '#10B981', '#F59E0B', '#FAF6EE', '#172033'],
    primaryFont: '思源黑体',
    bodyFont: '阿里巴巴普惠体',
    logoImg: '',
  });
  const imgNodes = BOARD.nodes.filter(n => n.type === 'image' && n.img);
  pane.innerHTML = `
    <div style="display:grid;gap:10px;padding:10px;">
      <div>
        <b style="font-size:12px;">🎨 本项目锁定 5 色卡</b>
        <div style="display:flex;gap:6px;margin-top:6px;">
          ${kit.colors.map((c, i) => `<input type="color" value="${esc(c)}" data-bk-col="${i}" style="flex:1;height:36px;border:1px solid var(--border);border-radius:7px;cursor:pointer;">`).join('')}
        </div>
        <div class="workflow-actions" style="margin-top:6px;">
          <button type="button" class="pill-btn soft" id="bk-spawn-pal">＋ 置入画布色卡</button>
          <button type="button" class="pill-btn" id="bk-apply-master">应用到全局母版</button>
        </div>
      </div>
      <div class="workflow-grid" style="grid-template-columns:1fr 1fr;">
        <label style="font-size:11.5px;">主标授权字体<input class="clean-in" id="bk-pf" value="${esc(kit.primaryFont || '')}"></label>
        <label style="font-size:11.5px;">正文授权字体<input class="clean-in" id="bk-bf" value="${esc(kit.bodyFont || '')}"></label>
      </div>
      <div>
        <b style="font-size:12px;">🏷️ 官方 Logo / 标志资产</b>
        <select class="pill-select" id="bk-logo" style="width:100%;margin-top:5px;">
          <option value="">（从画布图片指定官方 Logo）</option>
          ${imgNodes.map(n => `<option value="${esc(n.img)}" ${kit.logoImg === n.img ? 'selected' : ''}>${esc(n.title || '图片')}</option>`).join('')}
        </select>
        ${kit.logoImg ? `<button type="button" class="pill-btn primary" id="bk-stamp-logo" style="margin-top:6px;width:100%;">⚡ 一键盖章到全部展板左上角</button>` : ''}
      </div>
    </div>`;

  pane.querySelectorAll('[data-bk-col]').forEach(inp => {
    inp.onchange = () => { kit.colors[Number(inp.dataset.bkCol)] = inp.value; saveDebounced(); };
  });
  pane.querySelector('#bk-pf').onchange = e => { kit.primaryFont = e.target.value; saveDebounced(); };
  pane.querySelector('#bk-bf').onchange = e => { kit.bodyFont = e.target.value; saveDebounced(); };
  pane.querySelector('#bk-logo').onchange = e => { kit.logoImg = e.target.value; saveDebounced(); renderBrandKitPane(); };
  pane.querySelector('#bk-spawn-pal').onclick = () => addPaletteCard([...kit.colors], '品牌规范 5 色卡', centerWorldPos());
  pane.querySelector('#bk-apply-master').onclick = () => openMasterPageModal();
  const stampBtn = pane.querySelector('#bk-stamp-logo');
  if (stampBtn) stampBtn.onclick = () => {
    const abs = studioArtboards();
    if (!abs.length) return toast('请先创建展板');
    pushHistory();
    for (const ab of abs) {
      if (ab.locked) continue;
      BOARD.nodes.push({
        id: studioNodeId(), type: 'image', img: kit.logoImg, title: '官方 Logo', badge: '品牌母版',
        frameless: true, cutout: true, x: Math.round(ab.x + ab.w * 0.045), y: Math.round(ab.y + ab.h * 0.045),
        w: Math.round(ab.w * 0.11), angle: 0, z: ++TOP_Z,
      });
    }
    renderAll(); saveDebounced();
    toast(`✅ 已将官方 Logo 批量盖章到 ${abs.length} 张展板`);
  };
}

function toggleNodeHidden(id) {
  const n = studioNode(id);
  if (!n) return;
  pushHistory();
  n.hidden = !n.hidden;
  renderAll(); saveDebounced();
}

function nudgeNodeZ(id, delta) {
  const n = studioNode(id);
  if (!n || isContainer(n)) return;
  pushHistory();
  n.z = Math.max(2, (Number(n.z) || 5) + delta);
  TOP_Z = Math.max(TOP_Z, n.z);
  renderAll(); saveDebounced();
}

// ==============================================================================
// 8. External PS/AI Watchdog Hot-Reload Polling
// ==============================================================================

let externalWatchTimer = null;
let externalWatchSince = Date.now() / 1000;

function startExternalHotReload() {
  if (externalWatchTimer) return;
  externalWatchSince = Date.now() / 1000 - 1;
  externalWatchTimer = setInterval(async () => {
    if (!CID || document.hidden) return;
    try {
      const res = await fetch('/api/studio/file-updates?since=' + encodeURIComponent(externalWatchSince)).then(r => r.json());
      if (!res.ok) return;
      externalWatchSince = res.now || Date.now() / 1000;
      const changed = Object.keys(res.changes || {});
      if (!changed.length) return;
      let hit = 0;
      for (const rel of changed) {
        for (const n of BOARD.nodes) {
          if (n.img && n.img.split('?')[0] === rel) {
            n.img = rel + '?t=' + Date.now();
            hit++;
          }
        }
      }
      if (hit) {
        renderAll();
        toast(`🔄 检测到外部 PS/AI 保存，已热更新 ${hit} 处画布画面！`);
      }
    } catch {}
  }, 3200);
}

// ==============================================================================
// 9. Dedicated Canvas Toolbox Panel (Every Tool is Independent & Standalone!)
// ==============================================================================

function renderProToolboxPane() {
  const pane = document.getElementById('dpane-tools');
  if (!pane) return;
  const models3d = BOARD.nodes.filter(n => n.type === 'model3d' && n.modelUrl);

  pane.innerHTML = `
    <div class="toolbox-wrap">
      <section class="toolbox-sec" style="background:linear-gradient(135deg,color-mix(in srgb, var(--accent) 8%, var(--surface-solid)), var(--surface-solid));border-color:color-mix(in srgb, var(--accent) 28%, var(--border));">
        <div class="toolbox-hdr"><b>🤖 AI 创作团队（纤维拆解）</b><small>策划·美术·评委·落画布</small></div>
        <button type="button" class="pill-btn spark" onclick="openAiCreativeTeamModal()" style="width:100%;justify-content:center;min-height:34px;">🚀 启动多角色自主协作造素材</button>
      </section>

      <section class="toolbox-sec">
        <div class="toolbox-hdr"><b>✨ AI 图像独立工具</b><small>可传新图或选画布图</small></div>
        <div class="toolbox-grid">
          <button type="button" class="pill-btn primary" data-tool="upscale">🚀 4x / 2x 放大</button>
          <button type="button" class="pill-btn soft" data-tool="hqcut">✂️ 发丝高精抠图</button>
          <button type="button" class="pill-btn soft" data-tool="inpaint">🧹 笔刷去水印</button>
          <button type="button" class="pill-btn soft" data-tool="lines">✏️ 提取手绘线稿</button>
          <button type="button" class="pill-btn soft" data-tool="depth">🗺️ 生成深度图</button>
          <button type="button" class="pill-btn soft" data-tool="polish">🪄 去白边加投影</button>
          <button type="button" class="pill-btn" data-tool="vision">👁️ AI 看图拆解</button>
          <button type="button" class="pill-btn" data-tool="svg">✒️ 图像转 SVG</button>
        </div>
      </section>

      <section class="toolbox-sec">
        <div class="toolbox-hdr"><b>🧊 3D 创作与 720° 展台</b><small>默认 720° 无死角旋转</small></div>
        <div class="toolbox-grid">
          <button type="button" class="pill-btn primary" id="tb-3d-upload">＋ 导入 3D 模型</button>
          <button type="button" class="pill-btn spark" onclick="openHunyuan3dStudio('text')">💬 文生 3D</button>
          <button type="button" class="pill-btn soft" onclick="openHunyuan3dStudio('image')">🖼️ 图生 3D</button>
          <button type="button" class="pill-btn soft" id="tb-3d-demo">🎁 示例 3D 模型</button>
        </div>
        ${models3d.length ? `<div class="studio-pane-list" style="margin-top:4px;">${models3d.map(m => `
          <button type="button" class="pill-btn" style="width:100%;justify-content:flex-start;" onclick="focusWorkspaceNode('${m.id}',1)">🧊 ${esc(m.title || '3D模型')}</button>`).join('')}</div>` : '<small style="color:var(--text-muted);font-size:11px;">支持拖入 .glb/.obj/.stl/.fbx/.blend（≤200MB）· 右键输出四视图</small>'}
      </section>

      <section class="toolbox-sec">
        <div class="toolbox-hdr"><b>🔄 独立全格式转换</b><small>办公 / PS / AI / 3D</small></div>
        <form id="tb-conv-form" style="display:grid;gap:6px;">
          <input type="file" name="file" style="font-size:11px;max-width:100%;" accept=".png,.jpg,.jpeg,.webp,.avif,.tif,.tiff,.bmp,.psd,.psb,.ai,.eps,.svg,.pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.obj,.stl,.ply,.glb,.gltf,.fbx,.blend">
          <div style="display:grid;grid-template-columns:1fr 66px;gap:5px;">
            <select class="pill-select" name="target_fmt">
              <option value="pdf">转 PDF（通用/印前）</option>
              <option value="pptx">转 PPTX（16:9 演示稿）</option>
              <option value="docx">转 DOCX（可编辑 Word）</option>
              <option value="psd">转 PSD（Photoshop 分层）</option>
              <option value="svg">转 SVG（矢量可编辑）</option>
              <option value="eps">转 EPS（Illustrator）</option>
              <option value="png">转 PNG（透明高清）</option>
              <option value="jpg">转 JPG（RGB 压缩）</option>
              <option value="cmyk_jpg">转 CMYK JPG（印刷）</option>
              <option value="cmyk_tiff">转 CMYK TIFF（300DPI）</option>
              <option value="webp">转 WebP（轻量图）</option>
              <option value="glb">转 GLB（3D 网页标准）</option>
              <option value="obj">转 OBJ（通用 3D）</option>
              <option value="stl">转 STL（3D 打印）</option>
            </select>
            <input class="clean-in" type="number" name="dpi" value="300" title="DPI">
          </div>
          <div style="display:flex;gap:5px;align-items:center;flex-wrap:wrap;">
            <label style="font-size:11px;display:flex;align-items:center;gap:4px;"><input type="checkbox" name="text_to_path"> 矢量转曲</label>
            <button type="button" class="pill-btn soft" id="tb-conv-place" style="margin-left:auto;">📌 转并放画布</button>
            <button type="submit" class="pill-btn primary">📥 转换下载</button>
          </div>
          <div id="tb-conv-msg" class="workspace-meta"></div>
        </form>
      </section>

      <section class="toolbox-sec">
        <div class="toolbox-hdr"><b>📦 办公与专业一键输出</b></div>
        <div class="toolbox-grid">
          <button type="button" class="pill-btn soft" onclick="openExportModal();setTimeout(()=>pickExportFmt('pptx'),40)">📊 导出 PPTX</button>
          <button type="button" class="pill-btn soft" onclick="openExportModal();setTimeout(()=>pickExportFmt('docx'),40)">📝 导出 DOCX</button>
          <button type="button" class="pill-btn soft" onclick="openExportModal();setTimeout(()=>pickExportFmt('psd'),40)">🎨 导出分层 PSD</button>
          <button type="button" class="pill-btn spark" onclick="openAiPlannerModal()">🧠 AI 深度策划</button>
          <button type="button" class="pill-btn" onclick="openMasterPageModal()">🎛️ 全局母版</button>
          <button type="button" class="pill-btn" onclick="openBatchMockupModal()">🎁 批量 4 周边</button>
        </div>
      </section>
    </div>`;

  pane.querySelectorAll('[data-tool]').forEach(btn => {
    btn.onclick = () => openStandaloneAiTool(btn.dataset.tool);
  });

  pane.querySelector('#tb-3d-upload').onclick = () => triggerStudio3dUpload();
  pane.querySelector('#tb-3d-demo').onclick = () => spawnDemo3dShowcase();

  const cForm = pane.querySelector('#tb-conv-form');
  const cMsg = pane.querySelector('#tb-conv-msg');
  async function runTbConv(place) {
    const fd = new FormData(cForm);
    const file = fd.get('file');
    if (!file || !file.size) {
      cMsg.textContent = '⚠️ 请先点上方「选择文件」选一个要转换的本地文件（或直接点画布卡片右上角 🔄 图标）';
      return;
    }
    cMsg.textContent = '⏳ 正在转换…';
    try {
      const res = await studioConvertFileRequest({
        cid: CID, file, name: file.name, target_fmt: fd.get('target_fmt'), save_to_project: true,
        options: { dpi: Number(fd.get('dpi') || 300), text_to_path: fd.has('text_to_path') },
      });
      cMsg.innerHTML = `✅ <a href="${esc(res.download_url)}" download>${esc(res.filename)}</a> (${res.size_kb} KB)`;
      if (place) await placeConvertedResultToCanvas(res, null);
      else { const a = document.createElement('a'); a.href = res.download_url; a.download = res.filename; a.click(); }
    } catch (err) { cMsg.textContent = '❌ ' + err.message; }
  }
  cForm.onsubmit = e => { e.preventDefault(); runTbConv(false); };
  pane.querySelector('#tb-conv-place').onclick = () => runTbConv(true);
}

function openStandaloneAiTool(toolKey) {
  if (!CID) return toast('请先打开一个项目');
  if (toolKey === 'to3d') return openHunyuan3dStudio('image', '');
  if (toolKey === 'svg') {
    const sel = Array.from(SELECTED).map(id => studioNode(id)).find(n => n?.type === 'image' && n.img);
    return openSvgModels(sel?.id || '');
  }
  const meta = {
    upscale: { title: '🚀 AI 超清无损放大（独立工具）', desc: '将模糊图、AI 出图一键无损放大至 2x / 4x 印刷级分辨率。' },
    hqcut:   { title: '✂️ 发丝级高精抠图（独立工具）', desc: '本地高精度人像/产品主体抠图，自动去白边并可选加接触投影。' },
    inpaint: { title: '🧹 笔刷局部消除 / 去水印（独立工具）', desc: '上传任意新图或选择画布图，用红画笔涂抹即可智能补全背景。' },
    lines:   { title: '✏️ 一键提取手绘线稿（独立工具）', desc: '从成品图提取干净线稿，用于创作过程证明页或二次上色。' },
    depth:   { title: '🗺️ 一键生成深度图 Depth Map（独立工具）', desc: '生成前后景深层次图，可直接用于 ControlNet / 3D 浮雕控制。' },
    polish:  { title: '🪄 抠图去白边 + 接触投影（独立工具）', desc: '针对已抠好的透明 PNG 消除 1–2px 边缘白边并加真实落地投影。' },
    vision:  { title: '👁️ 本地 AI 看图拆解（独立工具）', desc: '本地多模态模型拆解构图、配色、材质工艺并反推中英生图 Prompt。' },
    to3d:    { title: '🧊 2D 图片转 3D 模型（独立工具）', desc: '单张 IP / 产品图生成可 360° 旋转的 3D 模型卡片。' },
  }[toolKey];
  if (!meta) return;

  const imgNodes = BOARD.nodes.filter(n => n.type === 'image' && n.img);
  const selImg = imgNodes.find(n => SELECTED.has(n.id)) || null;
  const labels = typeof studioDisambiguatedLabels === 'function' ? studioDisambiguatedLabels(imgNodes) : null;

  let extraFields = '';
  if (toolKey === 'upscale') {
    extraFields = `<label>放大倍数<select name="scale"><option value="4">4x 印刷级无损超清（300DPI）</option><option value="2">2x 极速锐化放大</option></select></label>`;
  } else if (toolKey === 'hqcut') {
    extraFields = `<label>抠图精度<select name="model"><option value="isnet-general-use">发丝 / 精细物体 (ISNet)</option><option value="u2net">经典通用 (U2Net)</option></select></label>
      <label class="workflow-check"><input type="checkbox" name="shadow" checked> 自动添加落地接触投影与去白边</label>`;
  } else if (toolKey === 'lines') {
    extraFields = `<label class="workflow-check"><input type="checkbox" name="transparent" checked> 输出透明底线稿（不勾则白底黑线）</label>`;
  } else if (toolKey === 'depth') {
    extraFields = `<label class="workflow-check"><input type="checkbox" name="colorize"> 伪彩热力深度图（不勾则标准灰度深度图）</label>`;
  } else if (toolKey === 'polish') {
    extraFields = `<label>去白边像素<input type="number" name="defringe" value="1" min="0" max="4"></label>
      <label class="workflow-check"><input type="checkbox" name="shadow" checked> 添加真实接触投影</label>`;
  }

  const dialog = showWorkflowDialog(meta.title, `
    <form id="st-ai-form">
      <p class="workspace-meta" style="margin-bottom:8px;">${meta.desc}</p>
      <div class="workflow-grid">
        <label>方式 1：上传 / 拖入任意本地图片
          <input type="file" name="local_file" id="st-ai-file" accept=".png,.jpg,.jpeg,.webp,.bmp,.tif,.tiff,.gif">
        </label>
        <label>方式 2：或直接选用画布中的图片
          <select name="canvas_node" id="st-ai-node">
            <option value="">（不选画布图，使用左侧本地上传）</option>
            ${imgNodes.map(n => `<option value="${esc(n.id)}" ${n === selImg ? 'selected' : ''}>${esc(labels?.get(n.id) || n.title || '画布图片')}</option>`).join('')}
          </select>
        </label>
        ${extraFields}
      </div>
      <div id="st-ai-preview" style="margin:8px 0;display:none;align-items:center;gap:10px;padding:7px 9px;background:var(--sub);border-radius:8px;">
        <img id="st-ai-thumb" style="width:54px;height:54px;object-fit:contain;border-radius:6px;background:#fff;border:1px solid var(--border);" alt="预览">
        <small id="st-ai-info" style="color:var(--text-dim);"></small>
      </div>
      <div class="workflow-actions" style="margin-top:10px;">
        <button type="submit" class="pill-btn spark" id="st-ai-place">${toolKey === 'inpaint' ? '🖌️ 进入画笔涂抹消除' : '📌 立即执行并放入画布'}</button>
        ${['upscale', 'hqcut', 'lines', 'depth', 'polish'].includes(toolKey) ? '<button type="button" class="pill-btn primary" id="st-ai-dl">📥 执行并直接下载</button>' : ''}
      </div>
      <p id="st-ai-status" class="workspace-meta" style="margin-top:6px;"></p>
      <p class="workflow-error" id="st-ai-err" role="alert"></p>
      <div id="st-ai-out" style="margin-top:8px;"></div>
    </form>`);

  const form = dialog.querySelector('#st-ai-form');
  const fileIn = dialog.querySelector('#st-ai-file');
  const nodeSel = dialog.querySelector('#st-ai-node');
  const prevBox = dialog.querySelector('#st-ai-preview');
  const prevImg = dialog.querySelector('#st-ai-thumb');
  const prevInfo = dialog.querySelector('#st-ai-info');
  const statusEl = dialog.querySelector('#st-ai-status');
  const errEl = dialog.querySelector('#st-ai-err');
  const outEl = dialog.querySelector('#st-ai-out');

  function refreshPreview() {
    const f = fileIn.files[0];
    if (f) {
      prevImg.src = URL.createObjectURL(f);
      prevInfo.textContent = `本地新图：${f.name} (${Math.round(f.size / 1024)} KB)`;
      prevBox.style.display = 'flex';
      return;
    }
    const n = nodeSel.value ? studioNode(nodeSel.value) : null;
    if (n?.img) {
      prevImg.src = mediaUrl(n.img);
      prevInfo.textContent = `画布图片：${n.title || '图片'}`;
      prevBox.style.display = 'flex';
    } else {
      prevBox.style.display = 'none';
    }
  }
  fileIn.onchange = refreshPreview;
  nodeSel.onchange = refreshPreview;
  refreshPreview();

  async function resolveInputImage() {
    const f = fileIn.files[0];
    if (f) {
      statusEl.textContent = '⏳ 正在上传本地图片…';
      const asset = await uploadFileboxAsset(f, CID);
      return { imgRel: asset.image, title: f.name.replace(/\.[^.]+$/, ''), sourceNode: null };
    }
    const n = nodeSel.value ? studioNode(nodeSel.value) : null;
    if (n?.img) return { imgRel: n.img, title: n.title || '图片', sourceNode: n };
    throw new Error('请先上传一张本地图片，或在下拉框中选择一张画布图片');
  }

  async function runStandalone(downloadOnly) {
    errEl.textContent = ''; outEl.innerHTML = '';
    const placeBtn = dialog.querySelector('#st-ai-place');
    const dlBtn = dialog.querySelector('#st-ai-dl');
    placeBtn.disabled = true; if (dlBtn) dlBtn.disabled = true;
    try {
      const fd = new FormData(form);
      const { imgRel, title, sourceNode } = await resolveInputImage();
      if (toolKey === 'inpaint') {
        let targetId = sourceNode?.id;
        if (!targetId) {
          const p = centerWorldPos();
          targetId = addStudioNode({ type: 'image', img: imgRel, title, frameless: true, x: Math.round(p.x - 140), y: Math.round(p.y - 120), w: 280, angle: 0 });
        }
        dialog.close();
        return openInpaintModal(targetId);
      }
      statusEl.textContent = '⏳ 正在本地 GPU/CPU 处理中…';
      const pos = sourceNode ? { x: Math.round(sourceNode.x + (sourceNode.w || 280) + 34), y: sourceNode.y } : centerWorldPos();

      if (toolKey === 'vision') {
        const res = await apiPost('/api/ai/vision-analyze', { img: imgRel });
        if (!res.ok) throw new Error(res.error);
        const a = res.analysis || {};
        const newId = addStudioNode({
          type: 'note', color: '#7c3aed', title: `👁️ 视觉拆解 · ${title.slice(0, 14)}`,
          text: `【风格】${a.style || ''}\n【构图动线】${a.composition || ''}\n【配色逻辑】${a.color_logic || ''}\n【材质工艺】${a.craft_material || ''}\n【复用公式】${a.reusable_formula || ''}\n【中文提示词】${a.prompt_zh || ''}\n【EN Prompt】${a.prompt_en || ''}`,
          x: pos.x, y: pos.y, w: 340,
        });
        if (sourceNode?.id) addStudioWire(sourceNode.id, newId, false);
        dialog.close();
        toast(`✅ AI 看图拆解完成（${res.engine || '本地视觉'}）`);
        return;
      }
      if (toolKey === 'to3d') {
        const res = await apiPost('/api/ai/image-to-3d', { cid: CID, img: imgRel });
        if (!res.ok) throw new Error(res.error);
        dialog.close();
        const id3d = spawnModel3dNode(res, { x: pos.x + 160, y: pos.y + 100 });
        if (sourceNode?.id && id3d) addStudioWire(sourceNode.id, id3d, false);
        renderProToolboxPane();
        return;
      }

      const routeMap = {
        upscale: ['/api/ai/upscale', { scale: Number(fd.get('scale') || 4) }, `${fd.get('scale') || 4}x超清`],
        hqcut:   ['/api/ai/hq-cutout', { model: fd.get('model') || 'isnet-general-use', defringe: 1, shadow: fd.has('shadow') }, '发丝高精抠图'],
        lines:   ['/api/ai/extract-lines', { transparent: fd.has('transparent') }, '手绘线稿'],
        depth:   ['/api/ai/depth-map', { colorize: fd.has('colorize') }, '深度图'],
        polish:  ['/api/ai/cutout-polish', { defringe: Number(fd.get('defringe') || 1), shadow: fd.has('shadow') }, '去白边精修'],
      };
      const [apiUrl, extra, badge] = routeMap[toolKey];
      const res = await apiPost(apiUrl, { cid: CID, img: imgRel, ...extra });
      if (!res.ok) throw new Error(res.error || '处理失败');
      const dlHref = res.url || ('/media/' + res.rel);
      if (downloadOnly) {
        statusEl.textContent = `✅ 处理完成（${res.width}×${res.height} · ${res.engine || ''}）`;
        outEl.innerHTML = `<a class="pill-btn primary" href="${esc(dlHref)}" download>⬇️ 下载结果图</a>
          <button type="button" class="pill-btn soft" id="st-ai-also-place" style="margin-left:6px;">📌 也放入画布</button>`;
        outEl.querySelector('#st-ai-also-place').onclick = () => {
          const nid = addStudioNode({ type: 'image', img: res.rel, title: `${title} · ${badge}`, badge, frameless: true, cutout: toolKey === 'hqcut' || toolKey === 'lines' || toolKey === 'polish', x: pos.x, y: pos.y, w: 300, angle: 0 });
          if (sourceNode?.id) addStudioWire(sourceNode.id, nid, false);
          dialog.close();
          toast(`✅ 已放入画布`);
        };
        const a = document.createElement('a'); a.href = dlHref; a.download = `${title}_${badge}.png`; a.click();
      } else {
        dialog.close();
        const nid = addStudioNode({
          type: 'image', img: res.rel, title: `${title} · ${badge}`, badge,
          frameless: true, cutout: toolKey === 'hqcut' || toolKey === 'lines' || toolKey === 'polish',
          x: pos.x, y: pos.y, w: sourceNode?.w || 300, angle: 0,
        });
        if (sourceNode?.id) addStudioWire(sourceNode.id, nid, false);
        if (typeof focusWorkspaceNode === 'function') setTimeout(() => focusWorkspaceNode(nid, 1), 60);
        toast(`✅ ${badge}完成（${res.width}×${res.height}），已放入画布`);
      }
    } catch (e) {
      statusEl.textContent = '';
      errEl.textContent = e.message;
    } finally {
      placeBtn.disabled = false; if (dlBtn) dlBtn.disabled = false;
    }
  }

  form.onsubmit = e => { e.preventDefault(); runStandalone(false); };
  const dlBtn = dialog.querySelector('#st-ai-dl');
  if (dlBtn) dlBtn.onclick = () => runStandalone(true);
}

function convertFileboxAsset(nodeId, assetIndex = null) {
  return openQuickNodeConverter(nodeId, assetIndex);
}

// ==============================================================================
// 10. Unified Image AI Router, Context Dropdowns & Top-Right Quick Node Converter
// ==============================================================================

function triggerStudio3dUpload() {
  if (!CID) return toast('请先打开一个项目');
  const inp = document.createElement('input');
  inp.type = 'file';
  inp.accept = '.glb,.gltf,.obj,.stl,.ply,.off,.3mf,.fbx,.blend,.dae,.wrl,.3ds';
  inp.onchange = async () => {
    if (inp.files[0]) {
      await importStudio3dFile(inp.files[0]);
      if (typeof renderProToolboxPane === 'function') renderProToolboxPane();
    }
  };
  inp.click();
}

function spawnDemo3dShowcase() {
  if (!CID) return toast('请先打开项目');
  spawnModel3dNode({
    name: '零售折盒_3D示例.glb',
    url: '/media/scripts/vendor/themark/models/retail-box.glb',
    rel: 'scripts/vendor/themark/models/retail-box.glb',
    faces: 2400, size_kb: 180,
  }, centerWorldPos());
  if (typeof renderProToolboxPane === 'function') renderProToolboxPane();
}

function resolveTargetImageNode(nodeId = '') {
  if (nodeId) {
    const n = studioNode(nodeId);
    if (n?.type === 'image' && n.img) return n;
  }
  const sel = Array.from(SELECTED).map(id => studioNode(id)).find(n => n?.type === 'image' && n.img);
  if (sel) return sel;
  const any = BOARD.nodes.find(n => n.type === 'image' && n.img);
  return any || null;
}

async function runQuickImageAi(nodeId, act) {
  if (!nodeId) {
    const sel = Array.from(SELECTED).map(id => studioNode(id)).find(n => n?.type === 'image' && n.img);
    if (!sel) {
      const toolAlias = { up4: 'upscale', up2: 'upscale', hqcut: 'hqcut', inpaint: 'inpaint', lines: 'lines', depth: 'depth', polish: 'polish', vision: 'vision', to3d: 'to3d', svg: 'svg' };
      if (toolAlias[act]) return openStandaloneAiTool(toolAlias[act]);
    }
    nodeId = sel?.id || '';
  }
  const node = resolveTargetImageNode(nodeId);
  if (!node) {
    const toolAlias = { up4: 'upscale', up2: 'upscale', hqcut: 'hqcut', inpaint: 'inpaint', lines: 'lines', depth: 'depth', polish: 'polish', vision: 'vision', to3d: 'to3d', svg: 'svg' };
    if (toolAlias[act]) return openStandaloneAiTool(toolAlias[act]);
    toggleDrawer('tools', true);
    return;
  }
  if (act === 'inpaint') return openInpaintModal(node.id);
  if (act === 'convert') return openQuickNodeConverter(node.id);
  if (act === 'svg') return openSvgModels(node.id);
  if (act === 'to3d') return openHunyuan3dStudio('image', node.id);
  if (act === 'external') {
    try {
      const r = await apiPost('/api/studio/open-external', { rel: node.img });
      if (!r.ok) throw new Error(r.error);
      startExternalHotReload();
      toast(`🎨 已用本机软件打开 ${r.opened}，保存后画布自动热更新`);
    } catch (e) { toast('❌ ' + e.message); }
    return;
  }
  const labels = {
    up4: '🚀 4x 无损放大', up2: '✨ 2x 锐化放大', hqcut: '✂️ 发丝高精抠图',
    lines: '✏️ 提取手绘线稿', depth: '🗺️ 生成深度图', polish: '🪄 去白边精修',
    vision: '👁️ AI 看图拆解', to3d: '🧊 2D 图转 3D',
  };
  toast(`⏳ 正在执行 ${labels[act] || act}…`);
  try {
    if (act === 'vision') {
      const res = await apiPost('/api/ai/vision-analyze', { img: node.img });
      if (!res.ok) throw new Error(res.error);
      const a = res.analysis || {};
      const nid = addStudioNode({
        type: 'note', color: '#7c3aed',
        title: `👁️ 视觉拆解 · ${(node.title || '图片').slice(0, 14)}`,
        text: `【风格】${a.style || ''}\n【构图动线】${a.composition || ''}\n【配色逻辑】${a.color_logic || ''}\n【材质工艺】${a.craft_material || ''}\n【复用公式】${a.reusable_formula || ''}\n【中文提示词】${a.prompt_zh || ''}\n【EN Prompt】${a.prompt_en || ''}`,
        x: Math.round(node.x + (node.w || 280) + 36), y: node.y, w: 340,
      });
      addStudioWire(node.id, nid, false);
      toast(`✅ AI 看图拆解完成（${res.engine || '本地视觉'}）`);
      return;
    }
    if (act === 'to3d') {
      const res = await apiPost('/api/ai/image-to-3d', { cid: CID, img: node.img });
      if (!res.ok) throw new Error(res.error);
      const id3d = spawnModel3dNode(res, { x: node.x + (node.w || 280) + 200, y: node.y + 120 });
      if (id3d) addStudioWire(node.id, id3d, false);
      if (typeof renderProToolboxPane === 'function') renderProToolboxPane();
      return;
    }
    const map = {
      up4: ['/api/ai/upscale', { scale: 4 }, '4x超清'],
      up2: ['/api/ai/upscale', { scale: 2 }, '2x超清'],
      hqcut: ['/api/ai/hq-cutout', { model: 'isnet-general-use', defringe: 1, shadow: true }, '发丝高精抠图'],
      lines: ['/api/ai/extract-lines', { transparent: true }, '手绘线稿'],
      depth: ['/api/ai/depth-map', { colorize: false }, '深度图'],
      polish: ['/api/ai/cutout-polish', { defringe: 1, shadow: true }, '去白边精修'],
    };
    const spec = map[act];
    if (!spec) return;
    const [url, extra, label] = spec;
    const res = await apiPost(url, { cid: CID, img: node.img, ...extra });
    if (!res.ok) throw new Error(res.error || '处理失败');
    const newId = addStudioNode({
      type: 'image', img: res.rel, title: `${node.title || '图片'} · ${label}`,
      badge: label, frameless: true, cutout: act === 'hqcut' || act === 'lines' || act === 'polish',
      x: Math.round(node.x + (node.w || 280) + 32), y: node.y, w: node.w || 280, angle: 0,
    });
    addStudioWire(node.id, newId, false);
    toast(`✅ ${label}完成（${res.width}×${res.height}），已放入画布`);
  } catch (err) {
    toast('❌ ' + err.message);
  }
}

function openCtxAnchoredMenu(btn, html) {
  const rect = btn.getBoundingClientRect();
  showRcMenuAt(rect.left, rect.bottom + 6, html);
}

function openCtxAiDropdown(btn, nid) {
  openCtxAnchoredMenu(btn, `
    <div class="rc-hdr">✨ AI 图像精修与生成（点击即执行）</div>
    <button class="rc-item spark" onclick="rcExec(()=>runQuickImageAi('${nid}','up4'))"><span>🚀 4x 印刷级无损放大</span><span class="rc-kbd">300DPI</span></button>
    <button class="rc-item" onclick="rcExec(()=>runQuickImageAi('${nid}','up2'))"><span>✨ 2x 锐化超清放大</span></button>
    <button class="rc-item" onclick="rcExec(()=>runQuickImageAi('${nid}','hqcut'))"><span>✂️ 发丝级高精抠图 + 投影</span></button>
    <button class="rc-item" onclick="rcExec(()=>runQuickImageAi('${nid}','inpaint'))"><span>🧹 笔刷局部消除 / 去水印</span></button>
    <div class="rc-sep"></div>
    <button class="rc-item" onclick="rcExec(()=>runQuickImageAi('${nid}','lines'))"><span>✏️ 一键提取手绘线稿</span></button>
    <button class="rc-item" onclick="rcExec(()=>runQuickImageAi('${nid}','depth'))"><span>🗺️ 一键生成深度图 (Depth)</span></button>
    <button class="rc-item" onclick="rcExec(()=>runQuickImageAi('${nid}','polish'))"><span>🪄 抠图去白边 + 接触投影</span></button>
    <div class="rc-sep"></div>
    <button class="rc-item spark" onclick="rcExec(()=>runQuickImageAi('${nid}','vision'))"><span>👁️ AI 看图拆解（构图/配色/Prompt）</span></button>
    <button class="rc-item" onclick="rcExec(()=>runQuickImageAi('${nid}','to3d'))"><span>🧊 2D 图片转 3D 模型</span></button>
    <button class="rc-item" onclick="rcExec(()=>openSvgModels('${nid}'))"><span>✒️ 图像转 SVG 矢量</span></button>
  `);
}

function openCtxMoreDropdown(btn, nid) {
  const n = studioNode(nid);
  if (!n) return;
  openCtxAnchoredMenu(btn, `
    <div class="rc-hdr">🖼️ 图片更多工具</div>
    <button class="rc-item" onclick="rcExec(()=>openStudioBrush('${nid}'))"><span>🖌️ 局部画笔涂鸦</span></button>
    ${n.psdSource ? `<button class="rc-item" onclick="rcExec(()=>openPsdLayers('${nid}'))"><span>🗂️ 展开 PSD 图层</span></button>` : ''}
    <button class="rc-item" onclick="rcExec(()=>annotateCanvasImage('${nid}'))"><span>📌 添加引导标注</span></button>
    <button class="rc-item" onclick="rcExec(()=>openCanvasOcrPicker('${nid}'))"><span>📝 提取图片文字 (OCR)</span></button>
    <button class="rc-item" onclick="rcExec(()=>openProjectSetup('references'))"><span>🏷️ 设为：${esc(REFERENCE_ROLES[n.lineage?.ref_role] || '参考用途')}</span></button>
    <div class="rc-sep"></div>
    <button class="rc-item" onclick="rcExec(()=>toggleImageFrameless('${nid}'))"><span>🖼️ ${n.frameless ? '恢复卡片标题框' : '切为无边纯图（叠展板）'}</span></button>
    <button class="rc-item" onclick="rcExec(()=>rotDelta('${nid}',15))"><span>↻ 顺时针旋转 15°</span></button>
    <button class="rc-item" onclick="rcExec(()=>startWireFrom('${nid}'))"><span>🔗 从此图拉出连线</span></button>
    ${COLLABORATOR ? '' : `<button class="rc-item" onclick="rcExec(()=>runQuickImageAi('${nid}','external'))"><span>🎨 用本机 PS/软件打开并热更新</span></button>`}
    ${n.originalAsset ? `<a class="rc-item" href="${esc(fileboxUrl(n.originalAsset,'original',{name:n.originalAsset.name}))}" onclick="closeAllMenus()"><span>⬇️ 下载高清原图</span></a>` : ''}
  `);
}

function detectStudioNodeFormat(node, assetIndex = null) {
  if (!node) return { ext: 'png', label: 'FILE', name: '文件', kind: 'other', color: '#475569' };
  let rawName = node.title || '文件';
  let ext = '';
  if (node.type === 'filebox') {
    const view = fileboxView(node);
    const asset = node.assets?.[assetIndex ?? view.index];
    rawName = asset?.name || rawName;
    ext = (rawName.split('.').pop() || asset?.kind || 'file').toLowerCase();
  } else if (node.type === 'svg') {
    rawName = (node.title || 'vector').replace(/\.svg$/i, '') + '.svg';
    ext = 'svg';
  } else if (node.type === 'model3d') {
    rawName = (node.modelRel || node.modelUrl || node.title || 'model.glb').split('/').pop().split('?')[0];
    ext = (rawName.split('.').pop() || 'glb').toLowerCase();
  } else if (node.type === 'image') {
    const src = node.originalAsset?.name || (node.img || '').split('?')[0].split('/').pop() || 'image.png';
    rawName = src.includes('.') ? src : `${node.title || 'image'}.png`;
    ext = (rawName.split('.').pop() || 'png').toLowerCase();
  }
  const cleanExt = ext.replace(/[^a-z0-9]/g, '') || 'file';
  const palette = {
    pdf: '#dc2626', docx: '#2563eb', doc: '#2563eb', pptx: '#ea580c', ppt: '#ea580c',
    xlsx: '#16a34a', xls: '#16a34a', psd: '#1d4ed8', psb: '#1d4ed8',
    ai: '#d97706', eps: '#d97706', svg: '#7c3aed',
    png: '#0891b2', jpg: '#0d9488', jpeg: '#0d9488', webp: '#059669', tiff: '#4f46e5', tif: '#4f46e5', bmp: '#64748b',
    glb: '#7c3aed', gltf: '#7c3aed', obj: '#9333ea', stl: '#9333ea', fbx: '#9333ea', blend: '#ea580c',
  };
  return {
    ext: cleanExt,
    label: cleanExt.toUpperCase(),
    name: rawName,
    color: palette[cleanExt] || '#475569',
  };
}

function quickConvertTargetsFor(ext) {
  const e = String(ext || '').toLowerCase();
  if (e === 'pdf') return [
    ['pptx', '📊 PPTX 演示稿', '每页转为16:9可演示幻灯片'],
    ['docx', '📝 DOCX 文档', '转为可编辑 Word 文档'],
    ['png', '🖼️ PNG 高清图', '首页转 300DPI 透明高清图'],
    ['jpg', '📷 JPG 图片', '转为通用 RGB 压缩图'],
    ['cmyk_jpg', '🖨️ CMYK JPG', '印前四色防偏色图'],
    ['svg', '✒️ SVG 矢量', '提取可编辑矢量路径'],
    ['psd', '🎨 PSD 分层', '转为 Photoshop 文件'],
  ];
  if (e === 'pptx' || e === 'ppt') return [
    ['docx', '📝 DOCX 文档', '汇总每页文案导出 Word'],
    ['pdf', '📄 PDF 文档', '转通用 PDF（需 LibreOffice）'],
  ];
  if (e === 'docx' || e === 'doc' || e === 'xlsx' || e === 'xls') return [
    ['pdf', '📄 PDF 文档', '转通用只读 PDF（需 LibreOffice）'],
  ];
  if (e === 'psd' || e === 'psb') return [
    ['png', '🖼️ PNG 高清透明', '合成无损透明图'],
    ['jpg', '📷 JPG 网申图', '轻量提交格式'],
    ['cmyk_jpg', '🖨️ CMYK 印刷图', '印刷四色模式'],
    ['pdf', '📄 PDF 交稿', '导出印刷级 PDF'],
    ['pptx', '📊 PPTX 提案', '单页演示提案'],
    ['svg', '✒️ SVG 矢量', 'VTracer 转矢量'],
  ];
  if (e === 'ai' || e === 'eps') return [
    ['svg', '✒️ SVG 矢量', '转为画布可编辑矢量'],
    ['pdf', '📄 PDF 印前', '通用印前矢量 PDF'],
    ['png', '🖼️ PNG 高清透明', '300DPI 透明光栅图'],
    ['cmyk_jpg', '🖨️ CMYK 印刷图', '四色印刷 JPG'],
    ['psd', '🎨 PSD 分层', '转为 Photoshop 格式'],
  ];
  if (e === 'svg') return [
    ['png', '🖼️ PNG 高清透明', '300DPI 无损透明图'],
    ['pdf', '📄 PDF 矢量印前', '保留矢量精度 PDF'],
    ['jpg', '📷 JPG 图片', '白底通用压缩图'],
    ['cmyk_jpg', '🖨️ CMYK 印刷图', '印前四色 JPG'],
    ['psd', '🎨 PSD 文件', '转为 Photoshop 格式'],
    ['pptx', '📊 PPTX 演示', '放进 16:9 演示页'],
    ['eps', '📐 EPS 矢量', 'Illustrator 格式（需 Inkscape）'],
  ];
  if (['glb', 'gltf', 'obj', 'stl', 'ply', 'off', '3mf', 'fbx', 'blend'].includes(e)) return [
    ['glb', '🧊 GLB 网页标准', '带材质轻量 3D（画布直看）'],
    ['obj', '📐 OBJ 通用模型', '导入 C4D / Blender / Maya'],
    ['stl', '🖨️ STL 3D 打印', '直接送去 3D 打印切片'],
    ['ply', '🔷 PLY 点云网格', '三维扫描与建模通用格式'],
  ];
  // Default: Raster images (PNG/JPG/WebP/TIFF/BMP)
  return [
    ['jpg', '📷 JPG 网申', 'RGB 轻量压缩，可限体积'],
    ['png', '🖼️ PNG 无损', '透明通道高清无损'],
    ['webp', '⚡ WebP 轻量', '极小体积网页图'],
    ['cmyk_jpg', '🖨️ CMYK JPG', '印刷四色防偏色'],
    ['cmyk_tiff', '🏭 CMYK TIFF', '300DPI 印厂母图'],
    ['pdf', '📄 PDF 印前', '单页 300DPI 印前 PDF'],
    ['psd', '🎨 PSD 分层', '转为 Photoshop 分层文件'],
    ['pptx', '📊 PPTX 演示', '自动居中放入 16:9 PPT'],
    ['docx', '📝 DOCX 文档', '嵌入可编辑 Word 文档'],
    ['eps', '📐 EPS 印前', 'Illustrator / 印刷通用 EPS'],
    ['svg', '✒️ SVG 矢量', 'VTracer 离线彩色转矢量'],
  ];
}

async function placeConvertedResultToCanvas(res, sourceNode = null) {
  if (!res?.download_url) return;
  const fname = res.filename || 'converted';
  const ext = (fname.split('.').pop() || '').toLowerCase();
  const pos = sourceNode
    ? { x: Math.round((sourceNode.x || 0) + (sourceNode.w || 320) + 42), y: Math.round(sourceNode.y || 0) }
    : centerWorldPos();

  if (['png', 'jpg', 'jpeg', 'webp', 'bmp', 'gif'].includes(ext)) {
    let imgRel = res.saved_rel;
    if (!imgRel) {
      const blob = await fetch(res.download_url).then(r => r.blob());
      const uploaded = await uploadFileboxAsset(new File([blob], fname, { type: blob.type || 'image/png' }), CID);
      imgRel = uploaded.image;
    }
    const newId = addStudioNode({
      type: 'image', img: imgRel, title: fname, badge: `已转 ${ext.toUpperCase()}`,
      frameless: true, x: pos.x, y: pos.y, w: Math.min(360, sourceNode?.w || 300), angle: 0,
    });
    if (sourceNode?.id) addStudioWire(sourceNode.id, newId, false);
    if (typeof focusWorkspaceNode === 'function') setTimeout(() => focusWorkspaceNode(newId, 1), 60);
    toast(`✅ 已转换为 ${ext.toUpperCase()} 并放入画布`);
    return newId;
  }

  if (ext === 'svg') {
    const svgText = await fetch(res.download_url).then(r => r.text());
    if (typeof addVector === 'function') {
      const newId = addVector(svgText, fname, { x: pos.x + 140, y: pos.y + 100 }, 280);
      if (sourceNode?.id && newId) addStudioWire(sourceNode.id, newId, false);
      toast('✅ 已转换为可编辑 SVG 矢量并放入画布');
      return newId;
    }
  }

  if (ext === 'glb') {
    const rel = res.saved_rel || '';
    const url = rel ? '/media/' + rel : res.download_url;
    const id3d = spawnModel3dNode({ name: fname, url, rel, size_kb: res.size_kb || 0, vertices: res.vertices || 0, faces: res.faces || 0 }, pos);
    if (sourceNode?.id && id3d) addStudioWire(sourceNode.id, id3d, false);
    return id3d;
  }

  const blob = await fetch(res.download_url).then(r => r.blob());
  const file = new File([blob], fname, { type: blob.type || 'application/octet-stream' });
  if (['obj', 'stl', 'ply', 'gltf'].includes(ext)) {
    const id3d = await importStudio3dFile(file, pos);
    if (sourceNode?.id && id3d) addStudioWire(sourceNode.id, id3d, false);
    return id3d;
  }
  await importFileboxFiles([file], { x: pos.x + 175, y: pos.y + 45 });
  toast(`✅ 已转换为 ${ext.toUpperCase()} 并作为文件卡片放入画布`);
}

function openQuickNodeConverter(nodeId, assetIndex = null) {
  const node = studioNode(nodeId);
  if (!node) return openUniversalConverterModal();
  const fmt = detectStudioNodeFormat(node, assetIndex);
  const targets = quickConvertTargetsFor(fmt.ext);
  const defaultFmt = targets[0]?.[0] || 'pdf';

  const dialog = showWorkflowDialog('🔄 文件格式快捷转换', `
    <div class="qconv-head">
      <span class="qconv-src-pill" style="background:${fmt.color}">${esc(fmt.label)}</span>
      <div class="qconv-src-meta">
        <b title="${esc(fmt.name)}">${esc(fmt.name)}</b>
        <small>已自动识别源文件格式 · 选择目标格式后可「直接放入画布」或「导出下载」</small>
      </div>
    </div>
    <div class="qconv-grid" id="qconv-grid">
      ${targets.map(([val, title, desc], idx) => `
        <button type="button" class="qconv-tile ${idx === 0 ? 'active' : ''}" data-fmt="${val}">
          <b>${title}</b>
          <small>${desc}</small>
        </button>`).join('')}
    </div>
    <details class="qconv-adv">
      <summary>高级参数（DPI / 体积上限 / 矢量转曲）</summary>
      <div class="workflow-grid" style="margin-top:6px;">
        <label>输出 DPI<input type="number" id="qconv-dpi" value="300" min="72" max="600"></label>
        <label>体积上限 MB (0不限)<input type="number" id="qconv-mb" value="0" min="0" max="100" step="0.5"></label>
        <label class="workflow-check"><input type="checkbox" id="qconv-curve"> 矢量文字转曲（需 Inkscape）</label>
        <label class="workflow-check"><input type="checkbox" id="qconv-save" checked> 同步归档到项目成品目录</label>
      </div>
    </details>
    <div class="workflow-actions" style="margin-top:10px;">
      <button type="button" class="pill-btn spark" id="qconv-place">📌 转换并放入画布</button>
      <button type="button" class="pill-btn primary" id="qconv-dl">📥 转换并导出下载</button>
      <button type="button" class="pill-btn" id="qconv-both">⚡ 导出且放画布</button>
    </div>
    <p class="workflow-error" id="qconv-err" role="alert"></p>
    <div id="qconv-res" class="workspace-meta"></div>`);

  let selectedFmt = defaultFmt;
  const grid = dialog.querySelector('#qconv-grid');
  grid.querySelectorAll('.qconv-tile').forEach(btn => {
    btn.onclick = () => {
      selectedFmt = btn.dataset.fmt;
      grid.querySelectorAll('.qconv-tile').forEach(b => b.classList.toggle('active', b === btn));
    };
  });

  const errEl = dialog.querySelector('#qconv-err');
  const resBox = dialog.querySelector('#qconv-res');
  const btns = [dialog.querySelector('#qconv-place'), dialog.querySelector('#qconv-dl'), dialog.querySelector('#qconv-both')];

  async function runQuickConv(mode) {
    errEl.textContent = '';
    resBox.textContent = `⏳ 正在将 ${fmt.label} 转换为 ${selectedFmt.toUpperCase()}…`;
    btns.forEach(b => b.disabled = true);
    try {
      let blob = null, src_rel = '';
      if (node.type === 'filebox') {
        const view = fileboxView(node);
        const asset = node.assets[assetIndex ?? view.index];
        blob = await fetch(fileboxUrl(asset, 'original', { name: asset.name })).then(r => r.blob());
      } else if (node.type === 'svg') {
        const root = typeof vectorRoot === 'function' ? vectorRoot(node) : null;
        const svgStr = root ? new XMLSerializer().serializeToString(root) : (node.svg || '');
        blob = new Blob([svgStr], { type: 'image/svg+xml' });
      } else if (node.type === 'model3d') {
        if (node.modelRel) src_rel = node.modelRel;
        else blob = await fetch(node.modelUrl).then(r => r.blob());
      } else if (node.type === 'image') {
        if (node.img) src_rel = node.img;
        else throw new Error('找不到图片源路径');
      }
      const res = await studioConvertFileRequest({
        cid: CID,
        blob,
        name: fmt.name,
        src_rel,
        target_fmt: selectedFmt,
        save_to_project: mode !== 'dl' || dialog.querySelector('#qconv-save').checked,
        options: {
          dpi: Number(dialog.querySelector('#qconv-dpi').value || 300),
          max_mb: Number(dialog.querySelector('#qconv-mb').value || 0),
          text_to_path: dialog.querySelector('#qconv-curve').checked,
        },
      });
      if (mode === 'dl' || mode === 'both') {
        const a = document.createElement('a'); a.href = res.download_url; a.download = res.filename; a.click();
      }
      if (mode === 'place' || mode === 'both') {
        dialog.close();
        await placeConvertedResultToCanvas(res, node);
      } else {
        resBox.innerHTML = `✅ 已生成 <a href="${esc(res.download_url)}" download>${esc(res.filename)}</a>（${res.size_kb} KB）
          <button type="button" class="pill-btn soft" id="qconv-res-place" style="margin-left:6px;">📌 也放入画布</button>`;
        resBox.querySelector('#qconv-res-place').onclick = async () => { dialog.close(); await placeConvertedResultToCanvas(res, node); };
      }
    } catch (err) {
      resBox.textContent = '';
      errEl.textContent = err.message;
    } finally {
      btns.forEach(b => b.disabled = false);
    }
  }

  dialog.querySelector('#qconv-place').onclick = () => runQuickConv('place');
  dialog.querySelector('#qconv-dl').onclick = () => runQuickConv('dl');
  dialog.querySelector('#qconv-both').onclick = () => runQuickConv('both');
}
