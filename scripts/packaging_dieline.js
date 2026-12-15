// Draft tuck-end carton geometry and white-sample records, in millimetres.
const CARTON_STYLES = { straight:'同向直插盒', reverse:'反向插口盒' };
const CARTON_FACES = ['背面', '左侧', '正面', '右侧'];
const CARTON_CRAFT = {
  foil:{label:'烫金', color:'#a76504'},
  uv:{label:'局部 UV', color:'#714ab9'},
  emboss:{label:'击凸', color:'#08745d'},
  deboss:{label:'压凹', color:'#b54465'},
};
const CARTON_DEFAULTS = {
  style:'straight', width:80, depth:40, height:120, glue:14, tuck:12, dust:20, clearance:2,
  version:'结构V1', stock:'', zones:[],
};
const CARTON_FIELDS = [
  ['width','正面宽',12,600], ['depth','侧面深',10,400], ['height','盒身高',12,900],
  ['glue','粘口宽',4,80], ['tuck','插舌深',3,80], ['dust','防尘翼深',3,160], ['clearance','工艺避线',0,25],
];

function cartonGeometry(plan) {
  if (!Object.hasOwn(CARTON_STYLES, plan.style)) throw new Error('请选择盒型');
  for (const [field, name, min, max] of CARTON_FIELDS) {
    if (!Number.isFinite(plan[field]) || plan[field] < min || plan[field] > max) {
      throw new Error(`${name}应在 ${min}–${max} mm 之间`);
    }
  }
  const {width,depth,height,glue,tuck,dust} = plan;
  if (dust > width / 2) throw new Error('两侧防尘翼过深，会在盒口相互重叠');
  if (tuck >= height) throw new Error('插舌深度须小于盒身高度');
  if (glue >= depth) throw new Error('粘口宽度须小于侧面深度');
  const pad = 4;
  const extension = Math.max(depth + tuck, dust);
  const top = pad + extension, bottom = top + height;
  const edge = [pad + glue];
  for (const span of [width,depth,width,depth]) edge.push(edge.at(-1) + span);
  const faces = CARTON_FACES.map((label,i) => ({label,x:edge[i],y:top,w:edge[i+1]-edge[i],h:height}));
  const folds = edge.slice(0,4).map(x => [x,top,x,bottom]);
  const tabFaces = { top:0, bottom:plan.style === 'straight' ? 0 : 2 };
  const outlineEdge = (y, sign, tuckFace) => {
    const route = [[edge[0],y]];
    faces.forEach((face,i) => {
      const left = face.x, right = left + face.w;
      if (i === tuckFace) {
        const inset = Math.min(2.5,face.w * 0.09);
        const foldY = y + sign*depth;
        const tipY = foldY + sign*tuck;
        const taper = Math.min(3,tuck * 0.3);
        route.push([left,foldY],[left+inset,foldY],[left+inset+taper,tipY],
          [right-inset-taper,tipY],[right-inset,foldY],[right,foldY]);
        folds.push([left,y,right,y],[left+inset,foldY,right-inset,foldY]);
      } else if (i % 2 === 1) {
        const inset = Math.min(face.w * 0.18,dust * 0.35);
        route.push([left+inset,y+sign*dust],[right-inset,y+sign*dust]);
        folds.push([left,y,right,y]);
      }
      route.push([right,y]);
    });
    return route;
  };
  const lid = outlineEdge(top,-1,tabFaces.top);
  const base = outlineEdge(bottom,1,tabFaces.bottom);
  const bevel = Math.min(glue/2,height/4);
  const gluePoly = [[edge[0],top],[edge[0],bottom],[pad,bottom-bevel],[pad,top+bevel]];
  return {w:edge.at(-1)+pad,h:bottom+extension+pad,faces,folds,gluePoly,tabFaces,
    outline:[...lid,...base.reverse(),...gluePoly.slice(2)]};
}

function cartonRect(zone, geometry) {
  if (!Object.hasOwn(CARTON_CRAFT,zone.role) || !Number.isInteger(zone.face) ||
      !geometry.faces[zone.face] || ![zone.x,zone.y,zone.w,zone.h].every(Number.isFinite) ||
      zone.w <= 0 || zone.h <= 0 || [zone.x,zone.y,zone.w,zone.h].some(value => Math.abs(value) > 2000)) {
    return null;
  }
  const face = geometry.faces[zone.face];
  return { x:face.x+zone.x, y:face.y+zone.y, w:zone.w, h:zone.h };
}

function rectIntersectsPolygon(rect, polygon) {
  const rectangle = [[rect.x,rect.y],[rect.x+rect.w,rect.y],[rect.x+rect.w,rect.y+rect.h],[rect.x,rect.y+rect.h]];
  const axes = [[1,0],[0,1], ...polygon.map(([x,y],i) => {
    const [xx,yy] = polygon[(i+1)%polygon.length];
    return [yy-y,x-xx];
  })];
  return axes.every(([a,b]) => {
    const first = rectangle.map(([x,y]) => a*x+b*y), second = polygon.map(([x,y]) => a*x+b*y);
    return Math.max(...first) > Math.min(...second) && Math.max(...second) > Math.min(...first);
  });
}

function cartonChecks(plan, geometry) {
  return plan.zones.flatMap((zone,i) => {
    const title = `区域 ${i+1} · ${CARTON_CRAFT[zone.role]?.label || '工艺'}`;
    const rect = cartonRect(zone,geometry);
    if (!rect) return [`${title}：请填写有效的位置和宽高。`];
    const {x,y,w,h} = rect;
    const near = geometry.folds.some(([x1,y1,x2,y2]) => x1 === x2
      ? x <= x1+plan.clearance && x+w >= x1-plan.clearance && y <= Math.max(y1,y2)+plan.clearance && y+h >= Math.min(y1,y2)-plan.clearance
      : y <= y1+plan.clearance && y+h >= y1-plan.clearance && x <= Math.max(x1,x2)+plan.clearance && x+w >= Math.min(x1,x2)-plan.clearance);
    const face = geometry.faces[zone.face];
    const issues = [];
    if (zone.x < 0 || zone.y < 0 || zone.x+zone.w > face.w || zone.y+zone.h > face.h) {
      issues.push(`${title}：超出所选盒面边界。`);
    }
    if (near) issues.push(`${title}：触及压痕或进入所填 ${plan.clearance} mm 避线区。`);
    if (rectIntersectsPolygon(rect,geometry.gluePoly)) issues.push(`${title}：进入粘口区域。`);
    return issues;
  });
}

function cartonSvg(plan, geometry, mode, layers = ['cut','crease','glue','craft']) {
  const {w,h,outline,folds,gluePoly,faces} = geometry;
  const points = list => list.map(([x,y]) => `${Number(x.toFixed(3))},${Number(y.toFixed(3))}`).join(' ');
  const structure = `
    ${layers.includes('glue') ? `<g id="glue-area"><polygon points="${points(gluePoly)}" fill="#ced7de" fill-opacity=".5" stroke="#526779" stroke-width=".24"/></g>` : ''}
    ${layers.includes('cut') ? `<g id="cut-lines"><polygon points="${points(outline)}" fill="none" stroke="#bb262b" stroke-width=".32"/></g>` : ''}
    ${layers.includes('crease') ? `<g id="crease-lines" stroke="#254da5" stroke-width=".26" stroke-dasharray="1.6 .8">${folds.map(([x1,y1,x2,y2]) =>
      `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"/>`).join('')}</g>` : ''}`;
  const craft = layers.includes('craft') ? Object.entries(CARTON_CRAFT).map(([role,{color}]) => {
    const areas = plan.zones.filter(zone => zone.role === role).map(zone => cartonRect(zone,geometry)).filter(Boolean);
    return areas.length ? `<g id="craft-${role}" fill="${color}"${mode !== 'craft' ? ' fill-opacity=".4"' : ''}>${areas.map(rect =>
      `<rect x="${rect.x}" y="${rect.y}" width="${rect.w}" height="${rect.h}"/>`).join('')}</g>` : '';
  }).join('') : '';
  const labels = mode === 'preview' ? `<g text-anchor="middle" fill="#334155" font-size="${Math.min(5,plan.depth/4)}">${faces.map(face =>
    `<text x="${face.x+face.w/2}" y="${face.y+face.h/2}">${face.label}</text>`).join('')}</g>` : '';
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}mm" height="${h}mm" viewBox="0 0 ${w} ${h}" role="img">
    <title>${esc(CARTON_STYLES[plan.style] + ' · ' + plan.version)}</title>
    <desc>${mode === 'craft' ? '矩形工艺标注，四色和专色由印厂复核。' : '纸盒结构校样，尺寸以毫米计，生产前须以纸材实物试装及印厂确认结果为准。'}</desc>
    ${mode === 'craft' ? '' : structure}${mode === 'structure' ? '' : craft}${labels}
  </svg>`;
}

function cartonDownload(plan, geometry, mode) {
  const suffix = mode === 'craft' ? '工艺区域' : '刀模校样';
  downloadLocalBlob(new Blob([cartonSvg(plan,geometry,mode)],{type:'image/svg+xml'}),
    `${CARTON_STYLES[plan.style]}_${plan.version || '结构V1'}_${suffix}.svg`);
}

function openCartonPlanner(nodeId = '') {
  const board = BOARD;
  const source = board.nodes.find(n => n.id === nodeId)?.packagingPlan;
  let plan = structuredClone(source || board.packagingPlan || CARTON_DEFAULTS);
  const revisions = board.packagingRevisions || [];
  const dialog = showWorkflowDialog('包装刀模与白样', `
    <form id="carton-planner">
      <p class="carton-intro">以展开面板的毫米尺寸出结构校样。纸厚补偿、开合与上机容差由承印厂复核。</p>
      ${revisions.length ? `<label class="carton-revision">已核签版本 <select name="revision"><option value="">查看当前结构</option>${revisions.map((row,i) =>
        `<option value="${i}">${esc(row.version)}</option>`).join('')}</select></label>` : ''}
      <fieldset class="carton-fields carton-dimensions">
        <legend>结构与尺寸</legend><div class="workflow-grid">
        <label>盒型 <select name="style">${Object.entries(CARTON_STYLES).map(([key,label]) =>
          `<option value="${key}">${label}</option>`).join('')}</select></label>
        ${CARTON_FIELDS.map(([field,name,min,max]) =>
          `<label>${name} mm <input name="${field}" type="number" min="${min}" max="${max}" step="0.1" required></label>`).join('')}
        <label>结构版本 <input name="version" maxlength="40" required></label>
        <label>纸材与纸厚 <input name="stock" maxlength="180" placeholder="按印厂确认值填写"></label></div>
      </fieldset>
      <details class="carton-craft"><summary>工艺区域</summary>
        <p>以所选盒面左上角为原点，填入矩形区域的位置和尺寸，单位为 mm。</p>
        <div id="carton-zones"></div><button class="pill-btn soft" type="button" data-action="add-zone">添加工艺区域</button>
      </details>
      <section class="carton-inspector">
        <div class="workflow-actions">${[['cut','裁切线'],['crease','压痕线'],['glue','粘口'],['craft','工艺']].map(([key,title]) =>
          `<label class="workflow-check"><input type="checkbox" name="layers" value="${key}" checked>${title}</label>`).join('')}</div>
        <div class="carton-preview" id="carton-preview"></div>
        <div id="carton-checks" class="production-results" aria-live="polite"></div>
      </section>
      <details class="carton-record"><summary id="carton-sign-summary">白样核签</summary>
      <fieldset class="carton-fields carton-sign"><legend>实物试装记录</legend>
        <div class="workflow-grid">
          <label>核签人 <input name="signer" maxlength="100"></label>
          <label>核签日期 <input name="signed_date" type="date"></label>
          <label>白样编号或凭证路径 <input name="proof" maxlength="240"></label>
        </div>
        <label class="workflow-check"><input name="fitted" type="checkbox">已用实际产品试装并核对开合</label>
        <button class="pill-btn soft" type="button" data-action="sign">记录核签并锁定版本</button>
      </fieldset></details>
      <div class="workflow-actions carton-actions">
        <button class="pill-btn primary" type="button" data-action="save">保存结构</button>
        <button class="pill-btn soft" type="button" data-action="canvas">放入画布</button>
        <button class="pill-btn soft" type="button" data-action="structure">下载刀模 SVG</button>
        <button class="pill-btn soft" type="button" data-action="craft">下载工艺 SVG</button>
        <button class="pill-btn soft" type="button" data-action="revise" hidden>创建新修订</button>
      </div>
      <p class="workflow-error" role="alert"></p>
    </form>`);
  const form = dialog.querySelector('form');
  const zones = form.querySelector('#carton-zones');
  const checks = form.querySelector('#carton-checks');
  const error = form.querySelector('.workflow-error');
  const fields = form.querySelector('.carton-fields');
  const signFields = form.querySelector('.carton-sign');
  const inputs = form.elements;
  let geometry = null;
  let issues = [];

  function zoneRows() {
    zones.innerHTML = plan.zones.map((zone,i) => `<fieldset class="carton-zone" data-zone="${i}" ${plan.signoff ? 'disabled' : ''}>
      <legend>区域 ${i+1}</legend>
      <label>工艺 <select data-prop="role">${Object.entries(CARTON_CRAFT).map(([key,{label}]) =>
        `<option value="${key}" ${zone.role===key?'selected':''}>${label}</option>`).join('')}</select></label>
      <label>盒面 <select data-prop="face">${CARTON_FACES.map((label,key) =>
        `<option value="${key}" ${zone.face===key?'selected':''}>${label}</option>`).join('')}</select></label>
      ${[['x','横向'],['y','纵向'],['w','宽'],['h','高']].map(([key,label]) =>
        `<label>${label}<input data-prop="${key}" type="number" step="0.1" value="${Number.isFinite(zone[key]) ? zone[key] : ''}"></label>`).join('')}
      <button class="pill-btn" type="button" data-action="remove-zone" aria-label="删除工艺区域 ${i+1}">移除</button>
    </fieldset>`).join('');
    form.querySelector('[data-action="add-zone"]').disabled = !!plan.signoff || plan.zones.length >= 20;
  }

  function readFields() {
    if (plan.signoff) return;
    for (const [key] of CARTON_FIELDS) plan[key] = inputs[key].valueAsNumber;
    for (const key of ['style','version','stock']) plan[key] = inputs[key].value.trim();
    plan.zones = [...zones.querySelectorAll('[data-zone]')].map(row => Object.fromEntries(
      [...row.querySelectorAll('[data-prop]')].map(input => {
        const key = input.dataset.prop;
        return [key,key === 'role' ? input.value : input.tagName === 'SELECT' ? Number(input.value) : input.valueAsNumber];
      })
    ));
  }

  function refresh() {
    readFields();
    geometry = null;
    const preview = form.querySelector('#carton-preview');
    const layers = [...form.querySelectorAll('[name=layers]:checked')].map(input => input.value);
    try {
      geometry = cartonGeometry(plan);
      issues = cartonChecks(plan,geometry);
      preview.innerHTML = cartonSvg(plan,geometry,'preview',layers);
      checks.innerHTML = `<p>展开校样 ${geometry.w.toFixed(1)} × ${geometry.h.toFixed(1)} mm，含四周查看留边。</p>` +
        (issues.length ? `<ul class="production-alert">${issues.map(issue => `<li>${esc(issue)}</li>`).join('')}</ul>`
                       : plan.zones.length ? '<p>当前矩形工艺区通过盒面、压痕避让和粘口检查。</p>' : '<p>尚未登记工艺区域。</p>');
    } catch (err) {
      checks.textContent = err.message;
      preview.innerHTML = '';
    }
    const invalidZones = geometry && plan.zones.some(zone => !cartonRect(zone,geometry));
    for (const action of ['save','sign','canvas','structure','craft']) {
      form.querySelector(`[data-action="${action}"]`).disabled = !geometry ||
        (action === 'sign' && (issues.length > 0 || !!plan.signoff)) ||
        (action === 'canvas' && invalidZones) || (action === 'craft' && (!plan.zones.length || invalidZones));
    }
  }

  function loadPlan(next) {
    plan = structuredClone(next);
    for (const [key] of CARTON_FIELDS) inputs[key].value = plan[key];
    for (const key of ['style','version','stock']) inputs[key].value = plan[key] || '';
    inputs.signer.value = plan.signoff?.signer || '';
    inputs.signed_date.value = plan.signoff?.date || '';
    inputs.proof.value = plan.signoff?.proof || '';
    inputs.fitted.checked = !!plan.signoff;
    fields.disabled = signFields.disabled = !!plan.signoff;
    form.querySelector('[data-action="revise"]').hidden = !plan.signoff;
    form.querySelector('#carton-sign-summary').textContent = plan.signoff
      ? `白样已核签 · ${plan.signoff.date} · ${plan.signoff.signer}` : '白样待核签';
    zoneRows();
    refresh();
  }

  function persist(snapshot) {
    if (board !== BOARD) throw new Error('方案已经切换，请重新打开刀模工具');
    if (board.packagingPlan?.signoff && board.packagingPlan.version !== snapshot.version) {
      for (const id of Object.keys(board.productionChecks || {})) {
        if (/^commercial-(visual|mockup|delivery)-/.test(id)) board.productionChecks[id] = false;
      }
      board.printHandoff = [];
      if (board.productionChecks) board.productionChecks.print = false;
    }
    board.packagingPlan = structuredClone(snapshot);
    board.productionChecks ||= {};
    board.productionChecks['commercial-1'] = !!snapshot.signoff;
    refreshWorkflow();
    saveDebounced();
  }

  form.addEventListener('submit',event => event.preventDefault());
  form.addEventListener('input',event => {
    if (event.target.closest('.carton-fields,.carton-zone') || event.target.name === 'layers') refresh();
  });
  if (inputs.revision) inputs.revision.onchange = () =>
    loadPlan(inputs.revision.value ? revisions[Number(inputs.revision.value)] : board.packagingPlan || CARTON_DEFAULTS);
  form.addEventListener('click',event => {
    const button = event.target.closest('[data-action]');
    if (!button || button.disabled) return;
    const action = button.dataset.action;
    error.textContent = '';
    try {
      if (action === 'add-zone' || action === 'remove-zone') {
        readFields();
        if (action === 'add-zone') {
          plan.zones.push({role:'foil',face:2,x:8,y:8,w:Math.max(1,Math.min(plan.width-16,35)),h:16});
        } else {
          plan.zones.splice(Number(button.closest('[data-zone]').dataset.zone),1);
        }
        zoneRows();
        refresh();
        return;
      }
      if (action === 'revise') {
        const changed = {...plan,version:plan.version.slice(0,36)+'-修订'};
        delete changed.signoff;
        loadPlan(changed);
        return;
      }
      refresh();
      if (!geometry || !plan.version) throw new Error('请检查盒型参数并填写结构版本');
      if (action === 'sign') {
        if (!plan.stock) throw new Error('请先填写印厂确认的纸材与纸厚');
        if (issues.length) throw new Error('请先处理工艺避让问题');
        const signer = inputs.signer.value.trim(), date = inputs.signed_date.value, proof = inputs.proof.value.trim();
        if (!signer || !date || !proof || !inputs.fitted.checked) throw new Error('请填写核签人、日期、白样凭证，并确认实物试装');
        if (revisions.some(row => row.version === plan.version)) throw new Error('此版本已有核签记录，请填写新的版本号');
        const signed = {...plan,signoff:{signer,date,proof}};
        persist(signed);
        board.packagingRevisions = [...revisions,structuredClone(signed)];
        saveDebounced();
        openCartonPlanner();
      } else if (action === 'save') {
        persist(plan);
        toast('结构参数已保存');
      } else if (action === 'canvas') {
        const id = addVector(cartonSvg(plan,geometry,'combined'), CARTON_STYLES[plan.style]+' · '+plan.version, centerWorldPos(),450);
        const node = board.nodes.find(item => item.id === id);
        node.packagingPlan = structuredClone(plan);
        node.locked = true;
        renderAll();
        saveDebounced();
        dialog.close();
      } else {
        cartonDownload(plan,geometry,action);
      }
    } catch (err) {
      error.textContent = err.message;
    }
  });
  loadPlan(plan);
}
