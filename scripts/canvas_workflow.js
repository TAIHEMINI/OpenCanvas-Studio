// Vector cards, account settings, and submission tracking for the studio.
const SVG_MODELS = {
  full: { title:'百度完整权重', detail:'官方 BF16 · 图转 SVG', endpoint:'http://127.0.0.1:10000/v1/chat/completions', model:'Unlimited-SVG' },
  qianfan: { title:'百度千帆', detail:'云端 · 图片链接转 SVG', endpoint:'https://qianfan.baidubce.com/v2/chat/completions', model:'unlimited-svg' },
  custom: { title:'自定义模型', detail:'兼容接口 · 提示词生成 SVG', endpoint:'', model:'' },
  color: { title:'VTracer', detail:'离线 · 彩色描摹' },
  mono: { title:'Potrace', detail:'离线 · 黑白描摹' },
};
const svgApiKeys = {};
const SUBMISSION_STATES = {
  making: '制作中', exported: '已导出交稿包', submitted: '已投递',
  shortlisted: '入围 / 复评', won: '获奖', not_selected: '未入围',
};
const SVG_SHAPES = 'path,rect,circle,ellipse,line,polyline,polygon,text,tspan';
const SVG_PAINT_ATTRS = ['fill', 'stroke', 'stop-color', 'color'];
let matrixAccounts = [];
let submissionRows = [];
let submissionLimit = null;
let submissionContest = '';
const vectorPaletteCache = new WeakMap();
const svgColorContext = document.createElement('canvas').getContext('2d');

const PRODUCTION_MODES = {
  sprint: {label:'极限冲刺', span:'24 小时', stages:[
    ['0–2 小时','一页 Brief 与三秒主标题',{
      constraints:'对照简章锁定目标受众、一个痛点、交稿尺寸、格式、体积与截稿时刻。',
      headline:'确认一条三秒能看懂的主标题，让标题直接回答痛点。',
    },['brief','materials']],
    ['2–5 小时','主体锁、氛围锁与五色卡',{
      references:'精选 10–15 张高质量参考，记录出处，把造型和结构标为主体锁，把光影和色调标为氛围锁。',
      palette:'只定一套五色卡，明确主色、辅助色和点缀色。',
    },['inspiration','references','palette']],
    ['5–11 小时','主 KV 与透明主体素材',{
      draft:'快测 3–4 个小构图，锁定一个方向及主体版本。',
      cutout:'对主视觉做局部 AI 抠图，在白底和深底上检查透明边缘。',
      logo:'仅在交付需要时描摹核心标志或标题图形，核对轮廓与换色结果。',
    },['cutout','trace']],
    ['11–16 小时','两张轻量样机与一块展板',{
      mockup:'使用现成二维样机完成两张应用图，核对透视、文字方向和主体版本。',
      template:'套用经典竞赛展板或黄金二分画册，每个图片区只表达一个论点。',
    },['flat','mockups','artboard']],
    ['16–20 小时','通过远观测试的首屏',{
      firstLook:'进行三秒缩略测试，确认先看到主体和标题，删减影响阅读的小字。',
      color:'按 60/30/10 参考比例检查主辅色层次，并核对标题、标志和样机的一致性。',
    },['review','artboards']],
    ['20–24 小时','控体积交稿文件与上传回执',{
      checks:'核对字体授权与实际交稿规格，印刷位图按要求检查有效 DPI，默认检查参考为 300。',
      export:'输出规定格式。查验导出后尺寸、页面、文件体积及适用的 AI 使用说明。',
      buffer:'尽量在截稿前两小时提交，打开实际上传文件复查并保留回执。',
    },['fonts','review','ai','export','receipt']],
  ]},
  standard: {label:'标准快反', span:'3 天', stages:[
    ['第 1 天 · 上午','锁定 Brief、赛制与叙事主张',{
      analysis:'用问题四步法记录现象、具体问题、根因和成功指标，核对目标受众与赛制。',
      constraints:'冻结必交内容、尺寸、文件体积、AI 声明要求和三秒主标题。',
    },['brief','materials']],
    ['第 1 天 · 下午','情绪板、符号与定稿方向',{
      references:'分开主体锁与氛围锁，归纳 3–5 个候选符号，锁定一套核心符号与五色卡。',
      directions:'粗测 2–3 条方向，留下最佳方案，归档淘汰方向及真实原因。',
    },['inspiration','references','palette','archive']],
    ['第 2 天 · 上午','可编辑主视觉及关键图形',{
      artwork:'完成主视觉高清精修、局部重绘和透明主体，核对肤色、轮廓、材质和文字。',
      vector:'保留关键纹样、标志和图标的可编辑源稿，用品牌色板统一颜色。',
    },['cutout','trace','vector','palette']],
    ['第 2 天 · 下午','标准结构、场景及细节样机',{
      structure:'涉及包装时使用标准盒型，核对正侧面文字方向、折线与粘口。',
      mockups:'完成 2–3 张核心场景样机，视需要补 1 张工艺细节。',
    },['carton','mockups','flat']],
    ['第 3 天 · 上午','1–3 张网格展板',{
      narrative:'按背景、痛点、符号转译、样机、规范参数安排叙事，每页有清楚的主论点。',
      review:'进行三秒远观和 60/30/10 色域检查，修订对齐、大小层次和留白。',
    },['artboard','artboards','review','long']],
    ['第 3 天 · 下午','版本交付包与冷校对记录',{
      proofread:'腾出 15 分钟冷校对，检查错别字、尺寸单位、编号、授权和位图有效 DPI。',
      evidence:'如实记录 AI 用途，按项目、赛道和版本号命名，复核压缩后的画质与提交包。',
      variants:'如赛规允许且需要副方案，复核创意差异与资格，再用图像相似度辅助检查。',
    },['comments','fonts','ai','similarity','export','receipt']],
  ]},
  award: {label:'精品冲奖', span:'7 天', stages:[
    ['第 1 天','赛题分析与独立方案规划',{
      research:'核对评分和历届入围作品，明确一个真实文化或行业问题及可验证亮点。',
      directions:'仅按赛制允许的件数与作者资格规划方案，记录各方案名称、定位和玩法差异。',
      bind:'如采用多方案，逐套核对参赛主体、账号、赛道与限投数。',
    },['brief','materials','matrix','receipt']],
    ['第 2 天','符号推演图、品牌套件与载体表',{
      symbols:'按艺术、技艺和民俗等来源梳理传统原型，输出原型、几何抽象和现代图形的推演。',
      assets:'锁定核心色、字体、标志、主体结构版本，并确定 4–6 个载体及关键尺寸。',
    },['references','palette','carton','archive']],
    ['第 3–4 天','主视觉分层源稿与矢量母本',{
      layers:'拆分背景、主体、光效、文字和装饰，进行高清局部重绘、抠图及透明边缘检查。',
      vector:'保留关键图形的可编辑曲线，精修节点并核对色值、比例和字体授权。',
      traceability:'保留草图、阶段截图、配色规范和能说明实际创作的 AI 使用记录。',
    },['cutout','trace','vector','fonts','ai']],
    ['第 5 天','系列场景样机与独立方案应用',{
      mockups:'完成 3–6 件系列应用图，按物料选用平面、曲面或织物贴图。',
      comparison:'对比各方案的核心表达、版式、色彩和应用视角，逐套检查同一主体版本。',
    },['mockups','flat','review']],
    ['第 6 天','多页参赛展板、长图与相似度记录',{
      story:'一页一论点，突出推演、工艺和产品落地，交叉复核单页与连排阅读顺序。',
      similarity:'对代表性展板运行 dHash/pHash，人工判断相似区域并复查修改后的版面。',
    },['artboards','long','similarity','comments']],
    ['第 7 天','逐套交稿包、AI 时间线及提交留痕',{
      checks:'终审字体、尺寸、有效 DPI 和体积。送印项目按承印厂规格检查 ICC 与总墨量。',
      export:'随每套方案归档真实 AI 过程记录，导出后核对账号代号、作品、展板和版本。',
      receipt:'逐套核对提交渠道、作品编号、投递时间与回执凭证。',
    },['fonts','review','pdf','icc','ai','export','receipt']],
  ]},
  commercial: {label:'商业全案', span:'14–30 天', stages:[
    ['第 1 周 · 立项','签字版 Brief、竞品分析和结构要求',{
      brief:'与委托方锁定受众、成本、交付物、评审节点及签核责任人。',
      constraints:'包装项目锁定纸材、内托、物流与合规标识区，由承印厂确认刀模尺寸和公差。',
    },['brief','materials','carton']],
    ['第 1 周 · 结构','实物白样签核与参考资产目录',{
      sample:'用真实产品试装，完成开合、运输适配和约定的跌落测试，登记签字人与凭证。',
      directions:'整理竞品、主体锁和氛围锁，记录 2–3 条探索方向及归档理由。',
    },['carton','references','archive']],
    ['第 2 周','定案、品牌套件及可编辑元件',{
      kit:'确认标志网格、安全留白、色彩标准、授权字体及对应凭证。',
      visual:'定稿后完成 VI、所需 IP 三视图及分层源稿，保留可编辑与转曲双版本。',
    },['comments','palette','cutout','vector','fonts']],
    ['第 2–3 周','工艺分版、实拍感样机及签认彩样',{
      process:'分别核对 CMYK 与后加工专色层，逐一检查烫金、UV、击凸与折线、粘口的碰撞。',
      proof:'输出数码彩样或上机样，按约定光源对色，保存追色样与签核记录。',
    },['carton','mockups','icc','handoff']],
    ['第 3 周','VI／提案手册和多页预览',{
      layout:'编排结构、视觉规范、用料和商用场景，校对原稿、展板和成品样的对应关系。',
      translation:'有海外投稿时按当届官方字符或字数要求编写双语说明。',
    },['artboard','artboards','long','review']],
    ['第 4 周','印刷五件套、授权和验收档案',{
      cold:'安排独立冷校对，按项目核对条码可读性、法规字段、字高、单位与签核版本。',
      prepress:'读取实际送印 PDF 的裁切框、出血框及有效 DPI，按印厂限值复核整份 PDF 的总墨量和约定的 PDF/X 规范。',
      files:'核签刀模、印刷画面、工艺分版、法规终稿与追色样，归档字体授权及适用的 AI 声明和溯源凭证。',
    },['fonts','pdf','icc','handoff','ai','export']],
  ]},
};
const PRODUCTION_STAGES = [
  ['brief','需求与选题'], ['reference','灵感与转译'], ['visual','视觉与矢量'],
  ['mockup','刀模与样机'], ['layout','展板与审美'], ['delivery','印前与合规'],
];
const PRODUCTION_TOOLS = {
  brief:['项目 Brief', () => openProjectSetup()], materials:['官方资料', () => openProjectMaterials(), true],
  inspiration:['灵感图库', () => toggleDrawer('insp', true), true], references:['主体与氛围参考', () => openProjectSetup('references')],
  palette:['放入配色卡', () => addPaletteCard(undefined, undefined, centerWorldPos()), true],
  archive:['方向归档', () => openProjectSetup('archive')], cutout:['AI 抠图', () => openCutoutPicker()],
  trace:['离线图转 SVG', () => openProductionTrace()], vector:['导入可编辑 SVG', () => openVectorImport()],
  flat:['四点样机贴图', () => openFlatMockup()], mockups:['样机库', () => toggleDrawer('mockups', true), true],
  carton:['刀模与白样核签', () => openCartonPlanner()],
  artboard:['新建展板', () => openArtboardModal(), true], artboards:['展板与分镜模板', () => toggleDrawer('artboards', true), true],
  review:['三秒预览 · 质检', () => openDeliveryReview()], long:['连续长图预览', () => openStudioLongPreview()],
  comments:['修改意见', () => openWorkspaceReview()], fonts:['字体授权', () => openProjectSetup('fonts')],
  ai:['AI 使用记录', () => openAiHistory()], pdf:['实际 PDF 预检', () => openPressReview('pdf')],
  icc:['ICC 软打样', () => openPressReview('icc')], handoff:['印刷五件套', () => openPrintHandoff()],
  similarity:['展板相似度', () => openSimilarityReview()], export:['专业导出', () => openExportModal(), true],
  matrix:['方案与账号总览', () => openProductionMatrix(), false, true],
  receipt:['账号和投递回执', () => openSubmission(), false, true],
};
const PRODUCTION_GATES = [
  ['brief','选题逻辑','受众、问题与官方规格已核对'],
  ['subject','主体一致','标志、形象和应用图使用相同版本'],
  ['fonts','字体版权','按真实用途查验字体授权凭证'],
  ['print','印前规范','核对尺寸、有效分辨率与文件规格'],
];
const BRIEF_FIELDS = [
  ['audience','目标受众与使用场景',220], ['problem','具体痛点',300], ['requirements','尺寸、体积与投稿硬约束',640],
  ['headline','三秒主标题',120], ['observation','观察到的现象',300], ['cause','根因与流程断点',300],
  ['success','可量化的成功指标',300], ['frozen','不可变的品牌、结构或文案',440],
];
const REFERENCE_ROLES = {subject_lock:'主体锁', style_ref:'氛围锁', moodboard:'一般参考'};

function projectBriefReady() {
  const brief = STORE.designBrief || {};
  return ['audience','problem','requirements','headline'].every(id => brief[id]?.trim());
}

function openProjectSetup(section = 'brief') {
  const board = BOARD;
  const project = STORE;
  const tabs = `<nav class="workflow-actions">${[['brief','项目 Brief'],['references','参考分槽'],['fonts','字体授权'],['archive','方向归档']].map(([id,label]) =>
    `<button class="pill-btn ${section === id ? 'primary' : 'soft'}" onclick="openProjectSetup('${id}')">${label}</button>`).join('')}</nav>`;
  if (section === 'brief') {
    const brief = project.designBrief || {};
    showWorkflowDialog('项目资料', tabs + `<form><div class="workflow-grid">${BRIEF_FIELDS.map(([id,label,limit]) =>
      `<label>${label}<textarea name="${id}" rows="2" maxlength="${limit}">${esc(brief[id] || '')}</textarea></label>`).join('')}</div>
      <button class="pill-btn primary" type="submit">保存项目 Brief</button><p class="workflow-error" role="alert"></p>
    </form>`);
    workflowForm(data => {
      project.designBrief = Object.fromEntries(BRIEF_FIELDS.map(([id]) => [id,data.get(id).trim()]));
      if (project === STORE) {
        if (!projectBriefReady()) for (const draft of project.boards) {
          if (draft.productionChecks) draft.productionChecks.brief = false;
        }
        refreshWorkflow();
        saveDebounced();
      }
      document.getElementById('workflow-dialog').close();
    });
    return;
  }
  if (section === 'references') {
    const images = board.nodes.filter(n => n.type === 'image' && !n.isBriefItem);
    showWorkflowDialog('项目资料', tabs + (images.length ? `<form>
      <p>给当前方案的参考图标明用途。主体锁记录外形或结构，氛围锁记录光影与材质。</p>
      ${images.map(n => `<label class="setup-reference"><span>${esc(n.title || '参考图片')}</span>
        <select name="ref:${esc(n.id)}" aria-label="${esc(n.title || '参考图片')}的用途"><option value="">未指定</option>
        ${Object.entries(REFERENCE_ROLES).map(([id,label]) =>
          `<option value="${id}" ${n.lineage?.ref_role === id ? 'selected' : ''}>${label}</option>`).join('')}</select></label>`).join('')}
      <button class="pill-btn primary" type="submit">保存参考分槽</button><p class="workflow-error" role="alert"></p></form>`
      : '<p>当前方案暂无参考图片，可上传图片或从灵感库加入。</p>'));
    if (images.length) workflowForm(data => {
      if (board !== BOARD) return;
      pushHistory();
      for (const node of images) {
        const role = data.get('ref:' + node.id);
        if (Object.hasOwn(REFERENCE_ROLES, role)) node.lineage = { ...node.lineage, ref_role:role };
        else if (node.lineage) delete node.lineage.ref_role;
      }
      refreshWorkflow();
      saveDebounced();
      document.getElementById('workflow-dialog').close();
    });
    return;
  }
  if (section === 'fonts') {
    const headings = [...new Set(project.boards.flatMap(draft => draft.nodes.filter(n => n.type === 'heading').map(headingFamily)))].sort();
    const approvals = project.fontApprovals || [];
    const families = [...new Set([...headings, ...approvals.map(row => row.family)])];
    showWorkflowDialog('项目资料', tabs + (families.length ? `<form>
      <p>按本项目真实用途填写许可证链接、审批编号或已归档凭证路径。填写后会列为已登记，最终授权以凭证为准。</p>
      ${families.map((family,i) => `<label>${esc(family)}<input name="proof:${i}" maxlength="500" value="${esc(approvals.find(row => row.family === family)?.proof || '')}"></label>`).join('')}
      <button class="pill-btn primary" type="submit">保存字体凭证</button><p class="workflow-error" role="alert"></p>
    </form>` : '<p>项目暂无可读取的标题字体，可在导入源稿后另行核对。</p>'));
    if (families.length) workflowForm(data => {
      if (project !== STORE) return;
      project.fontApprovals = families.map((family,i) => ({family, proof:data.get('proof:'+i).trim()})).filter(row => row.proof);
      saveDebounced();
      document.getElementById('workflow-dialog').close();
    });
    return;
  }
  const archived = project.rejectedDirections || [];
  showWorkflowDialog('项目资料', tabs + `<form>
    ${archived.map(row => `<p><b>${esc(row.title)}</b> · ${esc(row.reason)}</p>`).join('')}
    <label>方向名称 <input name="title" required maxlength="120"></label>
    <label>淘汰原因 <textarea name="reason" required maxlength="500" rows="3"></textarea></label>
    <button class="pill-btn primary" type="submit">归档方向</button><p class="workflow-error" role="alert"></p>
  </form>`);
  workflowForm(data => {
    const title = data.get('title').trim(), reason = data.get('reason').trim();
    if (!title || !reason) throw new Error('请填写方向名称和实际淘汰原因');
    if (project !== STORE) return;
    project.rejectedDirections = [...archived, {title,reason}];
    saveDebounced();
    openProjectSetup('archive');
  });
}

function headingFamily(node) {
  return (node.fontLabel || node.fontFamily?.split(',')[0] || 'Microsoft YaHei').replace(/["']/g,'').trim();
}

function physicalDimensions(artboard) {
  const trim = artboard.spatial_spec?.trim_box_mm;
  if (trim?.length === 2 && trim.every(v => Number.isFinite(v) && v > 0)) return trim;
  const spec = ARTBOARD_PRESETS.find(item => item.key === artboard.presetKey)?.spec || artboard.specLabel || '';
  const dims = /(\d+(?:\.\d+)?)\s*[×x]\s*(\d+(?:\.\d+)?)\s*mm/i.exec(spec);
  return dims ? dims.slice(1).map(Number) : null;
}

function openArtboardSpec(nid) {
  const board = BOARD;
  const artboard = board.nodes.find(n => n.id === nid && n.type === 'artboard');
  if (!artboard) return;
  const spec = artboard.spatial_spec || {};
  const size = physicalDimensions(artboard) || ['', ''];
  showWorkflowDialog('展板物理规格', `<form><p>录入承印厂确认的裁切尺寸、出血和安全边距，供画布标尺与交付预检使用。</p>
    <div class="workflow-grid">
      <label>裁切宽 mm <input name="width" type="number" min="1" max="10000" step="0.01" required value="${size[0]}"></label>
      <label>裁切高 mm <input name="height" type="number" min="1" max="10000" step="0.01" required value="${size[1]}"></label>
      <label>单侧出血 mm <input name="bleed" type="number" min="0" max="100" step="0.01" required value="${spec.bleed_mm ?? ''}"></label>
      <label>单侧安全边距 mm <input name="margin" type="number" min="0" max="200" step="0.01" required value="${spec.safe_margin_mm ?? ''}"></label>
    </div>
    <label>版本号 <input name="version" maxlength="32" placeholder="结构V3-画面R5" value="${esc(spec.version_tag || '')}"></label>
    <button class="pill-btn primary" type="submit">保存展板规格</button><p class="workflow-error" role="alert"></p>
  </form>`);
  workflowForm(data => {
    if (board !== BOARD) return;
    if (artboard.locked) throw new Error('请先解锁展板');
    const trim = [Number(data.get('width')),Number(data.get('height'))];
    const margin = Number(data.get('margin'));
    if (margin * 2 >= Math.min(...trim)) throw new Error('安全边距必须小于裁切短边的一半');
    pushHistory();
    artboard.spatial_spec = { ...spec, container_type:'frame', unit:'mm', trim_box_mm:trim,
      bleed_mm:Number(data.get('bleed')), safe_margin_mm:margin, version_tag:data.get('version').trim() };
    renderAll();
    saveDebounced();
    document.getElementById('workflow-dialog').close();
  });
}

function artboardOutputName(artboard) {
  const name = artboard?.title || '展板';
  return artboard?.spatial_spec?.version_tag ? name + '_' + artboard.spatial_spec.version_tag : name;
}

const PRODUCTION_HOUR = 3600000;
const PRODUCTION_DAY = 24 * PRODUCTION_HOUR;
const BEIJING_OFFSET = 8 * PRODUCTION_HOUR;

function productionDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value || '')) return null;
  const stamp = Date.parse(value + 'T00:00:00Z');
  return Number.isFinite(stamp) && new Date(stamp).toISOString().slice(0,10) === value ? stamp : null;
}

function deadlineDays(contest, now = new Date()) {
  const stamp = productionDate(contest?.deadline_date);
  if (stamp !== null) return stamp / PRODUCTION_DAY - Math.floor((now.getTime() + BEIJING_OFFSET) / PRODUCTION_DAY);
  const days = contest?.days_left;
  return days !== null && days !== undefined && /^-?\d+$/.test(String(days)) ? Number(days) : null;
}

function productionDeadline(contest = getCurrentContest(), now = new Date()) {
  const schedule = STORE.productionSchedule || {};
  const override = productionDate(schedule.date);
  const days = deadlineDays(override === null ? contest : {deadline_date:schedule.date}, now);
  const time = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(schedule.time || '');
  const timestamp = override !== null && time ? override - BEIJING_OFFSET + Number(time[1]) * PRODUCTION_HOUR + Number(time[2]) * 60000 : null;
  return {days, timestamp, expired:timestamp !== null ? timestamp <= now.getTime() : days !== null && days < 0};
}

function productionMode(contest = getCurrentContest(), now = new Date()) {
  if (Object.hasOwn(PRODUCTION_MODES, STORE.productionMode)) return STORE.productionMode;
  const { days, expired } = productionDeadline(contest, now);
  if (days === null || expired) return '';
  if (days <= 2) return 'sprint';
  if (days <= 5) return 'standard';
  if (days <= 12) return 'award';
  return 'commercial';
}

function productionStatus() {
  const now = new Date();
  const {days, timestamp, expired} = productionDeadline(getCurrentContest(), now);
  if (timestamp !== null) {
    const minutes = Math.ceil(Math.abs(timestamp - now.getTime()) / 60000);
    const duration = minutes >= 1440 ? `${Math.floor(minutes / 1440)} 天 ${Math.floor(minutes / 60) % 24} 小时`
      : minutes < 60 ? `${minutes} 分钟` : `${Math.floor(minutes / 60)} 小时 ${minutes % 60} 分钟`;
    return expired ? `已过截稿 · ${duration}` : `距截稿 ${duration}`;
  }
  if (days === null) return '截稿日待确认';
  if (days < 0) return `已过截稿日 ${-days} 天`;
  return days === 0 ? '今天截稿 · 核对官方时刻' : `距截稿 ${days} 天`;
}

function productionModeSelect() {
  return `<select class="pill-select" aria-label="工期模式" onchange="setProductionMode(this.value)">
    <option value="auto">按截稿自动选择</option>
    ${Object.entries(PRODUCTION_MODES).map(([id, item]) =>
      `<option value="${id}" ${STORE.productionMode === id ? 'selected' : ''}>${item.span} · ${item.label}</option>`).join('')}
  </select>`;
}

function setProductionMode(mode) {
  if (mode !== 'auto' && !Object.hasOwn(PRODUCTION_MODES, mode)) return;
  STORE.productionMode = mode;
  if (document.querySelector('#workflow-dialog[open] .production-workspace')) openProductionWorkspace();
  refreshWorkflow();
  saveDebounced();
}

function productionRequiresWhiteSample() {
  const scope = STORE.productionSchedule?.scope;
  return scope === 'packaging' || (scope !== 'general' && !!BOARD.packagingPlan);
}

function productionTaskDone(id) {
  if (id === 'commercial-reference-sample' && productionRequiresWhiteSample()) return !!BOARD.packagingPlan?.signoff;
  return !!BOARD.productionChecks?.[id];
}

function productionStageKeys(mode, index) {
  return Object.keys(PRODUCTION_MODES[mode].stages[index][2]).map(id => `${mode}-${PRODUCTION_STAGES[index][0]}-${id}`);
}

function productionProgressMarkup(mode, index = null) {
  if (!mode) return '';
  const keys = index === null ? PRODUCTION_STAGES.flatMap((_, i) => productionStageKeys(mode, i)) : productionStageKeys(mode, index);
  const complete = keys.filter(productionTaskDone).length;
  return `${complete}/${keys.length}`;
}

function productionPlanMarkup() {
  const key = productionMode();
  const mode = PRODUCTION_MODES[key];
  const next = mode?.stages.findIndex((_, i) => productionStageKeys(key, i).some(id => !productionTaskDone(id)));
  return `<div class="production-plan" data-production-summary="${key}" onmousedown="event.stopPropagation()">
    <strong>${mode ? `${mode.span} · ${mode.label}` : '工期任务'}</strong>
    <span data-production-clock>${productionStatus()}</span>
    ${mode ? `<span>${next === -1 ? '阶段任务已确认' : '下一阶段 · ' + PRODUCTION_STAGES[next][1]}
      · <span data-production-progress>${productionProgressMarkup(key)}</span></span>` : ''}
    <button class="pill-btn soft" onclick="openProductionWorkspace()">查看工期与交稿红线</button>
  </div>`;
}

function productionToolButtons(ids) {
  return ids.filter(id => !(COLLABORATOR && PRODUCTION_TOOLS[id][3])).map(id =>
    `<button type="button" class="pill-btn soft" onclick="runProductionTool('${id}')">${PRODUCTION_TOOLS[id][0]}</button>`).join('');
}

function runProductionTool(id) {
  const tool = PRODUCTION_TOOLS[id];
  if (!tool || (COLLABORATOR && tool[3])) return;
  const dialog = document.getElementById('workflow-dialog');
  if (tool[2]) dialog.close();
  else productionReturn = true;
  tool[1]();
}

function productionSprintWindow(index, deadline) {
  if (deadline === null) return '';
  const endHours = [2, 5, 11, 16, 20, 24];
  const start = deadline - 24 * PRODUCTION_HOUR;
  const format = new Intl.DateTimeFormat('zh-CN', {timeZone:'Asia/Shanghai',month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
  const end = format.format(start + endHours[index] * PRODUCTION_HOUR);
  if (index === 5) return `${format.format(start + 20 * PRODUCTION_HOUR)} — ${end} · 建议 ${format.format(deadline - 2 * PRODUCTION_HOUR)} 前提交`;
  return `${format.format(start + (endHours[index-1] || 0) * PRODUCTION_HOUR)} — ${end}`;
}

let productionReturn = false;
function openProductionWorkspace(preserveStages = false) {
  productionReturn = false;
  const mode = productionMode();
  const previous = document.querySelector('#workflow-dialog[open] .production-workspace');
  const previousStages = preserveStages && previous?.dataset.productionMode === mode ? [...previous.querySelectorAll('details')].map(detail => detail.open) : [];
  const scroll = previousStages.length ? document.getElementById('workflow-dialog').scrollTop : 0;
  const current = PRODUCTION_MODES[mode];
  const {timestamp, expired} = productionDeadline();
  const next = current?.stages.findIndex((_, i) => productionStageKeys(mode, i).some(id => !productionTaskDone(id)));
  const checks = (id, label, disabled = false) => `<label class="production-check">
    <input type="checkbox" data-production-check="${id}" ${productionTaskDone(id) ? 'checked' : ''} ${disabled ? 'disabled' : ''}
      onchange="setProductionCheck('${id}',this.checked)"><span>${label}</span></label>`;
  const gates = PRODUCTION_GATES.map(([id,label,detail]) => checks(id, `<b>${label}</b> · ${detail}`)).join('');
  const pendingSample = productionRequiresWhiteSample() && !BOARD.packagingPlan?.signoff;
  showWorkflowDialog('工期任务与交稿红线', `<div class="production-workspace" data-production-mode="${mode}">
    <section class="production-plan">
      <div class="production-head"><strong>${current ? `${current.span} · ${current.label}` : '选择制作工期'}</strong>
        <span data-production-clock>${productionStatus()}</span></div>
      <div class="workflow-actions">${productionModeSelect()}
        <button class="pill-btn soft" type="button" onclick="openProductionSchedule()">截稿与交付设置</button></div>
      ${current ? `<span>方案 · ${esc(BOARD.name)} <span class="production-count" data-production-progress>${productionProgressMarkup(mode)}</span></span>` :
        `<p>${expired ? '已停止按截稿日自动排期。手动选回对应工期可查看原进度。' : '确认截稿日后自动排期，也可按项目手动选择。'}</p>`}
    </section>
    <details class="production-stage" ${!current || mode === 'sprint' ? 'open' : ''}><summary><strong>四项交稿红线</strong><span class="production-count" data-production-gates></span></summary>
      <div class="production-stage-content">${gates}<div class="workflow-actions">${productionToolButtons(['brief','references','fonts','review'])}</div></div></details>
    ${mode === 'commercial' && pendingSample ? '<p class="production-alert">白样待签。完成试装并核签结构后，再确认商业视觉定稿或后加工。</p>' : ''}
    ${mode === 'commercial' && !STORE.productionSchedule?.scope && !BOARD.packagingPlan ? '<p>量产包装项目可在「截稿与交付设置」选定项目范围，启用白样签核。</p>' : ''}
    ${current?.stages.map(([window, output, tasks, tools], index) => {
      const [stage, label] = PRODUCTION_STAGES[index];
      const noteId = `${mode}-${stage}`;
      const sprintWindow = mode === 'sprint' ? productionSprintWindow(index, timestamp) : '';
      return `<details class="production-stage" ${index === next ? 'open' : ''}><summary>
        <strong>${label}</strong><span>${window}</span><span class="production-count" data-production-stage="${index}">${productionProgressMarkup(mode,index)}</span></summary>
        <div class="production-stage-content"><p><b>交付物</b> · ${output}</p>
        ${sprintWindow ? `<small>北京时间 · ${sprintWindow}</small>` : ''}
        ${BOARD.productionChecks?.[`${mode}-${index}`] ? '<small>旧清单已勾选。下方细项可逐条核对。</small>' : ''}
        ${Object.entries(tasks).map(([id, task]) => {
          const sample = noteId === 'commercial-reference' && id === 'sample';
          return checks(`${noteId}-${id}`, sample && STORE.productionSchedule?.scope === 'general'
            ? '核对约定的结构或实物验收项，如本项目不适用，在阶段备注登记。' : esc(task),
            sample && productionRequiresWhiteSample());
        }).join('')}
        ${noteId === 'commercial-reference' && productionRequiresWhiteSample()
          ? '<small>白样状态随「刀模与白样核签」更新。</small>' : ''}
        <div class="workflow-actions">${productionToolButtons(tools)}</div>
        <label>阶段备注或凭证位置<textarea rows="2" maxlength="800" data-production-note="${noteId}"
          oninput="setProductionNote(this.dataset.productionNote,this.value)">${esc(BOARD.productionNotes?.[noteId] || '')}</textarea></label>
        </div></details>`;
    }).join('') || ''}
  </div>`);
  if (previousStages.length) {
    document.querySelectorAll('.production-workspace details').forEach((detail,index) => { detail.open = previousStages[index]; });
    document.getElementById('workflow-dialog').scrollTop = scroll;
  }
  syncProductionChecks();
}

function openProductionSchedule() {
  productionReturn = true;
  const contest = getCurrentContest();
  const schedule = STORE.productionSchedule || {};
  const board = BOARD, project = STORE;
  showWorkflowDialog('截稿与交付设置', `<form>
    <p>自动排期按北京时间的日历天数切换。赛题库截稿 ${esc(contest?.deadline_text || contest?.deadline_date || '未录入')}。</p>
    <div class="workflow-grid">
      <label>截稿日期 <input name="date" type="date" value="${esc(schedule.date || '')}"><small>留空时跟随赛题库</small></label>
      <label>截稿时刻（北京时间）<input name="time" type="time" value="${esc(schedule.time || '')}"><small>仅填已核对的官方时刻</small></label>
      <label>项目范围 <select name="scope">
        ${[['','按方案识别'],['general','视觉或非包装项目'],['packaging','包装量产（要求白样核签）']].map(([id,label]) =>
          `<option value="${id}" ${id === (schedule.scope || '') ? 'selected' : ''}>${label}</option>`).join('')}
      </select></label>
      <label>本方案交付版本 <input name="version" maxlength="32" value="${esc(board.productionVersion || '')}" placeholder="R1"></label>
      <label>最低有效 DPI <input name="dpi" type="number" min="1" max="2400" step="1"
        value="${esc(schedule.dpi || '')}" placeholder="300"><small>按承印厂或简章填写</small></label>
      <label>JPG 上限（MB）<input name="max_mb" type="number" min="0.1" max="200" step="0.1"
        value="${esc(schedule.maxMb || '')}"><small>留空时在专业导出中选择</small></label>
      <label>PDF 上限（MB）<input name="pdf_max_mb" type="number" min="0.1" max="200" step="0.1"
        value="${esc(schedule.pdfMaxMb || '')}"><small>留空时在专业导出中选择</small></label>
    </div><button class="pill-btn primary" type="submit">保存排期设置</button><p class="workflow-error" role="alert"></p></form>`);
  workflowForm(data => {
    if (project !== STORE || board !== BOARD) return;
    const date = data.get('date'), time = data.get('time');
    if (date && productionDate(date) === null) throw new Error('请填写有效日期');
    if (time && !date) throw new Error('记录精确截稿时刻时，请同时填写日期');
    STORE.productionSchedule = {date, time, scope:data.get('scope'), dpi:Number(data.get('dpi')) || null,
      maxMb:Number(data.get('max_mb')) || null, pdfMaxMb:Number(data.get('pdf_max_mb')) || null};
    board.productionVersion = data.get('version').trim();
    refreshWorkflow();
    saveDebounced();
    openProductionWorkspace();
  });
}

function openProductionTrace() {
  const images = BOARD.nodes.filter(node => node.type === 'image' && node.img);
  if (!images.length) { openSvgModels(); return; }
  showWorkflowDialog('离线图转 SVG', `<form>
    <label>源图 <select name="image">${images.map(n =>
      `<option value="${esc(n.id)}" ${SELECTED.has(n.id) ? 'selected' : ''}>${esc(n.title || '未命名图片')}</option>`).join('')}</select></label>
    <button class="pill-btn primary" type="submit">进入描摹选项</button><p class="workflow-error" role="alert"></p></form>`);
  workflowForm(data => openSvgModels(data.get('image')));
}

function openProductionMatrix() {
  if (COLLABORATOR) return;
  showWorkflowDialog('方案与账号总览', `<div class="production-steps">
    <p>按官方限投数与参赛资格核对方案。确认创意与交付内容的独立性后，再登记账号与回执。</p>
    ${submissionOverview()}
    <div class="workflow-actions">
      <button class="pill-btn soft" type="button" onclick="showWorkflowSettings()">账号库</button>
      <button class="pill-btn soft" type="button" onclick="openSimilarityReview()">展板相似度</button>
    </div></div>`);
}

function setProductionNote(id, value) {
  BOARD.productionNotes ||= {};
  BOARD.productionNotes[id] = value;
  saveDebounced();
}

function setProductionCheck(id, checked) {
  if (id === 'brief' && checked && !projectBriefReady()) {
    syncProductionChecks();
    toast('请先补齐受众、痛点、交稿约束和三秒标题');
    runProductionTool('brief');
    return;
  }
  if (checked && /^commercial-(visual|mockup)-/.test(id) && productionRequiresWhiteSample() && !BOARD.packagingPlan?.signoff) {
    syncProductionChecks();
    toast('请先在刀模工具核签实物白样');
    return;
  }
  BOARD.productionChecks ||= {};
  BOARD.productionChecks[id] = checked;
  saveDebounced();
  for (const plan of document.querySelectorAll('.production-plan[data-production-summary]')) plan.outerHTML = productionPlanMarkup();
  syncProductionChecks();
}

function syncProductionChecks() {
  const mode = productionMode();
  document.querySelectorAll('[data-production-check]').forEach(input => { input.checked = productionTaskDone(input.dataset.productionCheck); });
  document.querySelectorAll('[data-production-gates]').forEach(node => {
    node.textContent = PRODUCTION_GATES.filter(([id]) => productionTaskDone(id)).length + '/4';
  });
  document.querySelectorAll('[data-production-progress]').forEach(node => { node.textContent = productionProgressMarkup(mode); });
  if (mode) document.querySelectorAll('[data-production-stage]').forEach(node => {
    node.textContent = productionProgressMarkup(mode, Number(node.dataset.productionStage));
  });
}

function updateProductionClock() {
  if (!CID || document.hidden) return;
  const mode = productionMode();
  const status = productionStatus();
  document.querySelectorAll('[data-production-clock]').forEach(node => { if (node.textContent !== status) node.textContent = status; });
  const quick = document.getElementById('production-quick-review');
  const handoff = document.getElementById('production-print-review');
  const plans = document.querySelectorAll('[data-production-summary]');
  const workspace = document.querySelector('#workflow-dialog[open] .production-workspace');
  if (quick.hidden !== (mode !== 'sprint') || handoff.hidden !== (mode !== 'commercial')
    || [...plans].some(plan => plan.dataset.productionSummary !== mode) || (workspace && workspace.dataset.productionMode !== mode)) {
    if (workspace?.contains(document.activeElement) && document.activeElement.matches('textarea,select')) return;
    if (!workspace && canvasInUse()) return;
    quick.hidden = mode !== 'sprint';
    handoff.hidden = mode !== 'commercial';
    for (const plan of plans) if (plan.dataset.productionSummary !== mode) plan.outerHTML = productionPlanMarkup();
    if (workspace && workspace.dataset.productionMode !== mode) openProductionWorkspace();
  }
}

function recordAiAction(board, action) {
  board.aiHistory ||= [];
  board.aiHistory.push({ at:new Date().toISOString(), action });
}

function openAiHistory() {
  const board = BOARD;
  showWorkflowDialog('AI 辅助过程记录', `<form>
    <div>${(board.aiHistory || []).map(row => `<p>${esc(new Date(row.at).toLocaleString('zh-CN', {timeZone:'Asia/Shanghai'}))} · ${esc(row.action)}</p>`).join('') || '<p>暂无已登记的 AI 辅助操作</p>'}</div>
    <label>补录工具和用途 <input name="action" required maxlength="300" placeholder="例如：本地 AI 去除样机背景，保留产品主体"></label>
    <button class="pill-btn primary" type="submit">保存记录</button>
    <p class="workflow-error" role="alert"></p>
  </form>`);
  workflowForm(data => {
    const action = data.get('action').trim();
    if (!action) throw new Error('请填写真实发生的操作');
    recordAiAction(board, action);
    saveDebounced();
    openAiHistory();
  });
}

function aiExportNote(board) {
  return ['AI 辅助创作过程记录', `方案：${board.name}`, '时间使用北京时间。以下为画布记录或手工补录的操作。',
    ...(board.aiHistory?.length ? board.aiHistory.map(row =>
      `${new Date(row.at).toLocaleString('zh-CN', {timeZone:'Asia/Shanghai'})} · ${row.action}`) : ['暂无登记记录，请按实际过程补充。'])
  ].join('\n');
}

const PRINT_HANDOFF = [
  ['factory','刀模与白样','承印厂签核尺寸、出血、折线、粘口与纸厚，留存试装记录'],
  ['art','印刷画面','可编辑源文件与已转曲印刷 PDF 核对版本'],
  ['process','工艺分版','确认四色层与后加工专色层，检查跨折线和粘口'],
  ['content','法规与条码','由负责人核签标识文案、条码与适用规范'],
  ['proof','追色与凭证','核签印厂 ICC、软打样、总墨量及彩样，归档授权和适用的溯源凭证'],
];

function openPrintHandoff() {
  const board = BOARD;
  showWorkflowDialog('印刷五件套', `<div class="workflow-actions">
      <button class="pill-btn soft" onclick="openCartonPlanner()">包装刀模与白样</button>
      <button class="pill-btn soft" onclick="openPressReview('pdf')">读取送印 PDF</button>
      <button class="pill-btn soft" onclick="openPressReview('icc')">ICC 软打样</button></div>
    <form><p>逐项核对承印厂签核文件和项目实物样，勾选后记录在当前方案。</p>
    ${PRINT_HANDOFF.map(([id, title, detail]) => `<label class="production-check">
      <input name="confirmed" value="${id}" type="checkbox" ${board.printHandoff?.includes(id) ? 'checked' : ''}><span><b>${title}</b> ${detail}</span></label>`).join('')}
    <button class="pill-btn primary" type="submit">保存核签清单</button><p class="workflow-error" role="alert"></p>
  </form>`);
  workflowForm(data => {
    board.printHandoff = data.getAll('confirmed');
    saveDebounced();
    document.getElementById('workflow-dialog').close();
  });
}

function openPressReview(operation = 'pdf') {
  const pdf = operation === 'pdf';
  const minimumDpi = STORE.productionSchedule?.dpi || 300;
  showWorkflowDialog('印前文件检查', `<nav class="workflow-actions">
    <button class="pill-btn ${pdf ? 'primary' : 'soft'}" onclick="openPressReview('pdf')">PDF 成品预检</button>
    <button class="pill-btn ${pdf ? 'soft' : 'primary'}" onclick="openPressReview('icc')">ICC 软打样</button>
  </nav><form>
    ${pdf ? '<label>送印 PDF <input name="pdf" type="file" accept=".pdf,application/pdf" required><small>最多 25 MB，1–80 页</small></label>'
    : `<label>待打样图片 <input name="image" type="file" accept="image/jpeg,image/png,image/tiff,.tif" required></label>
      <label>印厂 CMYK ICC <input name="profile" type="file" accept=".icc,.icm" required></label>
      <label>印厂总墨量限值 % <input name="ink_limit" type="number" min="1" max="400" step="0.1" placeholder="选填"></label>`}
    <button class="pill-btn primary" type="submit">${pdf ? '读取页面与图片' : '生成软打样预览'}</button>
    <div class="production-results" aria-live="polite"></div><p class="workflow-error" role="alert"></p>
  </form>`);
  workflowForm(async (data, form) => {
    const payload = {operation};
    const inputs = pdf ? [['pdf',25_000_000]] : [['image',20_000_000],['profile',4_000_000]];
    for (const [id,size] of inputs) {
      const file = data.get(id);
      if (!file?.size || file.size > size) throw new Error(`请选择 ${size / 1_000_000} MB 以内的文件`);
      payload[id] = await fileDataUrl(file);
    }
    if (!pdf && data.get('ink_limit') !== '') payload.ink_limit = Number(data.get('ink_limit'));
    const result = await workflowRequest('/api/canvas/press_review','POST',payload);
    const output = form.querySelector('.production-results');
    if (pdf) {
      output.innerHTML = result.pages.map(page => `<section class="production-plan"><b>第 ${page.page} 页 · ${page.images} 处位图</b>
        ${Object.entries(page.boxes).map(([name,box]) => `<p>${name} · ${box.mm.join(' × ')} mm${box.page_explicit ? '' : ' · 取继承或默认值'}</p>`).join('')}
        <p>出血（左 / 上 / 右 / 下） · ${page.bleed_sides_mm.join(' / ')} mm</p>
        <p>${page.minimum_dpi === null ? '无可测的位图放置' : `最低有效 DPI · ${page.minimum_dpi}`}</p>
        ${page.minimum_dpi !== null && page.minimum_dpi < minimumDpi
          ? `<p class="production-alert">低于项目门槛 ${minimumDpi} DPI${page.low_dpi.filter(row => row.dpi < minimumDpi)
            .map(row => ` · 图 ${row.index} ${row.dpi}`).join('')}</p>` : ''}
      </section>`).join('');
    } else {
      output.innerHTML = `<p><b>${esc(result.profile)}</b> · ${result.input_size.join(' × ')} px${result.assumed_srgb ? ' · 源图按 sRGB 解读' : ''}</p>
        <div class="proof-comparison production-preview">
          <figure><img alt="源图标准 RGB 预览" src="${esc(result.reference)}"><figcaption>源图</figcaption></figure>
          <figure><img alt="印厂目标 ICC 软打样" src="${esc(result.image)}"><figcaption>目标纸张模拟</figcaption></figure>
        </div>
        <p>缩略采样 ${result.sample_size.join(' × ')} px · 转换后总墨量峰值 ${result.ink_max}%${result.ink_over_limit === null ? '' : ` · 超过所填限值的样本占 ${result.ink_over_limit}%`}。</p>`;
    }
  });
}

function openCutoutPicker() {
  const images = BOARD.nodes.filter(node => node.type === 'image' && node.img);
  const dialog = showWorkflowDialog('AI 抠图', images.length ? `<form>
    <label>画布图片 <select name="image" required>${images.map(node =>
      `<option value="${esc(node.id)}" ${SELECTED.has(node.id) ? 'selected' : ''}>${esc(node.title || '未命名图片')}</option>`).join('')}</select></label>
    <button class="pill-btn primary" type="submit">去除背景</button><p class="workflow-error" role="alert"></p>
  </form>` : '<p>当前方案没有图片，请先上传一张图片。</p>');
  if (images.length) workflowForm(data => {
    dialog.close();
    return removeImageBg(data.get('image'));
  });
}

function openFlatMockup() {
  const board = BOARD;
  const images = board.nodes.filter(n => n.type === 'image' && n.img);
  if (images.length < 2) {
    showWorkflowDialog('四点样机贴图','<p>请在当前方案放入一张样机底图和一张待贴图稿。</p>');
    return;
  }
  const options = images.map(n => `<option value="${esc(n.id)}">${esc(n.title || '图片')}</option>`).join('');
  const corners = [[0.23,0.25],[0.77,0.25],[0.77,0.75],[0.23,0.75]];
  const names = ['左上','右上','右下','左下'];
  const dialog = showWorkflowDialog('四点样机贴图', `<form>
    <div class="workflow-grid"><label>样机底图 <select name="background">${options}</select></label>
      <label>待贴图稿 <select name="artwork">${options}</select></label></div>
    <div class="mockup-surface"><img alt="样机底图" draggable="false"><svg aria-hidden="true" viewBox="0 0 1000 1000" preserveAspectRatio="none"><polygon></polygon></svg>
      ${names.map((name,i) => `<span class="mockup-corner" data-corner="${i}" title="${name}">${i+1}</span>`).join('')}</div>
    <div class="mockup-coordinates">${names.map((name,i) => `<label>${name}<span>
      <input type="number" min="0" max="100" step="0.1" data-coordinate="${i}:0" aria-label="${name}横向百分比">
      <input type="number" min="0" max="100" step="0.1" data-coordinate="${i}:1" aria-label="${name}纵向百分比">
    </span></label>`).join('')}</div>
    <button class="pill-btn primary" type="submit">生成独立样机图</button><p class="workflow-error" role="alert"></p>
  </form>`);
  const form = dialog.querySelector('form');
  const surface = form.querySelector('.mockup-surface');
  const bg = surface.querySelector('img');
  const polygon = surface.querySelector('polygon');
  const handles = [...surface.querySelectorAll('[data-corner]')];
  const coords = [...form.querySelectorAll('[data-coordinate]')];
  form.elements.artwork.value = images[1].id;
  function showBackground() {
    bg.src = '/media/' + images.find(n => n.id === form.elements.background.value).img.split('/').map(encodeURIComponent).join('/');
  }
  function draw() {
    polygon.setAttribute('points',corners.map(([x,y]) => `${x*1000},${y*1000}`).join(' '));
    handles.forEach((handle,i) => {
      handle.style.left = corners[i][0]*100+'%';
      handle.style.top = corners[i][1]*100+'%';
    });
    coords.forEach(field => {
      const [i,axis] = field.dataset.coordinate.split(':').map(Number);
      field.value = (corners[i][axis]*100).toFixed(1);
    });
  }
  for (const handle of handles) {
    handle.onpointerdown = event => handle.setPointerCapture(event.pointerId);
    handle.onpointermove = event => {
      if (!handle.hasPointerCapture(event.pointerId)) return;
      const rect = surface.getBoundingClientRect();
      corners[Number(handle.dataset.corner)] = [(event.clientX-rect.left)/rect.width,(event.clientY-rect.top)/rect.height]
        .map(value => Math.max(0,Math.min(1,value)));
      draw();
    };
  }
  for (const field of coords) field.onchange = () => {
    if (field.validity.valid && field.value !== '') {
      const [i,axis] = field.dataset.coordinate.split(':').map(Number);
      corners[i][axis] = Number(field.value)/100;
    }
    draw();
  };
  form.elements.background.onchange = showBackground;
  showBackground();
  draw();
  workflowForm(async data => {
    const background = images.find(n => n.id === data.get('background'));
    const artwork = images.find(n => n.id === data.get('artwork'));
    if (!background || !artwork || background === artwork) throw new Error('请选择不同的样机底图与待贴图稿');
    const result = await workflowRequest('/api/canvas/mockup','POST', {background:background.img, artwork:artwork.img, corners});
    if (board !== BOARD || !form.isConnected) return;
    spawnNode({
      id:'mockup'+Date.now(), type:'image', title:'样机 · ' + (artwork.title || '图稿'),
      img:result.img, x:background.x+background.w+28, y:background.y,
      w:Math.min(420,background.w), z:++TOP_Z, frameless:true,
      lineage:{ parent_ids:[background.id,artwork.id], engine_id:'perspective_mockup' },
    });
    dialog.close();
    toast('样机已放入画布');
  });
}

function reviewRegion(artboard) {
  return { x:artboard.x, y:artboard.y, w:artboard.w, h:artboard.h, isArtboard:true, bgObj:getAbBg(artboard.bgKey || 'white') };
}

function estimatePrintDpi(artboard, region, images) {
  const dimensions = physicalDimensions(artboard);
  if (!dimensions) return '<p>展板使用像素规格，实体尺寸需确认后才能估算有效 DPI。</p>';
  const [printW, printH] = dimensions.map(mm => mm / 25.4);
  const minimumDpi = STORE.productionSchedule?.dpi || 300;
  const scale = physicalPdfScale(region, dimensions, 300);
  const rasterDpi = Math.round(Math.min(region.w * scale / printW, region.h * scale / printH));
  const low = [];
  const unknown = [];
  images.forEach(n => {
    const el = document.getElementById('nd-' + n.id)?.querySelector('img');
    if (!el?.naturalWidth) {
      unknown.push(n.title || '未命名图片');
      return;
    }
    const box = getNodeBox(n);
    const displayHeight = n.frameless || n.mask && n.mask !== 'none' ? box.h : Math.max(1, box.h - 32);
    const dpi = Math.round(Math.min(el.naturalWidth / (box.w / region.w * printW),
      el.naturalHeight / (displayHeight / region.h * printH), rasterDpi));
    if (dpi < minimumDpi) low.push(`${n.title || '图片'} ${dpi} DPI`);
  });
  return `<p><b>有效 DPI 预检</b> · 按送印 PDF 的 300 DPI 档和 ${dimensions.join(' × ')} mm 实体尺寸，预计光栅输出 ${rasterDpi} DPI。</p>
    ${rasterDpi < minimumDpi || low.length ? `<p class="production-alert">低于项目门槛 ${minimumDpi} DPI${low.length ? ' · ' + esc(low.join('；')) : ''}</p>` : ''}
    ${unknown.length ? `<p>待加载原图 · ${esc(unknown.join('、'))}</p>` : ''}`;
}

async function paletteAreaReport(dataUrl, colors) {
  if (colors.length !== 3 || new Set(colors).size !== 3) return '添加包含主色、辅助色、点缀色的配色卡后，可估算前三色的覆盖比例。';
  const image = new Image();
  image.src = dataUrl;
  await image.decode();
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 48;
  const ctx = canvas.getContext('2d', {willReadFrequently:true});
  ctx.drawImage(image, 0, 0, 48, 48);
  const pixels = ctx.getImageData(0, 0, 48, 48).data;
  const rgb = colors.map(color => [1,3,5].map(i => parseInt(color.slice(i,i+2),16)));
  const counts = [0,0,0];
  for (let i = 0; i < pixels.length; i += 4) {
    const distances = rgb.map(color => color.reduce((sum, value, c) => sum + (pixels[i+c]-value) ** 2, 0));
    counts[distances.indexOf(Math.min(...distances))]++;
  }
  return `按缩略图像素归到配色卡前三色，约 ${counts.map((count, i) => `${colors[i]} ${Math.round(count / 2304 * 100)}%`).join(' / ')}。参考目标 60/30/10。`;
}

function openDeliveryReview(target = '') {
  const board = BOARD;
  const artboards = board.nodes.filter(n => n.type === 'artboard');
  const ab = artboards.find(n => n.id === target) || artboards[0];
  const dialog = showWorkflowDialog('展板预览与交稿检查', ab ? `
    <div class="workflow-actions"><select class="pill-select" id="production-review-board" aria-label="选择检查的展板">
      ${artboards.map(n => `<option value="${esc(n.id)}" ${n === ab ? 'selected' : ''}>${esc(n.title || '展板')}</option>`).join('')}
    </select><button class="pill-btn primary" id="production-review-timer" type="button" disabled>开始三秒预览</button></div>
    <div id="production-review-image" class="production-preview"></div>
    <div id="production-review-results" class="production-results" aria-live="polite"><p>正在渲染展板…</p></div>
    <div class="workflow-actions">
      <button class="pill-btn soft" onclick="openProjectSetup('fonts')">登记字体凭证</button>
      <button class="pill-btn soft" onclick="openPressReview()">检查实际送印文件</button>
      <button class="pill-btn soft" onclick="document.getElementById('workflow-dialog').close();openExportModal(document.getElementById('production-review-board').value)">打开专业导出</button>
    </div>`
    : '<p>请先在当前方案新建展板，预览与 DPI 检查按单块展板计算。</p>');
  if (!ab) return;
  document.getElementById('production-review-board').onchange = event => openDeliveryReview(event.target.value);
  const imageHost = document.getElementById('production-review-image');
  const results = document.getElementById('production-review-results');
  const timer = document.getElementById('production-review-timer');
  const nodes = getNodesInsideContainer(ab);
  const region = reviewRegion(ab);
  const headings = nodes.filter(n => n.type === 'heading');
  const fontFamilies = [...new Set(headings.map(headingFamily))];
  const unrecorded = fontFamilies.filter(family => !STORE.fontApprovals?.some(row => row.family === family && row.proof));
  const palette = nodes.find(n => n.type === 'palette' && n.colors?.length >= 3);
  Promise.resolve(document.fonts.ready).then(async () => {
    const dataUrl = await renderRegionToCanvasDataUrl(region, nodes, [], 150, false, 'all', 420 / Math.max(region.w, region.h));
    const paletteNote = await paletteAreaReport(dataUrl, (palette?.colors || []).slice(0,3).map(vectorColor));
    if (!results.isConnected || !dialog.open) return;
    results.innerHTML = `${estimatePrintDpi(ab, region, nodes.filter(n => n.type === 'image'))}
      <p><b>展板标题字体</b> · ${esc(fontFamilies.join('、') || '未发现独立标题文字')}。</p>
      ${unrecorded.length ? `<p class="production-alert">未登记授权凭证 · ${esc(unrecorded.join('、'))}</p>` : ''}
      <p><b>色域面积</b> · ${esc(paletteNote)}</p>
      <p>文件格式与体积按官方简章确认，JPG 上限可在专业导出中设置。</p>`;
    timer.disabled = false;
    timer.onclick = () => {
      timer.disabled = true;
      imageHost.innerHTML = `<img alt="展板三秒缩略预览" src="${dataUrl}">`;
      setTimeout(() => {
        imageHost.textContent = '预览结束。回想最先看到的主体和标题。';
        timer.disabled = false;
      }, 3000);
    };
  }).catch(error => { results.textContent = '检查失败：' + error.message; });
}

function grayscaleImage(image, width, height) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d', {willReadFrequently:true});
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, width, height);
  ctx.drawImage(image, 0, 0, width, height);
  const pixels = ctx.getImageData(0, 0, width, height).data;
  return Array.from({length:width * height}, (_,i) => 0.299*pixels[4*i] + 0.587*pixels[4*i+1] + 0.114*pixels[4*i+2]);
}

async function reviewHashes(file) {
  const image = await createImageBitmap(file);
  try {
    const small = grayscaleImage(image,9,8);
    const dHash = Array.from({length:64}, (_,i) => {
      const x = i + Math.floor(i / 8);
      return small[x] > small[x+1];
    });
    const pixels = grayscaleImage(image,32,32);
    const basis = Array.from({length:8}, (_, frequency) =>
      Array.from({length:32}, (_,i) => Math.cos((2*i+1)*frequency*Math.PI/64)));
    const coeff = [];
    for (let v=0;v<8;v++) for (let u=0;u<8;u++) {
      if (!u && !v) continue;
      let value = 0;
      for (let y=0;y<32;y++) for (let x=0;x<32;x++) value += pixels[y*32+x] * basis[u][x] * basis[v][y];
      coeff.push(value);
    }
    const median = coeff.slice().sort((a,b) => a-b)[31];
    return {name:file.name, dHash, pHash:coeff.map(value => value > median)};
  } finally {
    image.close();
  }
}

function openSimilarityReview() {
  const pages = studioArtboards(BOARD);
  showWorkflowDialog('方案图片相似度', `<form>
    ${pages.length ? `<details><summary>选用当前方案的展板</summary>${pages.map((page,i) => `<label class="production-check">
      <input type="checkbox" name="page" value="${i}"><span>${esc(page.title || '展板')}</span></label>`).join('')}</details>` : ''}
    <label>添加本地成品图（可选）<input name="images" type="file" accept="image/png,image/jpeg,image/webp" multiple></label>
    <p>合计选 2–8 张图。跨方案可加入其他方案的导出成品。</p>
    <p>比较缩略结构的 dHash 与 pHash。距离越小越相似，最终差异请结合设计内容复核。</p>
    <button class="pill-btn primary" type="submit">计算图像距离</button>
    <div class="production-results" id="production-similarity-results" aria-live="polite"></div><p class="workflow-error" role="alert"></p>
  </form>`);
  workflowForm(async (data, form) => {
    const files = data.getAll('images').filter(file => file.size);
    const selected = data.getAll('page').map(index => pages[Number(index)]).filter(Boolean);
    if (files.length + selected.length < 2 || files.length + selected.length > 8) throw new Error('请选择 2–8 张展板或位图');
    await document.fonts.ready;
    for (const page of selected) {
      const url = await studioArtboardImage(page, Math.min(1, 360 / Math.max(page.w,page.h)));
      const blob = await fetch(url).then(response => response.blob());
      files.push(new File([blob], page.title || '画布展板', {type:blob.type}));
    }
    const hashes = [];
    for (const file of files) hashes.push(await reviewHashes(file));
    const distance = (a,b) => a.reduce((acc, bit, i) => acc + Number(bit !== b[i]), 0);
    const pairs = [];
    for (let i=0;i<hashes.length;i++) for (let j=i+1;j<hashes.length;j++) {
      const a=hashes[i], b=hashes[j];
      const d=distance(a.dHash,b.dHash), p=distance(a.pHash,b.pHash);
      pairs.push({ name:`${a.name} / ${b.name}`, d, p });
    }
    form.querySelector('#production-similarity-results').innerHTML = pairs.sort((a,b) => a.d+a.p-b.d-b.p)
      .map(row => `<p>${esc(row.name)} · dHash ${row.d}/64 · pHash ${row.p}/63</p>`).join('');
  });
}

async function workflowRequest(url, method = 'GET', data) {
  const response = await fetch(url, {
    method, ...(data === undefined ? {} : {
      headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data),
    }),
  });
  const result = await response.json();
  if (!result.ok) throw new Error(result.error || '请求失败');
  return result;
}

function showWorkflowDialog(title, content) {
  const dialog = document.getElementById('workflow-dialog');
  dialog.dispatchEvent(new Event('workflowreplace'));
  document.getElementById('workflow-production-back').hidden = !productionReturn;
  document.getElementById('workflow-title').textContent = title;
  document.getElementById('workflow-content').innerHTML = content;
  if (!dialog.open) dialog.showModal();
  return dialog;
}

function workflowForm(callback) {
  const form = document.querySelector('#workflow-content form');
  form.addEventListener('submit', async event => {
    event.preventDefault();
    const submit = event.submitter;
    if (submit) submit.disabled = true;
    const error = form.querySelector('.workflow-error');
    if (error) error.textContent = '';
    try {
      await callback(new FormData(form), form);
    } catch (err) {
      if (error) error.textContent = err.message;
      else toast(err.message);
    } finally {
      if (submit) submit.disabled = false;
    }
  });
}

function svgModelConfig(provider) {
  const preset = SVG_MODELS[provider];
  try {
    const saved = JSON.parse(localStorage.getItem('studio-svg-model-profiles') || '{}');
    const previous = JSON.parse(localStorage.getItem('studio-svg-model') || '{}');
    const legacyProvider = previous.model && previous.model !== 'unlimited-svg' ? 'custom' : 'qianfan';
    return { ...preset, ...(provider === legacyProvider ? previous : {}), ...saved[provider] };
  } catch {
    return { ...preset };
  }
}

function svgProviderTabs(active, configuredOnly = false) {
  return `<nav class="svg-provider-tabs" aria-label="SVG 模型">${Object.entries(SVG_MODELS)
    .filter(([, model]) => configuredOnly === ('endpoint' in model))
    .map(([key, model]) => `<button class="qm-card svg-provider" type="button" data-svg-provider="${key}"
      aria-pressed="${key === active}"><b>${model.title}</b><span>${model.detail}</span></button>`).join('')}</nav>`;
}

function svgProfileFields(provider, config) {
  return `<label>推理接口 <input name="endpoint" type="url" required maxlength="2048" value="${esc(config.endpoint)}" placeholder="https://…/v1/chat/completions"></label>
    ${provider === 'qianfan' ? '' : `<label>模型 ID <input name="model" maxlength="160" required value="${esc(config.model)}"></label>`}
    <label>API Key <input name="api_key" type="password" maxlength="2048" autocomplete="off"
      placeholder="${svgApiKeys[provider] ? '当前页面已设置' : provider === 'full' ? '按推理服务要求填写' : '用于当前页面会话'}"></label>`;
}

function saveSvgProfile(provider, form) {
  const endpoint = form.get('endpoint').trim();
  const address = new URL(endpoint);
  const loopback = ['localhost', '127.0.0.1', '[::1]'].includes(address.hostname);
  if (address.username || address.password || (
    address.protocol !== 'https:' &&
    !(provider === 'full' && address.protocol === 'http:' && loopback && address.pathname === '/v1/chat/completions')
  )) throw new Error('请填写 HTTPS 推理接口。完整权重也支持本机 /v1/chat/completions。');
  const model = provider === 'qianfan' ? 'unlimited-svg' : form.get('model').trim();
  if (!model) throw new Error('请输入模型 ID');
  const saved = JSON.parse(localStorage.getItem('studio-svg-model-profiles') || '{}');
  saved[provider] = { endpoint, model };
  localStorage.setItem('studio-svg-model-profiles', JSON.stringify(saved));
  const key = form.get('api_key').trim();
  if (key) svgApiKeys[provider] = key;
  return saved[provider];
}

function bindSvgProviderTabs(callback) {
  document.querySelectorAll('#workflow-content [data-svg-provider]').forEach(button => {
    button.onclick = () => {
      const provider = button.dataset.svgProvider;
      callback(provider);
      document.querySelector('#workflow-content [data-svg-provider="' + provider + '"]')?.focus();
    };
  });
}

async function loadWorkflow(cid = CID) {
  if (COLLABORATOR) return;
  try {
    const [accounts, tracking] = await Promise.all([
      workflowRequest('/api/accounts'),
      workflowRequest('/api/submissions/track?contest_id=' + encodeURIComponent(cid)),
    ]);
    if (cid !== CID) return;
    matrixAccounts = accounts.accounts;
    submissionRows = tracking.submissions;
    submissionLimit = tracking.max_entries;
    submissionContest = cid;
    refreshWorkflow();
  } catch (error) {
    toast('读取投递台账失败：' + error.message);
  }
}

function refreshWorkflow() {
  renderAll();
  if (document.getElementById('brief-popover').classList.contains('open')) renderBriefPopover();
}

function showWorkflowSettings(tab = 'models', editingId = '') {
  if (COLLABORATOR) return;
  tab = 'models';
  const tabs = `<nav class="workflow-actions">
    <button class="pill-btn primary" onclick="showWorkflowSettings('models')">模型与接口</button>
  </nav>`;
  if (tab === 'models') {
    const provider = Object.hasOwn(SVG_MODELS, editingId) && 'endpoint' in SVG_MODELS[editingId] ? editingId : 'full';
    const config = svgModelConfig(provider);
    const dialog = showWorkflowDialog('设置', tabs + svgProviderTabs(provider, true) + `<form>
      ${svgProfileFields(provider, config)}
      <div class="workflow-actions"><button class="pill-btn primary" type="submit">保存配置</button>
      <button class="pill-btn soft" id="svg-clear-key" type="button">清除会话 Key</button></div>
      <p class="workflow-error" role="alert"></p>
    </form>`);
    bindSvgProviderTabs(value => showWorkflowSettings('models', value));
    document.getElementById('svg-clear-key').onclick = () => {
      delete svgApiKeys[provider];
      showWorkflowSettings('models', provider);
    };
    workflowForm(data => {
      saveSvgProfile(provider, data);
      dialog.close();
      toast('SVG 模型配置已保存');
    });
    return;
  }
  const account = matrixAccounts.find(a => a.id === editingId) || {};
  const fields = [
    ['name', '账号代号', 60], ['entrant', '参赛实名 / 团队', 100],
    ['platform', '平台', 100], ['url', '投稿直达链接', 2048],
    ['login_hint', '脱敏登录标识', 80], ['status', '账号状态', 30],
  ];
  showWorkflowDialog('设置', tabs + `
    <div class="workflow-list">${matrixAccounts.map(a => `<button class="pill-btn ${a.id === editingId ? 'primary' : 'soft'}"
      onclick="showWorkflowSettings('accounts','${a.id}')"><span class="workflow-dot" style="background:${a.color}"></span>
      ${esc(a.name)}${a.platform ? ' · ' + esc(a.platform) : ''}</button>`).join('')}
      ${editingId ? '<button class="pill-btn soft" onclick="showWorkflowSettings()">＋ 新建账号</button>' : ''}</div>
    <form><h3>${editingId ? '编辑账号' : '新建账号'}</h3>
      <div class="workflow-grid">${fields.map(([key, label, limit]) => `<label>${label}
        <input name="${key}" type="${key === 'url' ? 'url' : 'text'}" maxlength="${limit}" value="${esc(account[key] || (key === 'status' ? '正常' : ''))}"
          ${key === 'name' ? 'required' : ''} ${key === 'login_hint' ? 'placeholder="9021 / 138****9021 / studio@…"' : ''}>
      </label>`).join('')}</div>
      <label>标签色 <input name="color" type="color" value="${account.color || '#2563eb'}"></label>
      <label>备注 <textarea name="notes" maxlength="1000" rows="2">${esc(account.notes || '')}</textarea></label>
      <div class="workflow-actions"><button class="pill-btn primary" type="submit">保存账号</button>
        ${editingId ? '<button class="pill-btn soft" id="workflow-delete-account" type="button">删除账号</button>' : ''}</div>
      <p class="workflow-error" role="alert"></p>
    </form>`);
  workflowForm(async data => {
    const result = await workflowRequest('/api/accounts', editingId ? 'PUT' : 'POST', { ...Object.fromEntries(data), id: editingId });
    matrixAccounts = [...matrixAccounts.filter(a => a.id !== result.account.id), result.account];
    refreshWorkflow();
    showWorkflowSettings('accounts', result.account.id);
    toast('矩阵账号已保存');
  });
  document.getElementById('workflow-delete-account')?.addEventListener('click', async () => {
    if (!confirm(`删除账号「${account.name}」？`)) return;
    try {
      await workflowRequest('/api/accounts?id=' + encodeURIComponent(editingId), 'DELETE');
      matrixAccounts = matrixAccounts.filter(a => a.id !== editingId);
      refreshWorkflow();
      showWorkflowSettings();
    } catch (error) {
      document.querySelector('#workflow-content .workflow-error').textContent = error.message;
    }
  });
}

function svgDocument(svg) {
  return new DOMParser().parseFromString(svg, 'image/svg+xml').documentElement;
}

function vectorColor(value) {
  if (!value || !CSS.supports('color', value)) return '';
  svgColorContext.fillStyle = '#000000';
  svgColorContext.fillStyle = value;
  const hex = svgColorContext.fillStyle;
  return /^#[0-9a-f]{6}$/i.test(hex) ? hex.toLowerCase() : '';
}

function downloadLocalBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename.replace(/[\\/:*?"<>|\x00-\x1f]/g,'_');
  link.click();
  setTimeout(() => URL.revokeObjectURL(url),30000);
}

function exportPaletteAse(nodeId) {
  const palette = BOARD.nodes.find(node => node.id === nodeId && node.type === 'palette');
  const rawColors = palette?.colors || [];
  const colors = rawColors.map(vectorColor);
  if (!colors.length) return toast('配色卡中没有颜色');
  if (colors.some(color => !color)) return toast('请先修正无法读取的色值');
  const title = Array.from((palette.title || '画布色卡').replace(/\0/g,'')).slice(0,64).join('');
  const header = new DataView(new ArrayBuffer(12));
  header.setUint32(0,0x41534546); // ASEF
  header.setUint16(4,1);
  header.setUint32(8,colors.length);
  const blocks = colors.map((color,index) => {
    const name = `${title} ${String(index+1).padStart(2,'0')} ${color.toUpperCase()}\0`;
    const size = 2 + name.length*2 + 4 + 12 + 2;
    const view = new DataView(new ArrayBuffer(6+size));
    view.setUint16(0,1);
    view.setUint32(2,size);
    view.setUint16(6,name.length);
    for (let i=0; i<name.length; i++) view.setUint16(8+i*2,name.charCodeAt(i));
    const channels = 8+name.length*2;
    view.setUint32(channels,0x52474220); // RGB plus trailing space
    for (let i=0; i<3; i++) view.setFloat32(channels+4+i*4,parseInt(color.slice(i*2+1,i*2+3),16)/255);
    view.setUint16(channels+16,2); // Normal RGB swatch
    return view.buffer;
  });
  downloadLocalBlob(new Blob([header.buffer,...blocks],{type:'application/octet-stream'}),title+'_RGB.ase');
}

function vectorPalette(node) {
  const cached = vectorPaletteCache.get(node);
  if (cached?.source === node.svg) return cached.groups;
  const counts = new Map();
  for (const element of svgDocument(node.svg).querySelectorAll('*')) {
    for (const attr of SVG_PAINT_ATTRS) {
      const color = vectorColor(element.getAttribute(attr));
      if (color) counts.set(color, (counts.get(color) || 0) + 1);
    }
  }
  const root = svgDocument(node.svg);
  for (const attr of SVG_PAINT_ATTRS) {
    const color = vectorColor(root.getAttribute(attr));
    if (color) counts.set(color, (counts.get(color) || 0) + 1);
  }
  const groups = [];
  for (const [color] of [...counts].sort((a, b) => b[1] - a[1])) {
    const near = groups.find(group => colorDistance(group.color, color) <= 24);
    if (near) near.members.push(color);
    else groups.push({color, members: [color]});
  }
  vectorPaletteCache.set(node, { source: node.svg, groups });
  return groups;
}

function colorDistance(first, second) {
  return Math.hypot(...[1, 3, 5].map(i => parseInt(first.slice(i, i + 2), 16) - parseInt(second.slice(i, i + 2), 16)));
}

function vectorRoot(node, prefix = '') {
  const root = svgDocument(node.svg);
  const width = parseFloat(root.getAttribute('width')) || 300;
  const height = parseFloat(root.getAttribute('height')) || 300;
  if (!root.hasAttribute('viewBox')) root.setAttribute('viewBox', `0 0 ${width} ${height}`);
  root.removeAttribute('width');
  root.removeAttribute('height');
  root.setAttribute('fill', root.getAttribute('fill') || '#000000');
  const elements = [root, ...root.querySelectorAll('*')];
  for (const element of elements) {
    for (const attr of SVG_PAINT_ATTRS) {
      const replacement = node.vectorColors?.[vectorColor(element.getAttribute(attr))];
      if (replacement) element.setAttribute(attr, replacement);
    }
    if (prefix) {
      for (const attr of [...element.attributes]) {
        if (attr.localName === 'id') attr.value = prefix + attr.value;
        else if (attr.localName === 'href' && attr.value.startsWith('#')) attr.value = '#' + prefix + attr.value.slice(1);
        else attr.value = attr.value.replace(/url\(\s*['"]?#([\w.:-]+)['"]?\s*\)/g, (_, id) => `url(#${prefix}${id})`);
      }
    }
  }
  function inherited(element, attr, fallback) {
    for (let current = element; current; current = current.parentElement) {
      if (current.hasAttribute(attr)) return current.getAttribute(attr);
    }
    return fallback;
  }
  for (const shape of root.querySelectorAll(SVG_SHAPES)) {
    if (shape.closest('clipPath,mask')) continue;
    if (node.vectorOutline) {
      const stroke = inherited(shape, 'stroke', 'none');
      if (stroke === 'none') {
        const fill = inherited(shape, 'fill', '#000000');
        shape.setAttribute('stroke', fill === 'none' ? '#000000' : fill);
      }
      shape.setAttribute('fill', 'none');
    } else if (node.vectorFillOpacity !== undefined) {
      const base = Number(inherited(shape, 'fill-opacity', '1'));
      shape.setAttribute('fill-opacity', (Number.isFinite(base) ? base : 1) * node.vectorFillOpacity / 100);
    }
    if (node.vectorStrokeWidth !== undefined) shape.setAttribute('stroke-width', node.vectorStrokeWidth);
  }
  return root;
}

function vectorGraphic(node, width, height) {
  const root = vectorRoot(node);
  root.setAttribute('width', width);
  root.setAttribute('height', height);
  return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(new XMLSerializer().serializeToString(root));
}

function vectorAspect(node) {
  if (node.vectorAspect) return node.vectorAspect;
  return 1;
}

function addVector(svg, title, position = centerWorldPos(), requestedWidth = 280) {
  const root = svgDocument(svg);
  const view = root.getAttribute('viewBox')?.trim().split(/[ ,]+/).map(Number);
  const ratio = view?.length === 4 && view[2] > 0 && view[3] > 0 ? view[3] / view[2]
    : (parseFloat(root.getAttribute('height')) || 300) / (parseFloat(root.getAttribute('width')) || 300);
  const aspect = Math.max(0.025, Math.min(40, ratio));
  const w = Math.max(40, Math.min(requestedWidth, Math.round(440 / aspect)));
  return spawnNode({
    id: 'svg' + Date.now() + Math.random().toString(36).slice(2, 8),
    type: 'svg', svg, title, vectorAspect: aspect, w,
    x: Math.round(position.x - w / 2), y: Math.round(position.y - w * aspect / 2), z: ++TOP_Z,
  });
}

async function importVector(source, title = '导入 SVG', position = centerWorldPos()) {
  const board = BOARD;
  try {
    const result = await workflowRequest('/api/canvas/import_svg', 'POST', { svg: source });
    if (board === BOARD) {
      addVector(result.svg, title, position);
      toast('已导入可编辑 SVG');
    }
  } catch (error) {
    toast('SVG 导入失败：' + error.message);
  }
}

function openVectorImport(position = centerWorldPos()) {
  showWorkflowDialog('导入 SVG', `<form>
    <label>SVG 文件 <input name="svg_file" type="file" accept=".svg,image/svg+xml"></label>
    <label>或粘贴 SVG 代码 <textarea name="svg" rows="7" placeholder="<svg …"></textarea></label>
    <button class="pill-btn primary" type="submit">放入画布</button>
    <p class="workflow-error" role="alert"></p>
  </form>`);
  const board = BOARD;
  workflowForm(async (data, form) => {
    const file = data.get('svg_file');
    if (file?.size > 4_000_000) throw new Error('SVG 文件需小于 4 MB');
    const svg = file?.size ? await file.text() : data.get('svg').trim();
    if (!svg) throw new Error('请选择 SVG 文件或粘贴 SVG 代码');
    const result = await workflowRequest('/api/canvas/import_svg', 'POST', { svg });
    if (board === BOARD) addVector(result.svg, file?.name || '导入 SVG', position);
    if (form.isConnected) document.getElementById('workflow-dialog').close();
  });
}

function nextToImage(node) {
  return {x: node.x + node.w + 172, y: node.y + getNodeBox(node).h / 2};
}

function openSvgModels(nid = '', position = centerWorldPos(), provider = '') {
  const board = BOARD;
  const picked = board.nodes.find(n => n.id === nid);
  const source = picked?.type === 'image' ? picked : board.nodes.find(n => n.id === picked?.svgSourceId && n.type === 'image');
  const destination = picked ? nextToImage(picked) : position;
  const defaultModel = picked?.svgProvider || localStorage.getItem('studio-svg-active-model');
  if (provider !== 'color' && provider !== 'mono') provider = defaultModel === 'mono' ? 'mono' : 'color';
  const input = source ? `<p>图片 · ${esc(source.title || '当前图片')}</p>`
    : '<label>选择图片 <input name="source_file" type="file" accept="image/png,image/jpeg,image/webp,image/bmp" required><small>最多 5 MB</small></label>';
  const dialog = showWorkflowDialog('离线 SVG 描摹', svgProviderTabs(provider) + `<form>
    ${input}
    <label>描摹精度 <select name="quality"><option value="detail">高清保细节（最长边 ${provider === 'mono' ? 3072 : 4096}px）</option><option value="standard">标准</option></select></label>
    <button class="pill-btn primary" type="submit">离线转换并放入画布</button>
    <p class="workflow-error" role="status" aria-live="polite"></p>
  </form>`);
  bindSvgProviderTabs(value => {
    localStorage.setItem('studio-svg-active-model', value);
    openSvgModels(nid, position, value);
  });
  workflowForm(async (data, form) => {
    const status = form.querySelector('.workflow-error');
    status.textContent = '正在本机描摹…';
    const tabs = dialog.querySelectorAll('[data-svg-provider]');
    tabs.forEach(button => { button.disabled = true; });
    try {
      const payload = { mode:provider, quality:data.get('quality') };
      if (source) payload.img = source.img;
      else {
        const file = data.get('source_file');
        if (!file?.size || file.size > 5_000_000) throw new Error('请选择 5 MB 以内的位图');
        payload.image_data = await fileDataUrl(file);
      }
      const result = await workflowRequest('/api/canvas/to_svg', 'POST', payload);
      if (board === BOARD) {
        const id = addVector(result.svg, result.engine, destination, source?.w);
        const node = board.nodes.find(item => item.id === id);
        if (node) {
          node.svgProvider = provider;
          if (source) node.svgSourceId = source.id;
        }
      }
      if (form.isConnected) dialog.close();
    } finally {
      tabs.forEach(button => { button.disabled = false; });
    }
  });
}
function vectorSwatches(n) {
  return vectorPalette(n).map((group, i) => `<input type="color" title="替换 ${group.color}" aria-label="替换 ${group.color}"
    value="${n.vectorColors?.[group.color] || group.color}" onchange="replaceVectorColor('${n.id}',${i},this.value)"
    ${n.locked ? 'disabled' : ''}>`).join('');
}

function replaceVectorColor(nid, index, color) {
  const n = BOARD.nodes.find(node => node.id === nid);
  const group = n && vectorPalette(n)[index];
  if (!group || n.locked) return;
  pushHistory();
  n.vectorColors ||= {};
  group.members.forEach(old => { n.vectorColors[old] = color; });
  drawVectorChange(n);
  saveDebounced();
}

function recolorVector(n, palette) {
  if (n.locked) return;
  n.vectorColors = {};
  vectorPalette(n).forEach((group, i) => {
    group.members.forEach(old => { n.vectorColors[old] = palette[i % palette.length]; });
  });
}

function drawVectorChange(n) {
  const img = document.querySelector('#nd-' + n.id + ' img');
  if (img) img.src = vectorGraphic(n, n.w, Math.round(n.w * vectorAspect(n)));
}

function openVectorEdit(nid) {
  const node = BOARD.nodes.find(n => n.id === nid && n.type === 'svg');
  if (!node || node.locked) return;
  showWorkflowDialog('SVG 描边与填充', `<form>
    <label>描边宽度 <input type="number" name="width" min="0" max="100" step="0.1"
      placeholder="沿用原始描边" value="${node.vectorStrokeWidth ?? ''}"></label>
    <label>填充透明度 <input type="range" name="opacity" min="0" max="100" value="${node.vectorFillOpacity ?? 100}"
      oninput="this.nextElementSibling.value=this.value+'%'"><output>${node.vectorFillOpacity ?? 100}%</output></label>
    <label class="workflow-check"><input type="checkbox" name="outline" ${node.vectorOutline ? 'checked' : ''}>仅保留线稿</label>
    <div class="workflow-actions"><button class="pill-btn primary" type="submit">应用</button>
    <button class="pill-btn soft" type="button" id="vector-reset">恢复原始样式</button></div>
    <p class="workflow-error" role="alert"></p>
  </form>`);
  const finish = () => {
    document.getElementById('workflow-dialog').close();
    renderAll();
    saveDebounced();
  };
  workflowForm(data => {
    pushHistory();
    if (data.get('width') === '') delete node.vectorStrokeWidth;
    else node.vectorStrokeWidth = Number(data.get('width'));
    node.vectorFillOpacity = Number(data.get('opacity'));
    node.vectorOutline = data.has('outline');
    finish();
  });
  document.getElementById('vector-reset').onclick = () => {
    pushHistory();
    for (const key of ['vectorStrokeWidth', 'vectorFillOpacity', 'vectorOutline', 'vectorColors']) delete node[key];
    finish();
  };
}

function submissionFor(boardId, groupId = '') {
  return submissionContest === CID
    ? submissionRows.find(row => row.board_id === boardId && row.group_id === groupId)
    : undefined;
}

function submissionEntries() {
  const entries = [];
  for (const board of STORE.boards) {
    const own = submissionFor(board.id);
    const groups = board.nodes.filter(node => isContainer(node) && !node.isBriefGroup);
    const children = groups.filter(group => submissionFor(board.id, group.id)?.account_id);
    if (!children.length || own?.account_id || own?.submitted_at) {
      entries.push({ board, group: null, row: own });
    }
    for (const group of children) entries.push({ board, group, row: submissionFor(board.id, group.id) });
  }
  return entries;
}

function configuredSubmissionLimit() {
  if (submissionContest === CID && submissionLimit !== null) return submissionLimit;
  const c = getCurrentContest();
  const rules = [c?.submit_info, c?.requirements, c?.notes].filter(Boolean).join(' ');
  const match = rules.match(/(?:每(?:个)?账号|每(?:位)?参赛者|每人|每(?:支|个)?团队)[^。；，,\n]{0,12}?(?:限投|限报|最多|仅限)\s*([1-9]\d*|一)\s*(?:件|项|套|个)/)
    || rules.match(/(?:^|[。；，,\s])限投\s*([1-9]\d*|一)\s*(?:件|项|套|个)/);
  return match ? (match[1] === '一' ? 1 : Number(match[1])) : 0;
}

function submissionSignature(board, group) {
  const nodes = board.nodes.filter(node => {
    if (node.isBriefItem || isContainer(node)) return false;
    if (!group) return true;
    const x = node.x + (node.w || 260) / 2;
    return x >= group.x && x <= group.x + group.w
      && node.y >= group.y && node.y < group.y + group.h;
  });
  const headline = nodes.filter(n => n.type === 'heading' && n.text).sort((a, b) => (b.fontSize || 28) - (a.fontSize || 28))[0];
  const palette = nodes.find(n => n.type === 'palette' && n.colors?.length);
  const source = headline?.text || group?.title || board.name;
  return {
    title: source?.normalize('NFKC').toLowerCase().replace(/[\p{P}\p{Z}\s]/gu, ''),
    color: vectorColor(palette?.colors[0] || headline?.color),
  };
}

function submissionWarnings(board, group, row) {
  if (!row?.account_id) return [];
  const peers = submissionEntries().filter(entry => entry.row?.account_id
    && (entry.board.id !== board.id || (entry.group?.id || '') !== (group?.id || '')));
  const limit = configuredSubmissionLimit();
  const warnings = [];
  if (limit && peers.filter(entry => entry.row.account_id === row.account_id).length >= limit) {
    warnings.push(`同一账号的方案数超过限投 ${limit} 件`);
  }
  const signature = submissionSignature(board, group);
  for (const peer of peers) {
    if (peer.row.account_id === row.account_id) continue;
    const other = submissionSignature(peer.board, peer.group);
    if (signature.title && signature.title === other.title) warnings.push('不同账号的方案主标题相同');
    if (signature.color && other.color && colorDistance(signature.color, other.color) <= 24) warnings.push('不同账号的方案主色相近');
  }
  return [...new Set(warnings)];
}

function accountCapsule(board = BOARD, group = null) {
  if (COLLABORATOR || !CID || group?.isBriefGroup) return '';
  const row = submissionFor(board.id, group?.id);
  const inherited = group ? submissionFor(board.id) : null;
  const account = matrixAccounts.find(a => a.id === (row?.account_id || inherited?.account_id));
  const warnings = submissionWarnings(board, group, row);
  const css = warnings.length ? ' workflow-conflict' : '';
  const name = account?.name || (group ? '绑定账号' : '方案投递');
  const state = SUBMISSION_STATES[row?.status || (!row ? inherited?.status : null) || 'making'];
  return `<span class="workflow-capsule${css}" onmousedown="event.stopPropagation()">
    <button type="button" onclick="openSubmission('${board.id}','${group?.id || ''}')" title="${esc(warnings.join('；') || '绑定账号与记录投递')}">
      ${account ? `<span class="workflow-dot" style="background:${account.color}"></span>` : '👤'}
      ${esc(name)} · ${state}${warnings.length ? ' ⚠' : ''}
    </button>
    ${account?.url ? `<a href="${esc(account.url)}" target="_blank" rel="noopener noreferrer">↗ 去投稿</a>` : ''}
  </span>`;
}

function submissionOverview() {
  if (COLLABORATOR) return '';
  const entries = submissionEntries();
  const bound = new Set(entries.map(entry => entry.row?.account_id).filter(Boolean));
  const submitted = entries.filter(entry => ['submitted', 'shortlisted', 'won', 'not_selected'].includes(entry.row?.status)).length;
  return `<section class="workflow-overview">
    <div class="workflow-actions"><b>规划 ${entries.length} 套 · 绑定 ${bound.size} 个账号 · 已投 ${submitted}/${entries.length}</b>
      <button class="pill-btn soft" onclick="editSubmissionLimit()">限投 ${configuredSubmissionLimit() || '未指定'}</button></div>
    ${entries.map(({board, group, row}) => {
      const warnings = submissionWarnings(board, group, row);
      return `<div class="workflow-overview-row"><span>${esc(group ? board.name + ' / ' + group.title : board.name)}</span>
        ${accountCapsule(board, group)}${warnings.length ? `<small>${esc(warnings.join(' · '))}</small>` : ''}</div>`;
    }).join('')}
  </section>`;
}

function editSubmissionLimit() {
  const cid = CID;
  showWorkflowDialog('赛题每账号限投件数', `<form>
    <label>按官方简章填写 <input name="limit" type="number" min="0" max="999" step="1"
      required value="${configuredSubmissionLimit()}"></label>
    <p>填 0 表示未指定限额。</p>
    <button class="pill-btn primary" type="submit">保存赛题限额</button>
    <p class="workflow-error" role="alert"></p>
  </form>`);
  workflowForm(async data => {
    await workflowRequest('/api/submissions/track', 'POST', { contest_id: cid, max_entries: Number(data.get('limit')) });
    document.getElementById('workflow-dialog').close();
    await loadWorkflow(cid);
  });
}

function localDateTime() {
  const now = new Date();
  return new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
}

function fileDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error('读取图片失败'));
    reader.readAsDataURL(file);
  });
}

function openSubmission(boardId = BOARD.id, groupId = '') {
  if (COLLABORATOR) return;
  const board = STORE.boards.find(b => b.id === boardId);
  const group = board?.nodes.find(n => n.id === groupId);
  if (!CID || !board || (groupId && !group)) return;
  const cid = CID;
  const row = submissionFor(boardId, groupId) || {};
  const inherited = groupId ? submissionFor(boardId) : null;
  const account = row.account_id || inherited?.account_id || '';
  const query = new URLSearchParams({contest_id: cid, board_id: boardId, group_id: groupId});
  const states = Object.entries(SUBMISSION_STATES).map(([key, label]) =>
    `<option value="${key}" ${row.status === key ? 'selected' : ''}>${label}</option>`).join('');
  showWorkflowDialog(group ? '分组投递跟进' : '方案投递跟进', `<form>
    <h3>${esc(group ? board.name + ' / ' + group.title : board.name)}</h3>
    <div class="workflow-grid">
      <label>矩阵账号 <select name="account_id"><option value="">${inherited?.account_id ? '跟随方案账号' : '未绑定'}</option>
        ${matrixAccounts.map(a => `<option value="${a.id}" ${row.account_id === a.id ? 'selected' : ''}>${esc(a.name)}
        ${a.platform ? ' · ' + esc(a.platform) : ''}${a.status !== '正常' ? ' · ' + esc(a.status) : ''}</option>`).join('')}
      </select></label>
      <label>投递状态 <select name="status">${states}</select></label>
      <label>投递时间 <input type="datetime-local" name="submitted_at" value="${esc(row.submitted_at || '')}"></label>
      <label>官方作品编号 / 回执号 <input name="receipt" maxlength="240" value="${esc(row.receipt || '')}"></label>
      <label>提交渠道 <input name="channel" maxlength="240" value="${esc(row.channel || '')}"></label>
      <label>凭证截图 <input name="proof" type="file" accept="image/png,image/jpeg,image/webp"><small>最多 5 MB</small></label>
    </div>
    ${row.has_proof ? `<div class="workflow-actions"><a href="/api/submissions/proof?${esc(query)}" target="_blank" rel="noopener">查看凭证</a>
      <label class="workflow-check"><input type="checkbox" name="remove_proof">移除凭证</label></div>` : ''}
    ${row.export_path ? `<p>交稿文件 · ${esc(row.export_path)}</p>` : ''}
    <div class="workflow-actions">
      <button class="pill-btn primary" type="submit">保存跟进</button>
      <button class="pill-btn soft" type="button" id="mark-submitted">标记已投递</button>
      <button class="pill-btn soft" type="button" onclick="showWorkflowSettings()">管理账号</button>
      ${row.account_id && row.export_path ? '<button class="pill-btn soft" type="button" id="package-submission">打包此套</button>' : ''}
    </div>
    <p class="workflow-error" role="alert"></p>
  </form>`);
  const form = document.querySelector('#workflow-content form');
  form.elements.status.addEventListener('change', () => {
    if (['submitted', 'shortlisted', 'won', 'not_selected'].includes(form.elements.status.value) && !form.elements.submitted_at.value) {
      form.elements.submitted_at.value = localDateTime();
    }
  });
  document.getElementById('mark-submitted').onclick = () => {
    form.elements.status.value = 'submitted';
    form.elements.status.dispatchEvent(new Event('change'));
    if (!form.elements.account_id.value && account) form.elements.account_id.value = account;
    form.elements.receipt.focus();
  };
  document.getElementById('package-submission')?.addEventListener('click', async event => {
    const button = event.currentTarget;
    button.disabled = true;
    try {
      const result = await workflowRequest('/api/submissions/package', 'POST', {
        contest_id: cid, board_id: boardId, group_id: groupId, work_name: group?.title || board.name,
      });
      const link = document.createElement('a');
      link.href = result.download_url;
      link.download = result.filename;
      link.click();
      toast('已保存交稿包：' + result.filename);
    } catch (error) {
      form.querySelector('.workflow-error').textContent = error.message;
    } finally {
      button.disabled = false;
    }
  });
  workflowForm(async data => {
    const file = data.get('proof');
    if (file.size > 5_000_000) throw new Error('凭证截图必须小于 5 MB');
    const payload = Object.fromEntries(data);
    delete payload.proof;
    payload.remove_proof = data.has('remove_proof');
    if (file.size) payload.proof = await fileDataUrl(file);
    await workflowRequest('/api/submissions/track', 'POST', { ...payload, contest_id: cid, board_id: boardId, group_id: groupId });
    document.getElementById('workflow-dialog').close();
    await loadWorkflow(cid);
    toast('投递跟进已保存');
  });
}

function cloneMatrixEntry(nodeId, index) {
  const row = BOARD.nodes.find(n => n.id === nodeId)?.variants?.[index];
  if (!row) return;
  if (row.boardId && STORE.boards.some(board => board.id === row.boardId)) {
    switchBoard(row.boardId);
    openSubmission();
    return;
  }
  cloneBoardAsVariant(row.name, row);
}

function matrixEntrySubmitted(row) {
  if (!row.boardId) return row.done;
  return submissionEntries().some(entry => entry.board.id === row.boardId &&
    ['submitted', 'shortlisted', 'won', 'not_selected'].includes(entry.row?.status));
}

function exportSubmissionTarget(ab, board = BOARD) {
  const containers = [];
  if (ab) {
    containers.push(ab);
    containers.push(...board.nodes.filter(n => n.type === 'group' && !n.isBriefGroup
      && ab.x + ab.w / 2 >= n.x && ab.x + ab.w / 2 <= n.x + n.w
      && ab.y + ab.h / 2 >= n.y && ab.y + ab.h / 2 <= n.y + n.h)
      .sort((a, b) => a.w * a.h - b.w * b.h));
  }
  const group = containers.find(n => submissionFor(board.id, n.id)?.account_id);
  const record = submissionFor(board.id, group?.id);
  return { board_id: board.id, group_id: group?.id || '', work: (group?.type === 'group' ? group.title : board.name) || board.name,
    account: matrixAccounts.find(a => a.id === record?.account_id) };
}

function exportName(target, artboardName) {
  const version = BOARD.productionVersion;
  const label = version && !artboardName.endsWith('_' + version) ? artboardName + '_' + version : artboardName;
  return target.account ? [target.account.name, target.work, label].join('_') : `${CID || '参赛'}_${label}`;
}

function exportVectorElement(n, region) {
  const b = getNodeBox(n);
  const x = b.x - region.x, y = b.y - region.y;
  const root = vectorRoot(n, 'asset-' + n.id + '-');
  root.setAttribute('x', x);
  root.setAttribute('y', y);
  root.setAttribute('width', b.w);
  root.setAttribute('height', b.h);
  const svg = new XMLSerializer().serializeToString(root);
  return n.angle ? `<g transform="rotate(${Number(n.angle)} ${x + b.w / 2} ${y + b.h / 2})">${svg}</g>` : svg;
}

async function makePdfPage(region, nodes, edges, dpi, quality = '') {
  const trim = region.trimMm;
  if (trim && Math.abs((trim[0] / trim[1]) / (region.w / region.h) - 1) > 0.02) {
    throw new Error('展板比例与指定实体尺寸不同，请调整排版或裁切尺寸后再导出 PDF');
  }
  const requestedScale = trim ? physicalPdfScale(region, trim, dpi) : exportRegionScale(region, dpi);
  const maxSide = quality === 'light' ? 1600 : quality === 'high' ? 3200 : Infinity;
  const scale = Math.min(requestedScale,maxSide/Math.max(region.w,region.h));
  const opaqueOutput = quality === 'light' ? .78 : quality === 'high' ? .92 : 'png';
  const size = trim ? trim.map(mm => mm * 72 / 25.4) :
    [Math.round(region.w * requestedScale) * 72 / dpi, Math.round(region.h * requestedScale) * 72 / dpi];
  const page = {width:size[0], height:size[1], has_trim:!!trim, layers:[]};
  if (!nodes.some(node => node.type === 'svg')) {
    page.layers.push({data_url:await renderRegionToCanvasDataUrl(region, nodes, edges, dpi, false, 'all', scale, opaqueOutput)});
    return page;
  }
  const base = await renderRegionToCanvasDataUrl(region, nodes, edges, dpi, false, 'base', scale, opaqueOutput);
  const cards = nodes.filter(n => !isContainer(n)).sort((a, b) => (a.z || 5) - (b.z || 5));
  page.layers.push({data_url:base});
  let raster = [];
  let vectors = [];
  async function flushRaster() {
    if (!raster.length) return;
    page.layers.push({ data_url: await renderRegionToCanvasDataUrl(region, raster, [], dpi, true, 'all', scale) });
    raster = [];
  }
  function flushVectors() {
    if (!vectors.length) return;
    page.layers.push({ svg: `<svg xmlns="http://www.w3.org/2000/svg" width="${region.w}" height="${region.h}" viewBox="0 0 ${region.w} ${region.h}">${vectors.join('')}</svg>` });
    vectors = [];
  }
  for (const n of cards) {
    if (n.type === 'svg') {
      await flushRaster();
      vectors.push(exportVectorElement(n, region));
    } else {
      flushVectors();
      raster.push(n);
    }
  }
  await flushRaster();
  flushVectors();
  return page;
}

function physicalPdfScale(region, dimensions, dpi) {
  const [widthMm, heightMm] = dimensions;
  const target = Math.max(widthMm * dpi / 25.4 / region.w, heightMm * dpi / 25.4 / region.h);
  return Math.min(target, 7200 / Math.max(region.w, region.h), Math.sqrt(36_000_000 / (region.w * region.h)));
}
