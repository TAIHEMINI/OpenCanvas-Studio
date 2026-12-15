const STORYBOARD_ARRANGEMENTS = {vertical:'纵向', horizontal:'横向', grid:'网格'};
const STORYBOARD_MAX_SIDE = 8192;
const STORYBOARD_MAX_PIXELS = 24_000_000;
const STORYBOARD_EXPORT_BYTES = 48_000_000;
const ARTBOARD_PANE_TABS = {templates:'模板',pages:'分镜与导出',layout:'图文排版',professional:'专业导出',settings:'展板设置'};
const STORY_GUIDES = {none:'无',bleed:'出血',grid3:'九宫格',golden:'黄金分割',cols12:'12 列栅格'};
const CLASSIC_ARTBOARD_LAYOUTS = {
  classic_contest:'wide',golden_split:'spread',grid_mockup:'gallery',guochao_vertical:'spread',
  evolution_3step:'sequence',hero_bleed:'hero',ip_character:'views',logo_vi_spec:'gallery',
  packaging_exploded:'sequence',magazine_editorial:'wide',bento_6grid:'gallery',
};
const A3_DECK_PAGES = [
  {title:'封面与核心概念',classic:'classic_contest'},
  {title:'设计演化与规范',classic:'evolution_3step'},
  {title:'商业应用全家桶',classic:'grid_mockup'},
];
let artboardDrawer = {tab:'templates'};

function storyPageNumber(index) { return Number.isInteger(index) ? String(index+1).padStart(2,'0') : ''; }

function storyPageOrderLabel(index) {
  return Number.isInteger(index) && BOARD.storyboard?.numberStyle === 'decimal' ? '0.'+(index+1) : storyPageNumber(index);
}

function storyPageTitle(page) {
  return String(page.title || '').replace(/^(?:P\d{2,}\s*·\s*|(?:\d{2}|0\.\d+)(?:\s*·\s*|\s+))(?=\S)/i,'').trim() || '展板';
}

function editStudioArtboardTitle(id, value) {
  const page = studioNode(id);
  const title = value.trim().slice(0,120);
  if (!page || page.locked || title === storyPageTitle(page)) return;
  if (!title) { renderAll(); return; }
  pushHistory();
  page.title = title;
  renderAll();
  saveDebounced();
}

function openArtboardDrawer(tab, options = {}) {
  if (!CID) return toast('请先打开项目');
  artboardDrawer = {tab,cid:CID,boardId:BOARD.id,...options};
  closeAllMenus();
  toggleDrawer('artboards',true);
}

function renderArtboardDrawer(panel) {
  if (!CID) {
    panel.releaseStory?.();
    panel.releaseStory = panel.refreshStory = null;
    panel.storyView = null;
    panel.textContent = '请先打开项目';
    return;
  }
  if (artboardDrawer.cid !== CID || artboardDrawer.boardId !== BOARD.id) {
    artboardDrawer = {tab:studioArtboards().length ? 'pages' : 'templates',cid:CID,boardId:BOARD.id};
  }
  if (panel.storyView === artboardDrawer && panel.storyBoard === BOARD && panel.firstElementChild) {
    panel.refreshStory?.();
    return;
  }
  panel.releaseStory?.();
  panel.releaseStory = panel.refreshStory = null;
  panel.storyView = artboardDrawer;
  panel.storyBoard = BOARD;
  const settings = artboardDrawer.targetId && studioNode(artboardDrawer.targetId)?.type === 'artboard';
  panel.innerHTML = `<nav class="story-drawer-tabs" aria-label="展板工具">${Object.entries(ARTBOARD_PANE_TABS)
    .filter(([key]) => key !== 'settings' || settings).map(([key,label]) =>
      `<button type="button" class="pill-btn" data-story-tab="${key}" aria-pressed="${key === artboardDrawer.tab}">${label}</button>`).join('')}</nav>
    <div class="story-drawer-content"></div>`;
  const content = panel.querySelector('.story-drawer-content');
  panel.querySelectorAll('[data-story-tab]').forEach(button => button.onclick = () => {
    const tab = button.dataset.storyTab;
    openArtboardDrawer(tab,{targetId:settings ? artboardDrawer.targetId : ''});
  });
  if (artboardDrawer.tab === 'pages') mountStudioLongPreview(content,panel);
  else if (artboardDrawer.tab === 'layout') mountStudioAutoLayout(content);
  else if (artboardDrawer.tab === 'professional') {
    mountProfessionalExport(content,artboardDrawer.targetId,artboardDrawer.storyboard);
    panel.releaseStory = () => document.body.append(document.getElementById('export-modal'));
  }
  else if (artboardDrawer.tab === 'settings' && settings) mountArtboardSettings(content,studioNode(artboardDrawer.targetId));
  else mountStudioTemplates(content,artboardDrawer.initialId,settings ? artboardDrawer.targetId : '');
}

function storyArrangement(board = BOARD) {
  return Object.hasOwn(STORYBOARD_ARRANGEMENTS, board.storyboard?.arrangement) ? board.storyboard.arrangement : 'vertical';
}

function storyArrangementOptions(selected = storyArrangement()) {
  return Object.entries(STORYBOARD_ARRANGEMENTS).map(([value,label]) =>
    `<option value="${value}" ${value === selected ? 'selected' : ''}>${label}</option>`).join('');
}

function storyGuideOptions(selected = 'none') {
  return Object.entries(STORY_GUIDES).map(([value,label]) =>
    `<option value="${value}" ${value === selected ? 'selected' : ''}>${label}</option>`).join('');
}

function storyPositions(pages, arrangement, start = {x:0,y:0}) {
  const columns = arrangement === 'grid' ? Math.min(3, Math.ceil(Math.sqrt(pages.length)))
    : arrangement === 'vertical' ? 1 : pages.length;
  let x = start.x, y = start.y, rowHeight = 0;
  return pages.map((page, i) => {
    if (i && i % columns === 0) {
      x = start.x; y += rowHeight + 96; rowHeight = 0;
    }
    const point = {x,y};
    x += page.w + 96;
    rowHeight = Math.max(rowHeight, page.h);
    return point;
  });
}

function storyOrderedPages(pages, arrangement) {
  if (pages.some(page => page.locked)) {
    toast('请解锁展板后再调整画布排列');
    return false;
  }
  pushHistory();
  const moving = new Set(pages.map(page => page.id));
  const members = pages.map(page => getNodesInsideContainer(page).filter(node => {
    if (moving.has(node.id)) return false;
    moving.add(node.id);
    return true;
  }));
  const start = {x:Math.min(...pages.map(page => page.x)),y:Math.min(...pages.map(page => page.y))};
  let positions = storyPositions(pages, arrangement, start);
  const other = BOARD.nodes.filter(node => !moving.has(node.id) && node.type !== 'group').map(getNodeBox);
  const collision = positions.some(({x,y}, i) => other.some(box =>
    box.x < x + pages[i].w && box.x + box.w > x && box.y < y + pages[i].h && box.y + box.h > y - 36));
  if (collision) {
    start.x = Math.max(start.x, ...other.map(box => box.x + box.w + 96));
    positions = storyPositions(pages, arrangement, start);
  }
  pages.forEach((page,i) => {
    const {x,y} = positions[i], dx = x - page.x, dy = y - page.y;
    Object.assign(page, {x,y});
    for (const node of members[i]) { node.x += dx; node.y += dy; }
  });
  setStoryPageOrder(pages,arrangement);
  renderAll();
  saveDebounced();
  return true;
}

function setStoryPageOrder(pages, arrangement = storyArrangement()) {
  BOARD.storyboard = {...BOARD.storyboard,arrangement,order:pages.map(page => page.id)};
  pages.forEach((page,index) => {
    if (!page.storyPageLabel && !/^P\d{2,}\s*·/i.test(page.title || '')) return;
    const label = studioNode(page.storyPageLabel) || getNodesInsideContainer(page).find(node =>
      node.type === 'heading' && /^P\d{2,}$/.test(node.text || '') && node.x >= page.x+page.w*.89 && node.y >= page.y+page.h*.89);
    if (label) {
      page.storyPageLabel = label.id;
      label.text = 'P'+storyPageNumber(index);
    }
  });
}

function storyTemplateBook() {
  return Object.entries(STORE.storyboardTemplates || {}).map(([id, plan]) =>
    ({id,...plan})).sort((a,b) => a.name.localeCompare(b.name,'zh-CN'));
}

function storyTemplateCards() {
  return [
    ...ARTBOARD_TEMPLATES.map(({key:id,label:name,desc}) => ({id,name,desc,
      kind:id === 'multi_a3_deck' ? 'pack' : 'classic',
      pages:id === 'multi_a3_deck' ? A3_DECK_PAGES.map(page => ({...page,layout:CLASSIC_ARTBOARD_LAYOUTS[page.classic]}))
        : [{layout:CLASSIC_ARTBOARD_LAYOUTS[id] || '',classic:id}]})),
    ...Object.entries(STUDIO_LAYOUTS).map(([id,[name]]) => ({id,name,kind:'layout',pages:[{layout:id}]})),
    ...Object.entries(STUDIO_PACKS).map(([id,{label,pages}]) =>
      ({id,name:label,kind:'pack',pages:pages.map(([title,layout,,captions]) => ({title,layout,captions}))})),
    ...storyTemplateBook().map(plan => ({...plan, kind:'saved'})),
  ];
}

function storyLayoutSketch(page) {
  const boxes = page.boxes?.map(box => [box.x,box.y,box.w,box.h,box.kind]) || (page.layout ?
    [[.045,.06,.55,.07,'heading'], ...STUDIO_LAYOUTS[page.layout][1].map(([x,y,w,h]) =>
      [.045+x*.91,.22+y*.69,w*.91,h*.69,'art-slot'])] : []);
  return `<span class="story-sketch" aria-hidden="true" style="aspect-ratio:${page.w || 16}/${page.h || 9}">${boxes.slice(0,18).map(
    ([x,y,w,h,kind]) => `<i class="${kind === 'heading' ? 'story-sketch-text' : ''}" style="left:${x*100}%;top:${y*100}%;width:${w*100}%;height:${h*100}%"></i>`).join('')}</span>`;
}

function storyValidSize(w,h) {
  return Number.isInteger(w) && Number.isInteger(h) && w >= 320 && h >= 320 &&
    Math.max(w,h) <= STORYBOARD_MAX_SIDE && w*h <= STORYBOARD_MAX_PIXELS;
}

function storyApplySavedLayout(page, source) {
  page.bgKey = source.bgKey || 'white';
  for (const box of source.boxes) {
    const node = {id:studioNodeId(),type:box.kind,x:Math.round(page.x+box.x*page.w),
      y:Math.round(page.y+box.y*page.h),w:Math.max(16,Math.round(box.w*page.w)),z:++TOP_Z};
    if (box.kind === 'heading') {
      Object.assign(node,box.style,{text:box.label,fontSize:Math.max(8,Math.round(box.fontSize*Math.min(page.w,page.h)))});
    } else Object.assign(node,{title:box.label,h:Math.max(16,Math.round(box.h*page.h))});
    BOARD.nodes.push(node);
  }
}

function openStudioArtboard(initialId = '', targetId = '') {
  openArtboardDrawer('templates',{initialId,targetId});
}

function mountStudioTemplates(panel, initialId = '', targetId = '') {
  const board = BOARD;
  const target = targetId && board.nodes.find(node => node.id === targetId && node.type === 'artboard');
  if (target?.locked) return toast('请先解锁展板');
  const templates = storyTemplateCards().filter(card => !target || card.pages.length === 1);
  let selected = templates.find(template => template.id === initialId) || templates[0];
  let category = selected.kind;
  panel.innerHTML = `
    ${target ? `<div class="story-target">套用至 ${esc(storyPageTitle(target))}<button class="pill-btn" type="button" data-new>新建展板</button></div>` : ''}
    <div class="story-template-tabs workflow-actions" aria-label="模板分类">
      <button type="button" class="pill-btn" data-kind="classic">原版模板</button>
      <button type="button" class="pill-btn" data-kind="layout">基础布局</button>
      ${target?'':'<button type="button" class="pill-btn" data-kind="pack">分镜套装</button>'}
      <button type="button" class="pill-btn" data-kind="saved">我的模板</button>
    </div>
    <div class="story-template-grid"></div>
    <form class="story-template-form story-fields"><div class="workflow-grid">
      ${target ? '<label class="workflow-check"><input type="checkbox" name="replace"> 清空板内内容后套用</label>' : `
        <label class="story-wide">尺寸 <select name="preset"><option value="">自定义像素</option>${ARTBOARD_PRESETS.map(preset =>
          `<option value="${preset.key}">${esc(preset.label)} · ${esc(preset.spec)}</option>`).join('')}</select></label>
        <label>宽度（px） <input name="width" type="number" min="320" max="${STORYBOARD_MAX_SIDE}" required></label>
        <label>高度（px） <input name="height" type="number" min="320" max="${STORYBOARD_MAX_SIDE}" required></label>
        <label class="story-wide">展板名称 <input name="title" maxlength="120" value="新建展板"></label>
        <label>画布排列 <select name="arrangement">${storyArrangementOptions()}</select></label>
        <label data-count>张数 <input name="count" type="number" min="1" max="40" value="1" required></label>
        <label>底色 <select name="background">${ARTBOARD_BGS.map(bg => `<option value="${bg.key}">${bg.label}</option>`).join('')}</select></label>
        <label>参考线 <select name="guides">${storyGuideOptions()}</select></label>`}
    </div><p data-template-note></p><details data-template-outline hidden><summary>查看分镜目录</summary><ol class="studio-story-list"></ol></details>
    <p class="workflow-error" role="alert"></p><div class="workflow-actions">
      <button class="pill-btn primary" data-create></button>
      <button type="button" class="pill-btn" data-delete-template hidden>删除此模板</button>
    </div></form>`;
  const form = panel.querySelector('form'), grid = panel.querySelector('.story-template-grid');
  if (target) panel.querySelector('[data-new]').onclick = () => openStudioArtboard(selected?.id || '');
  else {
    if (productionMode() === 'standard') form.elements.guides.value = 'cols12';
    form.elements.preset.onchange = () => {
      const preset = ARTBOARD_PRESETS.find(item => item.key === form.elements.preset.value);
      if (preset) { form.elements.width.value = preset.w; form.elements.height.value = preset.h; }
    };
    for (const key of ['width','height']) form.elements[key].oninput = () => { form.elements.preset.value = ''; };
  }
  function renderTemplates(resetSize) {
    const choices = templates.filter(template => template.kind === category ||
      category === 'classic' && template.id === 'multi_a3_deck');
    panel.querySelectorAll('[data-kind]').forEach(button => button.setAttribute('aria-pressed',String(button.dataset.kind === category)));
    grid.innerHTML = choices.length ? choices.map(template =>
      `<button type="button" class="story-template-card" data-template="${esc(template.id)}" aria-pressed="${template === selected}">
        ${storyLayoutSketch(template.pages[0])}<span>${esc(template.name)}</span>
        <small>${template.pages.length > 1 ? template.pages.length+' 张' : esc(template.desc || '')}</small></button>`).join('') :
      '<p>在「分镜与导出」选中展板即可保存模板。</p>';
    const deck = selected?.id === 'multi_a3_deck';
    const requiredSize = deck || selected?.id === 'wucui' || selected?.kind === 'saved' && selected.pages.length > 1;
    if (!target) {
      if (resetSize || requiredSize) {
        const preset = deck || selected?.kind === 'classic' ? ARTBOARD_PRESETS.find(item => item.key === 'A3_V') : null;
        form.elements.preset.value = preset?.key || '';
        form.elements.width.value = preset?.w || selected?.pages[0]?.w || 2560;
        form.elements.height.value = preset?.h || selected?.pages[0]?.h || 1440;
      }
      form.elements.width.readOnly = form.elements.height.readOnly = requiredSize;
      form.elements.preset.disabled = requiredSize;
      if (selected?.arrangement || deck) form.elements.arrangement.value = selected?.arrangement || 'horizontal';
      form.elements.title.value = selected?.kind === 'saved' && selected.pages.length === 1 ? selected.pages[0].title : '新建展板';
      form.elements.title.closest('label').hidden = selected?.kind === 'pack' || selected?.pages.length > 1;
      form.querySelector('[data-count]').hidden = selected?.kind === 'pack' || selected?.pages.length > 1;
    }
    form.querySelector('[data-template-note]').textContent = requiredSize ? (deck ? '本套沿用 A3 竖版。' : selected.id === 'wucui'
      ? '本套分镜采用 2560 × 1440 px。' : '沿用模板保存时各页的尺寸。') : '';
    const outline = form.querySelector('[data-template-outline]');
    outline.hidden = !selected || selected.pages.length < 2;
    outline.querySelector('ol').innerHTML = outline.hidden ? '' : selected.pages.map(page =>
      `<li><strong>${esc(page.title)}</strong>${page.captions ? `<small>${esc(page.captions.join(' · '))}</small>` : ''}</li>`).join('');
    form.querySelector('[data-delete-template]').hidden = selected?.kind !== 'saved';
    const create = form.querySelector('[data-create]');
    create.disabled = !selected;
    create.textContent = target ? '套用版式' : selected?.pages.length > 1 ? '创建 '+selected.pages.length+' 张展板' : '创建展板';
    form.querySelector('.workflow-error').textContent = '';
  }
  panel.querySelectorAll('[data-kind]').forEach(button => button.onclick = () => {
    category = button.dataset.kind; selected = templates.find(template => template.kind === category); renderTemplates(true);
  });
  grid.onclick = event => {
    const id = event.target.closest('[data-template]')?.dataset.template;
    if (id) { selected = templates.find(template => template.id === id); renderTemplates(true); }
  };
  form.querySelector('[data-delete-template]').onclick = () => {
    if (!selected || selected.kind !== 'saved' || board !== BOARD) return;
    if (!confirm(`删除「${selected.name}」模板？`)) return;
    delete STORE.storyboardTemplates[selected.id];
    templates.splice(templates.indexOf(selected),1);
    selected = templates.find(template => template.kind === 'saved');
    saveDebounced(); renderTemplates(true);
  };
  form.onsubmit = event => {
    event.preventDefault();
    if (board !== BOARD || !selected) return;
    if (target) {
      const content = getNodesInsideContainer(target);
      const replace = form.elements.replace.checked || content.every(node => node.type === 'art-slot');
      if (!replace && content.length) {
        form.querySelector('.workflow-error').textContent = '展板已有内容。勾选清空后套用，或新建展板使用此版式。';
        return;
      }
      pushHistory();
      storyRemoveContents(content);
      if (selected.kind === 'saved') storyApplySavedLayout(target, selected.pages[0]);
      else if (selected.kind === 'classic') BOARD.nodes.push(...populateArtboardTemplate(target,selected.id));
      else if (selected.id !== 'blank') {
        const draft = makeStudioArtboard({x:target.x,y:target.y},target.w,target.h,target.title,selected.id,null,null);
        BOARD.nodes = BOARD.nodes.filter(node => node !== draft);
      }
      target.layout = ['layout','classic'].includes(selected.kind) && selected.id !== 'blank' ? selected.id : '';
      renderAll(); saveDebounced(); toast('已套用版式');
      return;
    }
    const values = new FormData(form), w = Number(values.get('width')), h = Number(values.get('height'));
    const multiple = selected.pages.length > 1;
    const count = multiple ? selected.pages.length : Number(values.get('count'));
    const title = values.get('title').trim() || '新建展板';
    const arrangement = values.get('arrangement');
    const preset = ARTBOARD_PRESETS.find(item => item.key === (selected.id === 'multi_a3_deck' ? 'A3_V' : values.get('preset')));
    const sizes = Array.from({length:count}, (_,i) =>
      selected.kind === 'saved' && multiple ? selected.pages[i] : {w,h});
    if (!sizes.every(size => storyValidSize(size.w,size.h))) {
      form.querySelector('.workflow-error').textContent = '每张展板边长需在 320–8192 px，面积上限为 2400 万像素。';
      return;
    }
    const start = findCleanArtboardPos(w);
    // Start beyond every existing object so vertical packs do not cover nearby references.
    start.x = Math.max(start.x,...BOARD.nodes.map(node => node.x + getNodeBox(node).w + 96));
    const positions = storyPositions(sizes,arrangement,start);
    const prior = studioArtboards(board);
    pushHistory();
    const pages = sizes.map(({w:pageW,h:pageH},i) => {
      const source = selected.pages[multiple ? i : 0];
      const caption = multiple ? source.title : count > 1 ? `${title} ${i+1}` : title;
      const page = makeStudioArtboard(positions[i],pageW,pageH,caption,
        selected.kind === 'saved' || source.classic ? '' : source.layout,STUDIO_PACKS[selected.id]?.pages[i],source.classic || selected.kind !== 'pack' ? null : prior.length+i);
      page.bgKey = values.get('background');
      page.guides = values.get('guides');
      if (preset) Object.assign(page,{presetKey:preset.key,pixelExact:false,specLabel:`${preset.label} · ${preset.spec}`});
      if (source.classic) { page.layout = source.classic === 'blank' ? '' : source.classic; BOARD.nodes.push(...populateArtboardTemplate(page,source.classic)); }
      if (selected.kind === 'saved') storyApplySavedLayout(page,source);
      return page;
    });
    setStoryPageOrder([...prior,...pages],arrangement);
    SELECTED = new Set([pages[0].id]);
    openArtboardDrawer('pages'); renderAll(); saveDebounced(); focusWorkspaceNode(pages[0].id);
  };
  renderTemplates(true);
}

function storyRemoveContents(contents) {
  const ids = new Set(contents.map(node => node.id));
  BOARD.nodes = BOARD.nodes.filter(node => !ids.has(node.id));
  BOARD.edges = BOARD.edges.filter(edge => !ids.has(edge.from) && !ids.has(edge.to));
  for (const id of ids) SELECTED.delete(id);
}

function clearStudioArtboard(id) {
  const page = BOARD.nodes.find(node => node.id === id && node.type === 'artboard');
  if (!page) return;
  clearStudioArtboards([page]);
}

function clearStudioArtboards(pages) {
  if (pages.some(page => page.locked)) {
    toast('请先解锁选中的展板');
    return false;
  }
  const contents = pages.flatMap(getNodesInsideContainer);
  if (!contents.length) {
    toast('选中的展板已是空白');
    return false;
  }
  pushHistory();
  storyRemoveContents(contents);
  pages.forEach(page => { page.layout = ''; });
  SELECTED = new Set(pages.map(page => page.id));
  renderAll(); saveDebounced(); toast('已清空板内内容 · Ctrl+Z 可撤销');
  return true;
}

function openStorySaveTemplate(pages) {
  if (pages[0]) openArtboardDrawer('settings',{targetId:pages[0].id,editing:'save'});
}

function mountStorySaveTemplate(panel, pages, arrangement = storyArrangement()) {
  if (!pages.length || pages.length > 40) { panel.textContent = '请选择 1–40 张展板保存为模板'; return; }
  const board = BOARD;
  const layouts = pages.map(page => ({
    title:storyPageTitle(page),w:page.w,h:page.h,bgKey:page.bgKey || 'white',
    boxes:getNodesInsideContainer(page).flatMap(node => {
      const kind = ['heading','text'].includes(node.type) ? 'heading'
        : ['art-slot','image','svg','video','insp'].includes(node.type) ? 'art-slot' : '';
      if (!kind) return [];
      const box = getNodeBox(node);
      const x = Math.max(0,(box.x-page.x)/page.w), y = Math.max(0,(box.y-page.y)/page.h);
      const w = Math.min(1-x,box.w/page.w), h = Math.min(1-y,box.h/page.h);
      const style = {};
      if (kind === 'heading') for (const key of ['fontFamily','fontWeight','color','lineHeight','letterSpacing','align','angle','vertical','italic','shadow','stroke','textStyle'])
        if (node[key] !== undefined) style[key] = node[key];
      return [{kind,x,y,w,h,style,fontSize:(Number(node.fontSize) || 24)/Math.min(page.w,page.h),
        label:kind === 'heading' ? '编辑文字' : node.type === 'art-slot' ? node.title || '置入图片' : '置入图片'}];
    }),
  }));
  panel.innerHTML = `<form class="story-fields">
    <label>模板名称 <input name="name" maxlength="70" value="${esc(pages.length === 1 ? layouts[0].title.slice(0,70) : board.name.slice(0,60)+' · 分镜')}" required></label>
    <p>保存 ${layouts.length} 张展板的尺寸、底色、文字样式和占位位置。本项目各方案都能复用。</p>
    <p class="workflow-error" role="alert"></p><button class="pill-btn primary">保存模板</button></form>`;
  const form = panel.querySelector('form');
  form.onsubmit = event => {
    event.preventDefault();
    if (board !== BOARD) return;
    const name = new FormData(form).get('name').trim();
    if (!name) return;
    if (storyTemplateBook().some(item => item.name === name)) {
      form.querySelector('.workflow-error').textContent = '已有同名模板，请换个名称。';
      return;
    }
    (STORE.storyboardTemplates ||= {})[studioNodeId()] = {name,arrangement,pages:layouts};
    saveDebounced(); panel.replaceChildren(); toast('已保存到「我的模板」');
  };
}

function openArtboardSize(id) {
  openArtboardDrawer('settings',{targetId:id,editing:'size'});
}

function mountArtboardSettings(panel,page) {
  const board = BOARD;
  panel.innerHTML = `<form class="story-fields"><fieldset ${page.locked?'disabled':''}><div class="workflow-grid">
    <label class="story-wide">展板名称 <input name="title" maxlength="120" value="${esc(storyPageTitle(page))}" required></label>
    <label>宽度（px） <input name="width" type="number" min="320" max="${STORYBOARD_MAX_SIDE}" value="${page.w}" required></label>
    <label>高度（px） <input name="height" type="number" min="320" max="${STORYBOARD_MAX_SIDE}" value="${page.h}" required></label>
    <label>底色 <select name="background">${ARTBOARD_BGS.map(bg =>
      `<option value="${bg.key}" ${bg.key === page.bgKey ? 'selected' : ''}>${bg.label}</option>`).join('')}</select></label>
    <label>参考线 <select name="guides">${storyGuideOptions(page.guides)}</select></label>
    <label class="workflow-check"><input type="checkbox" name="lock"> 锁定宽高比</label>
    </div><p>板内元素保持原位。拖动展板四角也可改变大小，按住 Shift 可等比调整。</p>
    ${page.spatial_spec?.trim_box_mm ? '<p>已登记实体裁切尺寸。若改变比例，交稿前请核对印前尺寸。</p>' : ''}
    <p class="workflow-error" role="alert"></p><button class="pill-btn primary">保存名称与尺寸</button></fieldset></form>
    <div class="workflow-actions"><button class="pill-btn" data-layout ${page.locked?'disabled':''}>套用版式</button>
      <button class="pill-btn" data-save>保存为模板</button><button class="pill-btn" data-clear ${page.locked?'disabled':''}>清空板内内容</button></div>
    <div data-save-slot></div>`;
  const form = panel.querySelector('form');
  const {width,height,lock} = form.elements;
  width.oninput = () => { if (lock.checked && width.value) height.value = Math.round(Number(width.value)*page.h/page.w); };
  height.oninput = () => { if (lock.checked && height.value) width.value = Math.round(Number(height.value)*page.w/page.h); };
  form.onsubmit = event => {
    event.preventDefault();
    if (board !== BOARD || !board.nodes.includes(page) || page.locked) return;
    const w = Number(width.value), h = Number(height.value);
    if (!storyValidSize(w,h)) {
      form.querySelector('.workflow-error').textContent = '单板面积上限为 2400 万像素。';
      return;
    }
    const {title,background,guides} = Object.fromEntries(new FormData(form));
    const name = title.trim();
    if (!name || (w === page.w && h === page.h && name === storyPageTitle(page) &&
      background === (page.bgKey || 'white') && guides === (page.guides || 'none'))) return;
    pushHistory();
    if (w !== page.w || h !== page.h) setStoryArtboardSize(page,w,h);
    const oldName = storyPageTitle(page);
    Object.assign(page,{title:name === oldName ? page.title : name,bgKey:background,guides});
    renderAll(); saveDebounced(); toast('展板设置已保存');
  };
  panel.querySelector('[data-layout]').onclick = () => openStudioArtboard('',page.id);
  panel.querySelector('[data-clear]').onclick = () => clearStudioArtboard(page.id);
  panel.querySelector('[data-save]').onclick = () => mountStorySaveTemplate(panel.querySelector('[data-save-slot]'),[page]);
  if (artboardDrawer.editing === 'save') panel.querySelector('[data-save]').click();
  if (artboardDrawer.editing === 'size') queueMicrotask(() => width.focus());
}

function setStoryArtboardSize(page,w,h) {
  if (Math.abs(w/h/(page.w/page.h)-1) > .02 && !page.spatial_spec?.trim_box_mm) delete page.presetKey;
  page.w = w; page.h = h;
  page.specLabel = `${w} × ${h} px`;
  page.pixelExact = true;
}

function studioArtboardMenu(id) {
  openArtboardDrawer('settings',{targetId:id});
}

const STORY_EXPORT_QUALITY = {
  light:{label:'轻量',maxCross:960,maxLong:8192,gifSide:640,jpeg:.78},
  high:{label:'高清',maxCross:2400,maxLong:16384,gifSide:960,jpeg:.92},
  native:{label:'原尺寸优先',maxCross:16384,maxLong:16384,gifSide:1440,jpeg:.98},
};

function studioArtboardImage(page, scale, draft = false, output = 'png') {
  const items = getNodesInsideContainer(page);
  const ids = new Set(items.map(node => node.id));
  return renderRegionToCanvasDataUrl({x:page.x,y:page.y,w:page.w,h:page.h,pixelExact:page.pixelExact,
    isArtboard:true,bgObj:getAbBg(page.bgKey || 'white'),draft}, items, BOARD.edges.filter(edge => ids.has(edge.from) && ids.has(edge.to)),
    150,false,'all',scale,output);
}

function storyCanvasBlob(canvas,type,quality) {
  return new Promise((resolve,reject) => {
    canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error('设备无法编码这张图，请选择较低画质。')),type,quality);
  });
}

function storyBlobDataUrl(blob) {
  return new Promise((resolve,reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('无法读取导出图像'));
    reader.onload = () => resolve(reader.result);
    reader.readAsDataURL(blob);
  });
}

function storyExportGeometry(pages, format, direction, quality) {
  const horizontal = direction === 'horizontal';
  const pixelLimit = innerWidth <= 820 || navigator.deviceMemory && navigator.deviceMemory <= 4 ? 12_000_000 : 24_000_000;
  const profile = STORY_EXPORT_QUALITY[quality];
  const gif = format === 'gif';
  const dimension = (key, mode) => mode === 'sum' ? pages.reduce((sum,page) => sum+page[key],0) : Math.max(...pages.map(page => page[key]));
  const w = dimension('w',!gif && horizontal ? 'sum' : 'max');
  const h = dimension('h',!gif && !horizontal ? 'sum' : 'max');
  const single = Math.max(...pages.map(page => page.w*page.h));
  // Vertical native PNG can be encoded one page at a time without a long canvas.
  const stream = format==='png' && !horizontal && quality==='native' &&
    typeof CompressionStream==='function' && single<=pixelLimit && w<=16384 &&
    pages.every(page=>page.h<=16384) && w*h<=pixelLimit*5 &&
    (h+pages.length>profile.maxLong || w*h+single>pixelLimit*.99);
  const scale = stream ? 1 : gif ? Math.min(1,profile.gifSide/Math.max(w,h),Math.sqrt(10_000_000/(pages.length*w*h))) :
    Math.min(1,profile.maxLong/((horizontal?w:h)+pages.length),profile.maxCross/(horizontal?h:w),
      Math.sqrt((pixelLimit*.99)/(w*h+single)));
  const sizes = pages.map(page => ({w:Math.max(1,Math.round(page.w*scale)),h:Math.max(1,Math.round(page.h*scale))}));
  const width = gif ? Math.max(1,Math.round(w*scale)) : horizontal
    ? sizes.reduce((sum,page) => sum+page.w,0) : Math.max(...sizes.map(page => page.w));
  const height = gif ? Math.max(1,Math.round(h*scale)) : horizontal
    ? Math.max(...sizes.map(page => page.h)) : sizes.reduce((sum,page) => sum+page.h,0);
  return {width,height,scale,horizontal,stream,limit:pixelLimit};
}

// PNG chunks use big-endian lengths and CRC32 over the chunk type and payload.
async function storyStreamPng(pages,width,height,assertActive,progress) {
  const chunks=[new Uint8Array([137,80,78,71,13,10,26,10])];
  const table=Uint32Array.from({length:256},(_,n)=>{
    for(let i=0;i<8;i++) n=n&1?0xedb88320^(n>>>1):n>>>1;
    return n;
  });
  const u32=n=>new Uint8Array([n>>>24,n>>>16,n>>>8,n]);
  function chunk(name,data) {
    const type=new TextEncoder().encode(name);
    let crc=-1;
    for (const bytes of [type,data]) {
      for (let i=0;i<bytes.length;i++) crc=table[(crc^bytes[i])&255]^(crc>>>8);
    }
    chunks.push(u32(data.length),type,data,u32(~crc));
  }
  chunk('IHDR',new Uint8Array([...u32(width),...u32(height),8,6,0,0,0]));
  const stream=new CompressionStream('deflate'), writer=stream.writable.getWriter();
  const drain=stream.readable.pipeTo(new WritableStream({write(bytes){chunk('IDAT',bytes)}}));
  drain.catch(()=>{}); // A failed render aborts the reader too.
  const stride=width*4+1;
  let total=0;
  try {
    await document.fonts.ready;
    for (const [index,page] of pages.entries()) {
      assertActive();progress(`原尺寸编码 ${index+1} / ${pages.length}`);
      const frame=await studioArtboardImage(page,1,false,'canvas');
      try {
        const ctx=frame.getContext('2d'), rowSize=frame.width*4;
        const left=Math.round((width-frame.width)/2)*4;
        for (let y=0;y<frame.height;y+=64) {
          assertActive();
          const rows=Math.min(64,frame.height-y);
          const pixels=ctx.getImageData(0,y,frame.width,rows).data;
          const block=new Uint8Array(stride*rows);
          if (width!==frame.width) block.fill(255);
          for(let i=0;i<rows;i++) {
            block[i*stride]=0;
            block.set(pixels.subarray(i*rowSize,(i+1)*rowSize),i*stride+1+left);
          }
          await writer.write(block);
          total+=rows;
        }
      } finally { frame.width=frame.height=0; }
    }
    if (total!==height) throw new Error('导出时展板尺寸发生变化，请重试');
    await writer.close();await drain;
    chunk('IEND',new Uint8Array());
    return new Blob(chunks,{type:'image/png'});
  } catch(error) {
    await writer.abort(error).catch(()=>{});
    throw error;
  }
}

async function exportStoryImage({pages,cid,format,direction,quality,duration,filename,assertActive,progress}) {
  const {width,height,scale,horizontal,limit,stream} = storyExportGeometry(pages,format,direction,quality);
  if (stream) {
    const blob=await storyStreamPng(pages,width,height,assertActive,progress);
    assertActive();downloadLocalBlob(blob,filename+'.png');
    progress(`已导出 ${width} × ${height} px · 原尺寸 PNG`);
    return;
  }
  if (width > 16384 || height > 16384 || width*height > limit) throw new Error('拼接面积太大，请分批导出。');
  const output = document.createElement('canvas');
  output.width = width; output.height = height;
  const ctx = output.getContext('2d',{alpha:false});
  if (!ctx) throw new Error('设备画布内存不足，请降低画质或减少选中展板。');
  const gif = format === 'gif', frames = [];
  const profile = STORY_EXPORT_QUALITY[quality];
  let offset = 0, bytes = 0;
  try {
    await document.fonts.ready;
    for (const [index,page] of pages.entries()) {
      assertActive();
      progress(`正在渲染 ${index+1} / ${pages.length}`);
      const frame = await studioArtboardImage(page,scale,false,'canvas');
      try {
        assertActive();
        if (gif || index === 0) {
          ctx.fillStyle = '#ffffff'; ctx.fillRect(0,0,width,height);
        }
        const x = !gif && horizontal ? offset : Math.round((width-frame.width)/2);
        const y = !gif && !horizontal ? offset : Math.round((height-frame.height)/2);
        ctx.drawImage(frame,x,y);
        offset += horizontal ? frame.width : frame.height;
        if (gif) {
          const blob = await storyCanvasBlob(output,'image/jpeg',profile.jpeg);
          bytes += blob.size;
          if (bytes > 8_000_000) throw new Error('动画素材过大，请降低画质或减少帧数。');
          frames.push({data_url:await storyBlobDataUrl(blob)});
        }
      } finally {
        frame.width = frame.height = 0;
      }
      await new Promise(resolve => setTimeout(resolve,0));
    }
    assertActive();
    if (gif) {
      progress('正在封装 GIF');
      const result = await apiPost('/api/canvas/export',{format:'gif',contest_id:cid,filename,pages:frames,frame_ms:duration});
      if (!result.ok) throw new Error(result.error || 'GIF 封装失败');
      assertActive();
      const link = document.createElement('a');
      link.href = result.download_url; link.download = result.filename; link.click();
    } else {
      const blob = await storyCanvasBlob(output,format === 'jpg' ? 'image/jpeg' : 'image/png',profile.jpeg);
      assertActive(); downloadLocalBlob(blob,`${filename}.${format}`);
    }
    progress(`已导出 ${width} × ${height} px${gif ? ' · '+pages.length+' 张展板' : ''}`);
  } finally {
    output.width = output.height = 0;
  }
}

function openStudioLongPreview(targetId = '') { openArtboardDrawer('pages',{targetId}); }

function mountStudioLongPreview(panel,drawerPane) {
  const board = BOARD, cid = CID;
  const pages = studioArtboards(board);
  if (!pages.length) {
    panel.innerHTML = '<button class="pill-btn primary" type="button" onclick="openStudioArtboard()">从模板创建展板</button>';
    drawerPane.refreshStory = () => { if (studioArtboards().length) mountStudioLongPreview(panel,drawerPane); };
    return;
  }
  panel.innerHTML = `<section class="story-workspace">
    <div class="studio-long-controls">
      <label>排列 <select class="pill-select" name="mode">${storyArrangementOptions()}</select></label>
      <label>页号 <select class="pill-select" name="number-style"><option value="padded">01、02</option><option value="decimal"
        ${board.storyboard?.numberStyle === 'decimal' ? 'selected' : ''}>0.1、0.2</option></select></label>
      <button class="pill-btn" type="button" data-arrange>应用到画布</button>
      <button class="pill-btn" type="button" data-save>保存选中分镜为模板</button>
      <button class="pill-btn" type="button" data-clear>清空选中板内内容</button>
      <button class="pill-btn" type="button" data-select-all>取消全选</button>
    </div>
    <div data-save-slot></div>
    <div class="studio-long-pages" aria-label="按页序排列的分镜，拖动手柄或使用前移后移按钮">${pages.map((page,i) => `<figure data-index="${i}">
      <div class="story-thumb" style="aspect-ratio:${page.w}/${page.h}"><img alt=""></div>
      <figcaption><button class="story-drag" type="button" aria-label="拖动调整页序" title="拖动调整页序">⠿</button>
        <input type="checkbox" ${!artboardDrawer.targetId || artboardDrawer.targetId === page.id ? 'checked' : ''} aria-label="${esc(storyPageTitle(page))}">
          <button type="button" class="story-page-link" data-focus title="定位到展板"><span></span></button>
        <div><button type="button" class="pill-btn" data-move="-1" aria-label="前移">↑</button> <button type="button" class="pill-btn" data-move="1" aria-label="后移">↓</button></div>
      </figcaption></figure>`).join('')}</div>
    <form class="story-export-form story-fields">
      <label>格式 <select class="pill-select" name="format"><option value="pdf">合并 PDF</option><option value="png">拼接 PNG</option><option value="jpg">拼接 JPG</option><option value="gif">分镜 GIF</option></select></label>
      <label>画质 <select class="pill-select" name="quality">${Object.entries(STORY_EXPORT_QUALITY).map(([id,profile]) =>
        `<option value="${id}" ${id==='high'?'selected':''}>${profile.label}</option>`).join('')}</select></label>
      <label data-direction hidden>拼接 <select class="pill-select" name="direction"><option value="vertical">纵向长图</option><option value="horizontal" ${storyArrangement()==='horizontal'?'selected':''}>横向拼图</option></select></label>
      <label data-duration hidden>每张停留 <select class="pill-select" name="duration"><option value="500">0.5 秒</option><option value="1000" selected>1 秒</option><option value="2000">2 秒</option><option value="3000">3 秒</option></select></label>
      <label class="story-wide">文件名 <input name="filename" value="${esc(board.name+' · 分镜')}" maxlength="120" required></label>
      <details data-pdf-settings class="story-wide"><summary>PDF 精度、体积与保存位置</summary><div class="workflow-grid">
        <label>输出精度 <select name="dpi"><option value="300">300 DPI</option><option value="150">150 DPI</option></select></label>
        <label>体积上限 <select name="maxmb"><option value="0">不限</option><option value="2">2 MB</option><option value="5">5 MB</option><option value="10">10 MB</option></select></label>
        <label class="story-wide workflow-check"><input type="checkbox" name="archive" checked> 同时保存到项目成品目录</label></div></details>
      <button class="pill-btn primary">导出选中展板</button>
      <output aria-live="polite"></output>
      <div class="story-export-result story-wide" hidden></div>
    </form></section>`;
  const workspace = panel.querySelector('.story-workspace');
  const list = workspace.querySelector('.studio-long-pages'), status = workspace.querySelector('output');
  const form = workspace.querySelector('form'), fields = form.elements;
  const mode = workspace.querySelector('[name="mode"]'), allButton = workspace.querySelector('[data-select-all]');
  const button = form.querySelector('button');
  const visible = new Set(), urls = new Map();
  let closed = false, drawing = false, redraw = false, exporting = false;
  const rows = () => [...list.children];
  const pageOf = row => pages[Number(row.dataset.index)];
  const selectedPages = () => rows().filter(row => row.querySelector('input').checked).map(pageOf);
  function showRows() {
    list.dataset.mode = mode.value;
    rows().forEach((row,index,items) => {
      row.querySelector('[data-focus] span').textContent = `${storyPageOrderLabel(index)} · ${storyPageTitle(pageOf(row))}`;
      row.querySelector('[data-move="-1"]').disabled = index === 0;
      row.querySelector('[data-move="1"]').disabled = index === items.length-1;
    });
    updateSettings();
  }
  function updateSettings() {
    const selection = selectedPages();
    const format = fields.format.value;
    form.querySelector('[data-direction]').hidden = !['png','jpg'].includes(format);
    form.querySelector('[data-duration]').hidden = format !== 'gif';
    form.querySelector('[data-pdf-settings]').hidden = format !== 'pdf';
    allButton.textContent = selection.length === pages.length ? '取消全选' : '全选';
    button.disabled = exporting || !selection.length;
    workspace.querySelector('[data-save]').disabled = !selection.length;
    workspace.querySelector('[data-clear]').disabled = !selection.length || selection.some(page => page.locked);
    if (!selection.length) status.textContent = '请选择要导出的展板';
    else if (format === 'pdf') status.textContent = `合并为一份 ${selection.length} 页 PDF，可继续设置 DPI 和文件体积。`;
    else {
      const geometry = storyExportGeometry(selection,format,fields.direction.value,fields.quality.value);
      status.textContent = `${geometry.width} × ${geometry.height} px · ${selection.length} 张`+
        (geometry.stream?' · 逐页编码，原尺寸':'') +
        (geometry.scale < .999 ? ` · 缩放至 ${Math.max(1,Math.floor(geometry.scale*100))}%` : '') +
        (format === 'gif' ? ' · 每张展板一帧，循环播放' : format === 'png' ? ' · 无损 PNG' : '');
    }
  }
  function removeThumbnail(row) {
    if (!urls.has(row)) return;
    URL.revokeObjectURL(urls.get(row)); urls.delete(row);
    row.querySelector('img').removeAttribute('src');
  }
  async function drawVisible() {
    if (closed || exporting || board !== BOARD || !workspace.isConnected) return;
    if (drawing) { redraw = true; return; }
    drawing = true;
    try {
      const nearby = [...visible].slice(0,12);
      for (const row of urls.keys()) if (!nearby.includes(row)) removeThumbnail(row);
      for (const row of nearby) {
        if (closed || exporting || board !== BOARD) break;
        if (urls.has(row) || !visible.has(row) || row.dataset.failed) continue;
        const page = pageOf(row);
        try {
          const image = await studioArtboardImage(page,Math.min(1,560/Math.max(page.w,page.h)),true,'canvas');
          let blob;
          try { blob = await storyCanvasBlob(image,'image/jpeg',.8); }
          finally { image.width = image.height = 0; }
          if (closed || !visible.has(row)) continue;
          const url = URL.createObjectURL(blob);
          urls.set(row,url); row.querySelector('img').src = url;
        } catch {
          row.dataset.failed = 'true';
          row.querySelector('img').alt = '无法生成预览';
        }
      }
    } finally {
      drawing = false;
      if (redraw) { redraw = false; void drawVisible(); }
    }
  }
  const observer = new IntersectionObserver(entries => {
    for (const {target,isIntersecting} of entries) {
      if (isIntersecting) visible.add(target);
      else visible.delete(target);
    }
    void drawVisible();
  },{root:list,rootMargin:'140px'});
  rows().forEach(row => observer.observe(row));
  function releasePreview() {
    closed = true; observer.disconnect();
    for (const row of urls.keys()) removeThumbnail(row);
  }
  drawerPane.releaseStory = releasePreview;
  drawerPane.refreshStory = () => {
    const current = studioArtboards();
    if (exporting) return;
    if (current.length !== pages.length || current.some(node => !pages.includes(node))) {
      releasePreview(); mountStudioLongPreview(panel,drawerPane); return;
    }
    const existing = rows();
    if (current.some((page,index) => page !== pageOf(existing[index]))) {
      for (const page of current) list.append(existing.find(row => pageOf(row) === page));
    }
    for (const row of existing) {
      const page = pageOf(row);
      const thumb = row.querySelector('.story-thumb'), ratio = `${page.w} / ${page.h}`;
      if (thumb.style.aspectRatio !== ratio) { thumb.style.aspectRatio = ratio; removeThumbnail(row); }
    }
    showRows();
  };
  function assertActive() {
    if (closed || !workspace.isConnected || board !== BOARD || cid !== CID) throw new Error('导出已取消');
  }
  mode.onchange = () => {
    if (exporting) return;
    if (mode.value !== 'grid') fields.direction.value = mode.value;
    showRows();
  };
  const numberStyle = workspace.querySelector('[name="number-style"]');
  numberStyle.onchange = () => {
    if (exporting || board !== BOARD) return;
    pushHistory();
    (board.storyboard ||= {}).numberStyle = numberStyle.value;
    renderAll(); saveDebounced();
  };
  list.onchange = () => { if (!exporting) updateSettings(); };
  function saveOrder() {
    if (board !== BOARD) return;
    const ordered = rows().map(pageOf);
    const current = studioArtboards();
    if (ordered.every((page,index) => page === current[index])) return;
    pushHistory(); setStoryPageOrder(ordered); renderAll(); saveDebounced();
  }
  bindStoryPageDrag(list,saveOrder,() => !exporting && board === BOARD);
  list.onclick = event => {
    const focus = event.target.closest('[data-focus]');
    if (focus && !exporting) { focusWorkspaceNode(pageOf(focus.closest('figure')).id); return; }
    const move = event.target.closest('[data-move]');
    if (!move || exporting) return;
    const row = move.closest('figure');
    if (move.dataset.move === '-1' && row.previousElementSibling) list.insertBefore(row,row.previousElementSibling);
    else if (move.dataset.move === '1' && row.nextElementSibling) list.insertBefore(row,row.nextElementSibling.nextElementSibling);
    saveOrder(); showRows(); row.querySelector('[data-move="'+move.dataset.move+'"]:not(:disabled)')?.focus();
  };
  allButton.onclick = () => {
    if (exporting) return;
    const checked = selectedPages().length !== pages.length;
    rows().forEach(row => { row.querySelector('input').checked = checked; });
    updateSettings();
  };
  workspace.querySelector('[data-arrange]').onclick = () => {
    if (exporting || board !== BOARD) return;
    const ordered = rows().map(pageOf);
    if (!storyOrderedPages(ordered,mode.value)) return;
    for (const row of urls.keys()) removeThumbnail(row);
    toast('画布已改为'+STORYBOARD_ARRANGEMENTS[mode.value]+'排列');
    void drawVisible();
  };
  workspace.querySelector('[data-save]').onclick = () => {
    if (!exporting && board === BOARD) mountStorySaveTemplate(workspace.querySelector('[data-save-slot]'),selectedPages(),mode.value);
  };
  workspace.querySelector('[data-clear]').onclick = () => {
    if (exporting || board !== BOARD || !clearStudioArtboards(selectedPages())) return;
    for (const row of urls.keys()) removeThumbnail(row);
    void drawVisible();
  };
  form.onchange = updateSettings;
  form.onsubmit = async event => {
    event.preventDefault();
    if (exporting || board !== BOARD) return;
    const selection = selectedPages(), format = fields.format.value;
    if (!selection.length) return;
    const filename = fields.filename.value.trim().replace(/[\\/:*?"<>|]/g,'_') || '分镜';
    if (format === 'gif' && (selection.length < 2 || selection.length > 40)) {
      status.textContent = 'GIF 需要选择 2–40 张展板。';
      return;
    }
    exporting = true;
    workspace.classList.add('story-exporting'); button.disabled = true;
    try {
      if (format === 'pdf') await runProExport({ids:selection.map(page => page.id),quality:fields.quality.value,filename,
        board,button,result:form.querySelector('.story-export-result'),dpi:Number(fields.dpi.value),maxMb:Number(fields.maxmb.value),
        archive:fields.archive.checked,assertActive,status});
      else await exportStoryImage({pages:selection,cid,format,direction:fields.direction.value,quality:fields.quality.value,
        duration:Number(fields.duration.value),filename,assertActive,progress:message => { status.textContent = message; }});
    } catch (error) {
      if (!closed) status.textContent = error.message;
    } finally {
      exporting = false; workspace.classList.remove('story-exporting'); button.disabled = false;
      void drawVisible();
    }
  };
  showRows();
}

function bindStoryPageDrag(list,saveOrder,canDrag) {
  let drag = null;
  let frame = 0;
  list.onpointerdown = event => {
    const handle = event.target.closest('.story-drag');
    if (drag || !handle || event.button !== 0 || !canDrag()) return;
    drag = {row:handle.closest('figure'),pointer:event.pointerId,x:event.clientX,y:event.clientY};
    list.setPointerCapture(event.pointerId);
  };
  list.onpointermove = event => {
    if (!drag || event.pointerId !== drag.pointer || !canDrag()) return;
    if (!drag.moving && Math.hypot(event.clientX-drag.x,event.clientY-drag.y) < 5) return;
    drag.moving = true;
    drag.clientX = event.clientX; drag.clientY = event.clientY;
    drag.row.classList.add('story-dragging');
    if (!frame) frame = requestAnimationFrame(updateDrag);
  };
  function updateDrag() {
    frame = 0;
    if (!drag || !list.isConnected || !canDrag()) return;
    const {clientX,clientY,row} = drag;
    const horizontal = list.dataset.mode === 'horizontal';
    const box = list.getBoundingClientRect();
    const coordinate = horizontal ? clientX : clientY;
    const start = horizontal ? box.left : box.top, end = horizontal ? box.right : box.bottom;
    const offset = coordinate < start+30 ? -12 : coordinate > end-30 ? 12 : 0;
    if (offset) {
      list.scrollBy(horizontal ? offset : 0,horizontal ? 0 : offset);
      frame = requestAnimationFrame(updateDrag);
    }
    const target = document.elementFromPoint(clientX,clientY)?.closest('figure');
    if (!target || target === row || target.parentElement !== list) return;
    const bounds = target.getBoundingClientRect();
    const after = horizontal ? clientX > bounds.left+bounds.width/2 : clientY > bounds.top+bounds.height/2;
    list.insertBefore(row,after ? target.nextElementSibling : target);
  }
  function finish(event) {
    if (!drag || event.pointerId !== drag.pointer) return;
    if (frame) { cancelAnimationFrame(frame); frame = 0; }
    const {row,moving} = drag; drag = null;
    row.classList.remove('story-dragging');
    if (moving && canDrag()) saveOrder();
  }
  list.onpointerup = list.onpointercancel = finish;
}
