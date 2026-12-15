/* Fine-Grained Atomic Multi-Role AI Creative Team Roundtable + Deterministic Canvas Executor. */

function openAiCreativeTeamModal() {
  if (!CID) return toast('请先打开一个项目');
  const c = getCurrentContest();
  const brief = typeof gatherProjectBriefText === 'function' ? gatherProjectBriefText() : '';
  const imgNodes = BOARD.nodes.filter(n => n.type === 'image' && n.img);
  const labels = typeof studioDisambiguatedLabels === 'function' ? studioDisambiguatedLabels(imgNodes) : null;

  const state = {
    constraints: [],
    scoring_rubric: [],
    directions: [],
    selectedIdx: 0,
    art_spec: null,
    design_statement: '',
    storyboard: [],
    review: null,
    svg: '',
    svg_title: '',
    model3d: null,
    processedAssets: { cutout: null, lines: null, mockups: [] },
    transcript: [],
    running: false,
  };

  const dialog = showWorkflowDialog('🤖 AI 创作团队 · 纤维拆解流水线（人工闸门 + 自动落画布）', `
    <div class="hy3d-shell team-shell">
      <div class="hy3d-left team-left">
        <div class="team-steps" id="tm-steps">
          <span class="active" data-st="1">① 拆解方向</span>
          <span data-st="2">② 人工拍板</span>
          <span data-st="3">③ 团队制作</span>
          <span data-st="4">④ 落画布</span>
        </div>

        <div id="tm-phase-1" style="display:grid;gap:7px;">
          <label style="font-size:11.5px;display:grid;gap:3px;">
            <b>项目主题</b>
            <input class="clean-in" id="tm-title" value="${esc(c?.title || BOARD.name)}">
          </label>
          <label style="font-size:11.5px;display:grid;gap:3px;">
            <b>核心诉求（可选补充）</b>
            <input class="clean-in" id="tm-goal" value="高奖率、3秒首屏记忆点、可商业落地">
          </label>
          <details>
            <summary style="font-size:11.5px;cursor:pointer;color:var(--text-dim);">📄 已自动汇总赛题简章原文（点击展开编辑）</summary>
            <textarea class="clean-ta" id="tm-brief" rows="4" style="margin-top:5px;border:1px solid var(--border);border-radius:8px;padding:6px;">${esc(brief)}</textarea>
          </details>
          <details>
            <summary style="font-size:11.5px;cursor:pointer;color:var(--text-dim);">⚙️ 分角色模型分配（支持混用普通/无审核/推理模型）</summary>
            <div class="workflow-grid" style="margin-top:6px;" id="tm-models-grid">
              <label>🎯 策划总监<select id="tm-m-director" class="pill-select"><option value="">自动本机最强</option></select></label>
              <label>🎨 美术指导<select id="tm-m-art" class="pill-select"><option value="">自动本机最强</option></select></label>
              <label>✍️ 文案分镜<select id="tm-m-copy" class="pill-select"><option value="">自动本机最强</option></select></label>
              <label>⚖️ 毒舌评委<select id="tm-m-judge" class="pill-select"><option value="">自动本机最强</option></select></label>
              <label class="workflow-check" style="grid-column:1/-1;"><input type="checkbox" id="tm-cloud"> 允许云端 LLM 兜底（默认关闭，保护赛题隐私）</label>
            </div>
          </details>
          <button type="button" class="pill-btn spark" id="tm-btn-step1" style="justify-content:center;min-height:36px;">🚀 第一步：策划总监拆解 3 套方向</button>
        </div>

        <div id="tm-phase-2" style="display:none;gap:8px;">
          <div style="display:flex;justify-content:space-between;align-items:center;">
            <b style="font-size:12.5px;">② 人工闸门：请你拍板选 1 套方向</b>
            <button type="button" class="pill-btn" id="tm-back-1" style="font-size:11px;padding:3px 7px;">↺ 重拆</button>
          </div>
          <div id="tm-constraints-box" class="team-constraints"></div>
          <div id="tm-dir-list" class="team-dir-list"></div>

          <div class="team-deliv-box">
            <b style="font-size:11.5px;">勾选要让 AI 团队自动生产的画布资产：</b>
            <label><input type="checkbox" id="tm-opt-judge" checked> ⚖️ 毒舌评委按评分表打分（&lt;78分自动回炉精修 1 轮）</label>
            <label><input type="checkbox" id="tm-opt-svg" checked> ✒️ 编译原生可换色 SVG 品牌印记 / 徽标</label>
            <label><input type="checkbox" id="tm-opt-3d" checked> 🧊 生成 720° 3D 概念白模卡片</label>
            <label><input type="checkbox" id="tm-opt-boards" checked> 📋 自动搭建 P01–P06 六页竞赛展板并填入文案</label>
            <label><input type="checkbox" id="tm-opt-chain" ${imgNodes.length ? '' : 'disabled'}> 🛠️ 串联工具链加工主图（抠图→线稿→4件周边样机）</label>
            ${imgNodes.length ? `
              <select id="tm-hero-img" class="pill-select" style="width:100%;margin-top:3px;">
                ${imgNodes.map(n => `<option value="${esc(n.id)}" ${SELECTED.has(n.id) ? 'selected' : ''}>主图：${esc(labels?.get(n.id) || n.title || '画布图片')}</option>`).join('')}
              </select>` : '<small style="color:var(--text-muted);font-size:10.5px;">（画布传图后可启用工具链自动抠图/线稿/4样机）</small>'}
          </div>
          <button type="button" class="pill-btn spark" id="tm-btn-run" style="justify-content:center;min-height:36px;">⚡ 确认方向，启动全流程制作</button>
        </div>

        <p class="workflow-error" id="tm-err" role="alert"></p>
      </div>

      <div class="hy3d-right team-right">
        <div class="team-progress-hdr">
          <b id="tm-prog-label">🤖 等待启动圆桌流水线</b>
          <span id="tm-prog-pct">0%</span>
        </div>
        <div class="team-progress-bar"><div id="tm-prog-fill" style="width:0%"></div></div>
        <div class="team-feed" id="tm-feed">
          <div class="team-empty">
            <b>纤维级拆解 · 为什么本地小模型也能做复杂任务？</b>
            <p>1. 把整套参赛任务拆成 5 个极简原子任务，每步只吐严格 JSON；<br>
               2. 策划完先经过<b>你来选方向（人工闸门）</b>，绝不白跑；<br>
               3. 评委严格对照简章评分表打分，不过线最多回炉 1 轮；<br>
               4. 配色校验、SVG 编译、抠图/线稿/样机/6页展板全部由确定性代码执行，稳扎稳打落进画布。</p>
          </div>
        </div>
        <div class="team-footer" id="tm-footer" style="display:none;">
          <div id="tm-summary-badge" style="font-size:11.5px;font-weight:700;color:var(--green);"></div>
          <button type="button" class="pill-btn primary" id="tm-place-all" style="margin-left:auto;">📌 一键整齐排入画布</button>
        </div>
      </div>
    </div>`);

  dialog.classList.add('hy3d-dialog');
  const errEl = dialog.querySelector('#tm-err');
  const feedEl = dialog.querySelector('#tm-feed');
  const progLabel = dialog.querySelector('#tm-prog-label');
  const progPct = dialog.querySelector('#tm-prog-pct');
  const progFill = dialog.querySelector('#tm-prog-fill');
  const footerEl = dialog.querySelector('#tm-footer');
  const phase1 = dialog.querySelector('#tm-phase-1');
  const phase2 = dialog.querySelector('#tm-phase-2');

  // Populate installed local Ollama models into per-role selectors
  fetch('/api/studio/engines').then(r => r.json()).then(res => {
    const models = res?.ollama?.models || [];
    const opts = '<option value="">自动本机最强 (Ollama)</option>' +
      models.map(m => `<option value="${esc(m.name)}">${esc(m.name)} (${m.size_gb}G)</option>`).join('') +
      '<option value="__offline__">⚡ 离线结构化框架（免大模型秒出）</option>' +
      '<option value="__cloud__">☁️ 使用已配云端模型</option>';
    ['director', 'art', 'copy', 'judge'].forEach(r => {
      const sel = dialog.querySelector('#tm-m-' + r);
      if (sel) sel.innerHTML = opts;
    });
  }).catch(() => {});

  function setStepBadge(n) {
    dialog.querySelectorAll('#tm-steps span').forEach(el => {
      const idx = Number(el.dataset.st);
      el.classList.toggle('active', idx === n);
      el.classList.toggle('done', idx < n);
    });
  }

  function setProgress(pct, label) {
    progPct.textContent = Math.round(pct) + '%';
    progFill.style.width = Math.round(pct) + '%';
    progLabel.textContent = label;
  }

  function appendFeed(entry) {
    state.transcript.push(entry);
    if (feedEl.querySelector('.team-empty')) feedEl.innerHTML = '';
    const div = document.createElement('div');
    div.className = 'team-msg';
    div.innerHTML = `
      <div class="team-msg-hdr">
        <b>${esc(entry.role)}</b>
        <small>${esc(entry.model || '')}${entry.elapsed_s ? ` · ${entry.elapsed_s}s` : ''} · ${esc(entry.time || '')}</small>
      </div>
      <div class="team-msg-body">${esc(entry.text)}</div>`;
    feedEl.appendChild(div);
    feedEl.scrollTop = feedEl.scrollHeight;
  }

  function renderDirectionsGate() {
    const cBox = dialog.querySelector('#tm-constraints-box');
    cBox.innerHTML = `<b>📌 提炼硬约束：</b>${state.constraints.map(x => `<span>${esc(x)}</span>`).join('')}`;
    const list = dialog.querySelector('#tm-dir-list');
    list.innerHTML = state.directions.map((d, i) => `
      <div class="team-dir-card ${i === state.selectedIdx ? 'active' : ''}" data-didx="${i}">
        <div class="team-dir-top">
          <b>${esc(d.id)} · ${esc(d.name)}</b>
          <div class="team-swatches">${(d.palette || []).map(h => `<i style="background:${esc(h)}" title="${esc(h)}"></i>`).join('')}</div>
        </div>
        <div class="team-dir-tag">「${esc(d.tagline_3s)}」</div>
        <small><b>母题：</b>${esc(d.visual_motif)}</small>
        <small style="color:var(--red);"><b>避坑：</b>${esc(d.pitfall)}</small>
      </div>`).join('');
    list.querySelectorAll('.team-dir-card').forEach(card => {
      card.onclick = () => {
        state.selectedIdx = Number(card.dataset.didx);
        list.querySelectorAll('.team-dir-card').forEach(c => c.classList.toggle('active', c === card));
      };
    });
  }

  dialog.querySelector('#tm-back-1').onclick = () => {
    phase2.style.display = 'none';
    phase1.style.display = 'grid';
    setStepBadge(1);
  };

  // STEP 1: Brief -> Constraints + Rubric + 3 Directions (Stops at Human Gate!)
  dialog.querySelector('#tm-btn-step1').onclick = async () => {
    if (state.running) return;
    errEl.textContent = '';
    const btn = dialog.querySelector('#tm-btn-step1');
    state.running = true;
    btn.disabled = true; btn.textContent = '⏳ 策划总监正在拆解赛题…';
    setStepBadge(1);
    setProgress(15, '🎯 策划总监正在提炼硬约束与 3 套差异化方向…');
    try {
      const res = await apiPost('/api/ai/team/step', {
        step: 'brief_directions',
        title: dialog.querySelector('#tm-title').value,
        goal: dialog.querySelector('#tm-goal').value,
        brief: dialog.querySelector('#tm-brief').value,
        model: dialog.querySelector('#tm-m-director').value,
        allow_cloud: dialog.querySelector('#tm-cloud').checked,
      });
      if (!res.ok) throw new Error(res.error || '拆解失败');
      state.constraints = res.constraints || [];
      state.scoring_rubric = res.scoring_rubric || [];
      state.directions = res.directions || [];
      state.selectedIdx = 0;
      if (res.dialogue) appendFeed(res.dialogue);
      renderDirectionsGate();
      phase1.style.display = 'none';
      phase2.style.display = 'grid';
      setStepBadge(2);
      setProgress(30, '✋ 人工闸门：请你在左侧拍板选 1 套方向');
    } catch (e) {
      errEl.innerHTML = esc(e.message) + (String(e.message).includes('离线结构化')
        ? ' <button type="button" class="pill-btn soft" id="tm-switch-off" style="margin-left:4px;font-size:11px;padding:2px 7px;">⚡ 改用离线框架立刻运行</button>'
        : '');
      const sw = errEl.querySelector('#tm-switch-off');
      if (sw) sw.onclick = () => {
        ['director', 'art', 'copy', 'judge'].forEach(r => {
          const sel = dialog.querySelector('#tm-m-' + r);
          if (sel) sel.value = '__offline__';
        });
        errEl.textContent = '';
        dialog.querySelector('#tm-btn-step1').click();
      };
      setProgress(0, '❌ 第一步执行失败');
    } finally {
      state.running = false;
      btn.disabled = false; btn.textContent = '🚀 第一步：策划总监拆解 3 套方向';
    }
  };

  // STEP 2 -> 3: Run Fine-Grained Pipeline (Art -> Copy -> Judge (+1 Revise) -> SVG -> 3D -> Tool Chain)
  dialog.querySelector('#tm-btn-run').onclick = async () => {
    if (state.running) return;
    const lockedDir = state.directions[state.selectedIdx];
    if (!lockedDir) return;
    errEl.textContent = '';
    footerEl.style.display = 'none';
    const runBtn = dialog.querySelector('#tm-btn-run');
    state.running = true;
    runBtn.disabled = true; runBtn.textContent = '⏳ AI 团队流水线制作中…';
    setStepBadge(3);

    const title = dialog.querySelector('#tm-title').value;
    const allowCloud = dialog.querySelector('#tm-cloud').checked;
    const optJudge = dialog.querySelector('#tm-opt-judge').checked;
    const optSvg = dialog.querySelector('#tm-opt-svg').checked;
    const opt3d = dialog.querySelector('#tm-opt-3d').checked;
    const optChain = dialog.querySelector('#tm-opt-chain').checked;
    const heroImgId = dialog.querySelector('#tm-hero-img')?.value || '';

    try {
      appendFeed({
        role: '👤 设计师拍板',
        model: '人工闸门',
        time: new Date().toTimeString().slice(0, 8),
        text: `锁定方案【${lockedDir.name}】——「${lockedDir.tagline_3s}」，移交美术指导、文案分镜与执行器推进制作。`,
      });

      // Atomic Step 2: Art Spec
      setProgress(42, '🎨 美术指导正在锁定 60/30/10 配色、字体工艺与 3 组 Prompt…');
      const rArt = await apiPost('/api/ai/team/step', {
        step: 'art_spec', title, direction: lockedDir, constraints: state.constraints,
        model: dialog.querySelector('#tm-m-art').value, allow_cloud: allowCloud,
      });
      if (!rArt.ok) throw new Error(rArt.error || '美术规范失败');
      state.art_spec = rArt.art_spec;
      if (rArt.dialogue) appendFeed(rArt.dialogue);

      // Atomic Step 3: Copy & 6-Page Storyboard
      setProgress(56, '✍️ 文案分镜正在撰写 350 字设计说明与 P01–P06 六页展板叙事…');
      const rCopy = await apiPost('/api/ai/team/step', {
        step: 'copy_storyboard', title, direction: lockedDir, art_spec: state.art_spec, constraints: state.constraints,
        model: dialog.querySelector('#tm-m-copy').value, allow_cloud: allowCloud,
      });
      if (!rCopy.ok) throw new Error(rCopy.error || '文案分镜失败');
      state.design_statement = rCopy.design_statement || '';
      state.storyboard = rCopy.storyboard || [];
      if (rCopy.dialogue) appendFeed(rCopy.dialogue);

      // Atomic Step 4: Judge Review (+ Max 1 Auto-Revise Loop)
      if (optJudge) {
        setProgress(68, '⚖️ 毒舌评委正在对照评分表逐项打分与挑刺…');
        const rJudge = await apiPost('/api/ai/team/step', {
          step: 'judge_review', title, constraints: state.constraints, scoring_rubric: state.scoring_rubric,
          direction: lockedDir, art_spec: state.art_spec, design_statement: state.design_statement,
          model: dialog.querySelector('#tm-m-judge').value, allow_cloud: allowCloud,
        });
        if (!rJudge.ok) throw new Error(rJudge.error || '评委评审失败');
        state.review = rJudge.review;
        if (rJudge.dialogue) appendFeed(rJudge.dialogue);

        if (state.review && !state.review.passed) {
          setProgress(75, '🔁 评分未达 78 分线，美术指导正在按指令回炉精修（限 1 轮）…');
          const rRev = await apiPost('/api/ai/team/step', {
            step: 'art_revise', direction: lockedDir, art_spec: state.art_spec,
            design_statement: state.design_statement, fix_instruction: state.review.fix_instruction,
            model: dialog.querySelector('#tm-m-art').value, allow_cloud: allowCloud,
          });
          if (rRev.ok && rRev.revised) {
            lockedDir.tagline_3s = rRev.revised.tagline_3s || lockedDir.tagline_3s;
            if (state.art_spec?.prompts?.hero_kv) {
              state.art_spec.prompts.hero_kv.zh = rRev.revised.hero_kv_zh || state.art_spec.prompts.hero_kv.zh;
              state.art_spec.prompts.hero_kv.en = rRev.revised.hero_kv_en || state.art_spec.prompts.hero_kv.en;
            }
            state.design_statement = rRev.revised.design_statement || state.design_statement;
            if (rRev.dialogue) appendFeed(rRev.dialogue);
          }
        }
      }

      // Atomic Step 5: Deterministic Validated SVG Emblem
      if (optSvg) {
        setProgress(82, '✒️ 矢量图形器正在编译原生可换色 SVG 品牌印记…');
        const rSvg = await apiPost('/api/ai/team/step', {
          step: 'produce_svg', direction: lockedDir, art_spec: state.art_spec,
          model: dialog.querySelector('#tm-m-art').value, allow_cloud: allowCloud,
        });
        if (rSvg.ok) {
          state.svg = rSvg.svg || '';
          state.svg_title = rSvg.svg_title || `${lockedDir.name} · 矢量印记`;
          if (rSvg.dialogue) appendFeed(rSvg.dialogue);
        }
      }

      // Atomic Step 6: Parametric 3D Blank Model
      if (opt3d) {
        setProgress(88, '🧊 3D 引擎正在生成 720° 可旋转概念白模…');
        const r3d = await apiPost('/api/ai/text-to-3d', {
          cid: CID, prompt: `${lockedDir.name} ${lockedDir.visual_motif || ''}`, provider: 'parametric_blank',
        });
        if (r3d.ok) {
          state.model3d = r3d;
          appendFeed({
            role: '🧊 3D 建模器', model: 'Trimesh / 720° GLB',
            time: new Date().toTimeString().slice(0, 8),
            text: `已生成 720° 概念白模「${r3d.name}」（${(r3d.faces || 0).toLocaleString()} 面 · ${r3d.size_kb} KB）。`,
          });
        }
      }

      // Atomic Step 7 (P2 Tool Chain): Cutout -> Lineart -> 4 Merch Mockups on Hero Image
      state.processedAssets = { cutout: null, lines: null, mockups: [] };
      if (optChain && heroImgId) {
        const heroNode = studioNode(heroImgId);
        if (heroNode?.img) {
          setProgress(92, '🛠️ 工具链执行器正在自动处理主图（发丝抠图 → 手绘线稿 → 4 件周边样机）…');
          const rCut = await apiPost('/api/ai/hq-cutout', { cid: CID, img: heroNode.img, model: 'isnet-general-use', defringe: 1, shadow: true }).catch(() => null);
          if (rCut?.ok) state.processedAssets.cutout = rCut;
          const rLin = await apiPost('/api/ai/extract-lines', { cid: CID, img: heroNode.img, transparent: true }).catch(() => null);
          if (rLin?.ok) state.processedAssets.lines = rLin;
          try {
            const imgObj = await studioLoadImage(studioImageUrl(heroNode.img));
            for (const key of ['cotton', 'linen', 'glaze', 'kraft']) {
              const preset = STUDIO_MOCKUPS[key];
              if (!preset) continue;
              const scene = await studioPhotoScene(preset, imgObj, { fit: 'contain', zoom: 0.92, dx: 0, dy: 0, ink: 0.95, white: true });
              const file = await studioPng(scene, `${preset.label}_${lockedDir.name}`);
              const asset = await uploadFileboxAsset(file, CID);
              state.processedAssets.mockups.push({ label: preset.label, img: asset.image, asset });
            }
          } catch {}
          appendFeed({
            role: '🛠️ 工具链执行器', model: 'ISNet + OpenCV + 样机引擎',
            time: new Date().toTimeString().slice(0, 8),
            text: `已自动产出：${state.processedAssets.cutout ? '发丝高精抠图 ✓ ' : ''}${state.processedAssets.lines ? '手绘线稿过程图 ✓ ' : ''}${state.processedAssets.mockups.length ? `${state.processedAssets.mockups.length} 件文创周边样机 ✓` : ''}`,
          });
        }
      }

      setStepBadge(4);
      setProgress(100, '✅ 全部原子任务完成，随时可一键整齐落入画布！');
      const scoreTxt = state.review ? `评委 ${state.review.total_score}/100 分 · ` : '';
      dialog.querySelector('#tm-summary-badge').textContent = `✅ ${scoreTxt}方案 + 色卡 + Prompt + 说明${state.svg ? ' + SVG' : ''}${state.model3d ? ' + 3D' : ''}${dialog.querySelector('#tm-opt-boards').checked ? ' + 6页展板' : ''} 已就绪`;
      footerEl.style.display = 'flex';
    } catch (e) {
      errEl.textContent = e.message;
      setProgress(0, '❌ 流水线执行中断：' + e.message);
    } finally {
      state.running = false;
      runBtn.disabled = false; runBtn.textContent = '⚡ 重新运行流水线';
    }
  };

  // STEP 4: Deterministic Canvas Layout Executor
  dialog.querySelector('#tm-place-all').onclick = () => {
    const lockedDir = state.directions[state.selectedIdx];
    if (!lockedDir || !state.art_spec) return;
    const placeBoards = dialog.querySelector('#tm-opt-boards').checked;
    dialog.close();
    executeTeamDeliverablesToCanvas(state, lockedDir, placeBoards);
  };
}

function executeTeamDeliverablesToCanvas(state, lockedDir, placeBoards = true) {
  const palette = state.art_spec?.palette || lockedDir.palette || ['#C8102E', '#1E3A5F', '#EAB308', '#FAF7F2', '#172033'];
  // Find open spot to the right of existing nodes so nothing gets overwritten
  let maxRight = 0, baseTop = 120;
  for (const n of BOARD.nodes) {
    const b = getNodeBox(n);
    if (isFinite(b.x + b.w)) maxRight = Math.max(maxRight, b.x + b.w);
  }
  const ox = BOARD.nodes.length ? Math.round(maxRight + 140) : 120;
  const oy = baseTop;

  const baseSnap = typeof canvasHistorySnapshot === 'function' ? canvasHistorySnapshot() : null;
  const baseUndoLen = typeof UNDO_STACK !== 'undefined' ? UNDO_STACK.length : -1;
  pushHistory();

  // 1. Grouping frame for the AI Creative Team Package
  const grpId = addGroupFrame({ x: ox + 560, y: oy + 360 }, 1140, 740, `🤖 AI 创作团队方案 · ${lockedDir.name}`, palette[0]);

  // 2. Locked Direction + Judge Score Card
  const scoreLines = state.review
    ? `\n\n【⚖️ 评委评分：${state.review.total_score}/100】\n` +
      (state.review.scores || []).map(s => `· ${s.criterion}：${s.score}分（${s.comment}）`).join('\n') +
      (state.review.issues?.length ? `\n【重点避坑】${state.review.issues.join('；')}` : '')
    : '';
  const dirId = addStudioNode({
    type: 'note', color: palette[0],
    title: `🎯 锁定方案：${lockedDir.name}`,
    text: `【3秒标语】${lockedDir.tagline_3s}\n【定位】${lockedDir.positioning}\n【视觉母题】${lockedDir.visual_motif}\n【硬约束】${(state.constraints || []).join(' / ')}${scoreLines}`,
    x: ox + 28, y: oy + 54, w: 340,
  });

  // 3. Brand 5-Color Palette Card
  const palId = addPaletteCard(palette, `🎨 ${lockedDir.name} · 60/30/10 配色`, { x: ox + 400 + 130, y: oy + 54 + 60 });
  const palNode = studioNode(palId);
  if (palNode) { palNode.x = ox + 394; palNode.y = oy + 54; palNode.text = state.art_spec.color_roles || ''; }
  addStudioWire(dirId, palId, false);

  // 4. Font & Craft Material Card
  const fmId = addStudioNode({
    type: 'fontmat', color: palette[1],
    title: '🔤 授权字体与工艺规范',
    titleFont: state.art_spec.title_font || '思源黑体',
    bodyFont: state.art_spec.body_font || '阿里巴巴普惠体',
    materials: state.art_spec.materials || ['特种压纹纸', '局部烫金', '击凸'],
    notes: '以上字体均为免费商用白名单，导出前可直接一键过字体合规检查。',
    x: ox + 394, y: oy + 245, w: 310,
  });
  addStudioWire(dirId, fmId, false);

  // 5. 350-Word Competition Design Statement Markdown Card
  const stmtId = addStudioNode({
    type: 'markdown', color: '#059669',
    title: `📝 参赛设计说明（${(state.design_statement || '').length}字）`,
    text: state.design_statement || '',
    x: ox + 730, y: oy + 54, w: 380,
  });
  addStudioWire(dirId, stmtId, false);

  // 6. Hero KV & IP/Product Prompt Cards
  const heroP = state.art_spec?.prompts?.hero_kv || {};
  const ipP = state.art_spec?.prompts?.ip_product || {};
  const p1Id = addStudioNode({
    type: 'prompt', color: '#7c3aed',
    title: '✨ 主视觉 KV 生图 Prompt',
    prompt: [heroP.zh, heroP.en].filter(Boolean).join('\n\n'),
    negative: heroP.negative || '文字, 水印, 模糊',
    params: '--ar 16:9 --stylize 250',
    x: ox + 28, y: oy + 395, w: 340,
  });
  addStudioWire(dirId, p1Id, false);

  const p2Id = addStudioNode({
    type: 'prompt', color: '#2563eb',
    title: '✨ 主体 / IP 白底图 Prompt',
    prompt: [ipP.zh, ipP.en].filter(Boolean).join('\n\n'),
    negative: ipP.negative || '复杂背景, 文字, 水印',
    params: '--ar 1:1 --white-bg',
    x: ox + 394, y: oy + 440, w: 310,
  });
  addStudioWire(dirId, p2Id, false);

  // 7. Native Editable SVG Brand Emblem
  if (state.svg && typeof addVector === 'function') {
    const svgId = addVector(state.svg, state.svg_title || `${lockedDir.name} · 矢量印记`, { x: ox + 870, y: oy + 520 }, 240);
    const svgNode = studioNode(svgId);
    if (svgNode) { svgNode.x = ox + 730; svgNode.y = oy + 440; }
    if (svgId) addStudioWire(dirId, svgId, false);
  }

  // 8. 720° 3D Concept Model Card
  if (state.model3d?.url && typeof spawnModel3dNode === 'function') {
    const id3d = spawnModel3dNode(state.model3d, { x: ox + 1320, y: oy + 200 });
    if (id3d) addStudioWire(dirId, id3d, false);
  }

  // 9. AI Disclosure Compliance Log Card (for competition originality verification)
  const logLines = (state.transcript || []).map(t => `- **${t.time} ${t.role}**（${t.model || '本机'}）：${t.text}`).join('\n');
  addStudioNode({
    type: 'markdown', color: '#475569',
    title: '📜 AI 辅助创作流程时间线（合规留痕）',
    text: `# AI 辅助创作过程记录\n\n- 锁定作品方向：**${lockedDir.name}**\n- 生成时间：${new Date().toLocaleString('zh-CN')}\n\n## 角色协作与人工拍板实录\n${logLines}`,
    x: ox + 1170, y: oy + 395, w: 360,
  });

  // 10. Processed Tool-Chain Images (Cutout / Lineart / 4 Merch Mockups)
  const pa = state.processedAssets || {};
  let imgX = ox + 1560;
  if (pa.cutout?.rel) {
    addStudioNode({ type: 'image', img: pa.cutout.rel, title: `${lockedDir.name} · 发丝抠图`, badge: '发丝高精抠图', frameless: true, cutout: true, x: imgX, y: oy + 54, w: 260, angle: 0 });
    imgX += 290;
  }
  if (pa.lines?.rel) {
    addStudioNode({ type: 'image', img: pa.lines.rel, title: `${lockedDir.name} · 手绘线稿过程`, badge: '创作过程线稿', frameless: true, cutout: true, x: imgX, y: oy + 54, w: 260, angle: 0 });
  }
  (pa.mockups || []).forEach((m, i) => {
    addStudioNode({
      type: 'image', img: m.img, originalAsset: m.asset,
      title: `${lockedDir.name} · ${m.label}`, badge: '自动周边样机', frameless: true,
      x: ox + 1560 + (i % 2) * 280, y: oy + 360 + Math.floor(i / 2) * 280, w: 260, angle: 0,
    });
  });

  // 11. Auto-Build P01–P06 Six-Page Competition Artboard Deck (3x2 Grid Below Group)
  if (placeBoards && state.storyboard?.length && typeof makeStudioArtboard === 'function') {
    const bw = 960, bh = 540, gapX = 56, gapY = 86;
    const deckTop = oy + 820;
    state.storyboard.forEach((pg, idx) => {
      const bx = ox + (idx % 3) * (bw + gapX);
      const by = deckTop + Math.floor(idx / 3) * (bh + gapY);
      const lead = [pg.subtitle, ...(pg.bullets || [])].filter(Boolean).join('  ·  ');
      const footer = `${lockedDir.name}  |  ${state.art_spec.title_font || '思源黑体'} · 300DPI 参赛提案`;
      const safeLayout = (typeof STUDIO_LAYOUTS !== 'undefined' && STUDIO_LAYOUTS[pg.layout]) ? pg.layout : 'compare';
      const ab = makeStudioArtboard(
        { x: bx, y: by }, bw, bh,
        `${pg.code} · ${pg.title}`,
        safeLayout,
        [pg.title, safeLayout, lead, pg.slots || ['视觉画面'], footer],
        idx,
      );
      if (ab) ab.bgKey = 'paper';
    });
  }

  // Sync Brand Kit automatically with locked palette & fonts
  STORE.brandKit = {
    ...(STORE.brandKit || {}),
    colors: [...palette],
    primaryFont: state.art_spec.title_font || '思源黑体',
    bodyFont: state.art_spec.body_font || '阿里巴巴普惠体',
  };

  // Collapse intermediate sub-node history snapshots so 1 single Ctrl+Z undoes the entire AI Team placement
  if (typeof UNDO_STACK !== 'undefined' && baseUndoLen >= 0) {
    UNDO_STACK.splice(baseUndoLen);
    if (baseSnap) UNDO_STACK.push(baseSnap);
  }
  renderAll();
  saveDebounced();
  if (typeof focusWorkspaceNode === 'function') setTimeout(() => focusWorkspaceNode(grpId, 0.72), 80);
  toast(`✅ AI 创作团队已完成「${lockedDir.name}」全部落画布排布！`);
}
