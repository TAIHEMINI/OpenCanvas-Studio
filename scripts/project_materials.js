let materialsRequest = 0;

async function openProjectMaterials() {
  if (!CID) return toast('请先选择赛题');
  const dialog = document.getElementById('project-materials');
  if (!dialog.open) dialog.showModal();
  await refreshProjectMaterials();
}

async function refreshProjectMaterials(upload = {}) {
  const request = ++materialsRequest;
  const cid = CID;
  const list = document.getElementById('project-material-list');
  const preview = document.getElementById('project-material-preview');
  list.replaceChildren();
  preview.textContent = '读取项目资料…';
  try {
    const data = await apiPost('/api/project/materials', {cid, ...upload});
    if (request !== materialsRequest || cid !== CID) return;
    if (!data.ok) throw new Error(data.error);
    const select = document.getElementById('project-material-category');
    const selected = select.value;
    select.replaceChildren(...Object.entries(data.sections).map(([value, label]) => new Option(label, value)));
    if (selected) select.value = selected;
    let lastSection;
    for (const file of data.files) {
      if (lastSection !== file.section) {
        const group = document.createElement('strong');
        group.textContent = file.section;
        list.append(group);
        lastSection = file.section;
      }
      const button = document.createElement('button');
      button.className = 'pill-btn';
      button.textContent = file.name;
      button.title = file.name;
      button.onclick = () => inspectProjectMaterial(file, cid);
      list.append(button);
    }
    preview.textContent = data.files.length ? '选择文件预览并提取要求。' : '项目资料目录已建立。上传官方原件后可集中预览。';
    if (upload.data) toast('资料已存入共享项目目录');
  } catch (error) {
    if (request === materialsRequest) preview.textContent = error.message || '读取项目资料失败';
  }
}

function materialFileData(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error('读取文件失败'));
    reader.readAsDataURL(file);
  });
}

async function uploadProjectMaterial(input) {
  const file = input.files[0];
  input.value = '';
  if (!file) return;
  if (file.size > 12_000_000) return toast('请上传 12 MB 以内的资料');
  try {
    const cid = CID;
    const section = document.getElementById('project-material-category').value;
    const data = (await materialFileData(file)).split(',')[1];
    if (cid === CID) await refreshProjectMaterials({section, name: file.name, data});
  } catch (error) {
    toast(error.message);
  }
}

async function inspectProjectMaterial(file, cid) {
  const request = ++materialsRequest;
  const preview = document.getElementById('project-material-preview');
  const query = new URLSearchParams({cid, file: file.file});
  preview.textContent = '提取资料正文与要求…';
  const source = '/api/project/material-preview?' + query;
  const canPreview = file.type === 'application/pdf' || file.type.startsWith('image/');
  try {
    const result = await fetch('/api/project/materials?' + query).then(response => response.json());
    if (request !== materialsRequest || cid !== CID) return;
    preview.replaceChildren();
    const title = document.createElement('h3');
    title.textContent = file.name;
    preview.append(title);
    const pin = document.createElement('button');
    pin.className = 'pill-btn';
    pin.textContent = '文件卡片放入画布';
    pin.onclick = () => {
      if (cid !== CID) return;
      addProjectFileCard(file, cid);
      document.getElementById('project-materials').close();
    };
    preview.append(pin);
    if (file.size <= 12_000_000) {
      const download = document.createElement('a');
      download.className = 'pill-btn';
      download.href = source + '&download=1';
      download.textContent = '下载原件';
      preview.append(download);
    }
    if (canPreview && file.size <= 12_000_000) {
      const original = document.createElement('a');
      original.className = 'pill-btn';
      original.href = source;
      original.target = '_blank';
      original.rel = 'noopener';
      original.textContent = '在新标签查看原件';
      preview.append(original);
      if (file.type.startsWith('image/')) {
        const image = document.createElement('img');
        image.src = source;
        image.alt = file.name;
        preview.append(image);
      } else {
        const pdf = document.createElement('iframe');
        pdf.src = source;
        pdf.title = file.name;
        preview.append(pdf);
      }
    }
    if (!result.ok) {
      const error = document.createElement('p');
      error.textContent = result.error || '读取资料失败';
      preview.append(error);
      return;
    }
    if (result.notice) {
      const notice = document.createElement('p');
      notice.textContent = result.notice;
      preview.append(notice);
    }
    const summary = result.findings.flatMap(({category, matches}) => [
      '## ' + category, ...matches.map(({source, text}) => '- ' + source + ' · ' + text), '',
    ]).join('\n');
    if (summary) {
      const excerpts = document.createElement('pre');
      excerpts.textContent = '待核对的原文摘录\n\n' + summary;
      preview.append(excerpts);
    }
    if (result.text) {
      const actions = document.createElement('div');
      for (const [label, content] of [['摘录放入画布', summary], ['正文放入画布', result.text]]) {
        if (!content) continue;
        const button = document.createElement('button');
        button.className = 'pill-btn';
        button.textContent = label;
        button.onclick = () => {
          if (cid !== CID) return;
          addMarkdownCard(content, file.name);
          document.getElementById('project-materials').close();
        };
        actions.append(button);
      }
      preview.append(actions);
      const details = document.createElement('details');
      details.open = !summary;
      const heading = document.createElement('summary');
      heading.textContent = '正文预览';
      const text = document.createElement('pre');
      text.textContent = result.text;
      details.append(heading, text);
      preview.append(details);
    }
  } catch (error) {
    if (request === materialsRequest) preview.textContent = error.message || '打开资料失败';
  }
}

let studioShareQueue = Promise.resolve();

function announceStudioShare() {
  if (COLLABORATOR || !CID || new URLSearchParams(location.search).has('reader')) return;
  const cid = CID, board = BOARD.id;
  studioShareQueue = studioShareQueue.then(async () => {
    await canvasSaveQueue;
    if (CID === cid && BOARD.id === board) await apiPost('/api/studio/share', {cid, board, announce_only:true});
  }).catch(() => {});
}

async function openLanShare(button) {
  if (!CID) { toast('请先打开要共享的项目'); return; }
  const cid = CID, board = BOARD.id;
  button.disabled = true;
  try {
    if (!(await saveImmediate())) throw new Error('画布正在保存，请稍后再打开共享入口');
    if (cid !== CID) return;
    await studioShareQueue;
    if (cid !== CID || board !== BOARD.id) return;
    const result = await apiPost('/api/studio/share', {cid, board});
    if (!result.ok) throw new Error(result.error);
    document.getElementById('lan-share-open').href = result.url;
    document.getElementById('lan-share-open').textContent = result.url;
    document.getElementById('lan-share-qr').src = result.qr;
    document.getElementById('lan-share').showModal();
  } catch (error) {
    toast(error.message || '暂时无法共享画布');
  } finally {
    button.disabled = false;
  }
}
