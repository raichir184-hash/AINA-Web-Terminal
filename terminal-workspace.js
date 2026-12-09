(() => {
  'use strict';

  const MAX_IMAGE_BYTES = 3 * 1024 * 1024;
  const IMAGE_TYPES = new Set(['image/png', 'image/jpeg', 'image/webp']);
  const $ = (selector, root = document) => root.querySelector(selector);
  const esc = (value) => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const uid = (prefix) => `${prefix}-${crypto.randomUUID()}`;
  const now = () => new Date().toISOString();

  const storage = AinaStorage.create({name:'aina-terminal-local-v1',legacy:null});
  let state = {version:3, current:'', projects:[], history:[], workbench:null};
  let selectedProjectId = '';
  let pendingImport = null;
  let busy = false;

  const dialog = $('#workspace');
  const statusEl = $('#workspace-status');
  const content = $('#workspace-content');

  function message(text, type = 'info') {
    statusEl.textContent = text;
    statusEl.dataset.type = type;
    if (type === 'success') window.AinaTerminalSound?.('save');
    if (type === 'error') window.AinaTerminalSound?.('error');
  }

  function selectedProject() {
    return state.projects.find(project => project.id === selectedProjectId) || null;
  }

  function normalizeState(raw) {
    if (!raw || !Array.isArray(raw.projects)) return {version:3, current:'', projects:[], history:[], workbench:null};
    return {
      version: 3,
      current: typeof raw.current === 'string' ? raw.current : '',
      projects: raw.projects.map(project => AinaShelf.normalizeProject(project)),
      history: Array.isArray(raw.history) ? raw.history.slice(-1) : [],
      preferences: raw.preferences && typeof raw.preferences === 'object' ? raw.preferences : {},
      workbench: null
    };
  }

  async function read() {
    state = normalizeState(await storage.load());
    selectedProjectId = state.current || state.projects[0]?.id || '';
  }

  async function persist(note = '���̃u���E�U���֕ۑ��ς�') {
    if (busy) return;
    busy = true;
    message('�ۑ����c');
    try {
      state.current = selectedProjectId;
      await storage.save(state);
      const readback = normalizeState(await storage.load());
      const original = selectedProject();
      const verified = readback.projects.find(project => project.id === original?.id);
      if (original && !verified) throw new Error('�ۑ���̍ēǍ��m�F�Ɏ��s���܂����B');
      state = readback;
      message(`${note} �E �ēǍ��m�F�ς�`, 'success');
    } catch (error) {
      message(`�ۑ����s: ${error.message || '�e�ʂ܂��͕ʃ^�u�̋������m�F���Ă��������B'}`, 'error');
    } finally {
      busy = false;
    }
  }

  function makeProject(name) {
    const project = AinaShelf.fresh(name.trim() || '���̖��ݒ�̍�i', uid('project'));
    project.createdAt = now();
    project.updatedAt = project.createdAt;
    state.projects.push(project);
    selectedProjectId = project.id;
  }

  function currentPackage(project) {
    return {schemaVersion:3, project:{id:project.id, name:project.name}, ...Object.fromEntries(Object.keys(AinaShelf.shelves).map(key => [key, project[key] || []]))};
  }

  function projectOptions() {
    return state.projects.map(project => `<option value="${esc(project.id)}" ${project.id === selectedProjectId ? 'selected' : ''}>${esc(project.name)}</option>`).join('');
  }

  function imageById(project, id) { return (project.images || []).find(image => image.id === id); }
  function imageCard(project, image) {
    const src = image.imageUrl || '';
    return `<article class="local-image" draggable="true" data-image-id="${esc(image.id)}">
      <img src="${esc(src)}" alt="${esc(image.title)}"><div><b>${esc(image.title)}</b><small>${esc(image.assetType || 'reference')}</small></div>
      <button type="button" data-download-image="${esc(image.id)}">�ۑ�</button>
    </article>`;
  }

  function renderWorkspace() {
    const project = selectedProject();
    content.innerHTML = `<div class="workspace-hud"><span>MY ARCHIVE</span><span>LOCAL NODE / SECURE</span><span>NO CLOUD SYNC</span></div><nav class="workspace-tabs" aria-label="�l����">
      <button type="button" data-workspace-tab="overview" class="active"><small>00</small> COMMAND</button>
      <button type="button" data-workspace-tab="dna"><small>01</small> CHARACTER DNA</button>
      <button type="button" data-workspace-tab="images"><small>02</small> IMAGE LIBRARY</button>
      <button type="button" data-workspace-tab="world"><small>03</small> WORLD</button>
      <button type="button" data-workspace-tab="organization"><small>04</small> ORGANIZATIONS</button>
      <button type="button" data-workspace-tab="groups"><small>05</small> GROUPS</button>
      <button type="button" data-workspace-tab="relations"><small>06</small> RELATIONS</button>
      <button type="button" data-workspace-tab="memory"><small>07</small> MEMORY</button>
      <button type="button" data-workspace-tab="link"><small>08</small> AI LINK</button>
      <button type="button" data-workspace-tab="backup"><small>09</small> BACKUP</button>
    </nav>
    <section class="workspace-panel" id="workspace-panel"></section>`;
    renderTab('overview');
  }

  function renderTab(tab) {
    document.querySelectorAll('[data-workspace-tab]').forEach(button => button.classList.toggle('active', button.dataset.workspaceTab === tab));
    const panel = $('#workspace-panel');
    panel.className = `workspace-panel panel-enter panel-${tab}`;
    const project = selectedProject();
    if (tab === 'overview') {
      panel.innerHTML = `<div class="workspace-head"><div><p class="eyebrow">LOCAL ONLY / PRIVATE ARCHIVE</p><h2>MY <em>ARCHIVE</em></h2><p>���J�e���_�[�Ɗ��S�ɕ������ꂽ�A���̃u���E�U��p�̐��쎑���ł��B</p></div><div class="archive-rank"><b>LV. 01</b><span>CREATOR NODE</span></div></div>
        <label class="field">��i��I��<select id="workspace-project">${projectOptions()}</select></label>
        <form id="new-project" class="inline-form"><input name="name" maxlength="120" placeholder="�V������i��"><button>��i���쐬</button></form>
        ${project ? `<div class="workspace-stats"><span><b>${project.characters.length}</b> CHARACTERS</span><span><b>${project.sources.length}</b> MEMORIES</span><span><b>${project.images.length}</b> ORIGINAL IMAGES</span></div><section class="command-deck"><button type="button" data-go="dna"><i>01</i><b>CHARACTER DNA</b><small>�L�����̌Œ莖���ƌ��{��o�^</small></button><button type="button" data-go="memory"><i>02</i><b>CREATIVE MEMORY</b><small>���j�E���[���E���P�_�𐮗�</small></button><button type="button" data-go="link"><i>03</i><b>AI LINK</b><small>AI�֓n���A������荞��</small></button><button type="button" data-go="backup"><i>04</i><b>BACKUP VAULT</b><small>�ʒ[���֎����o����JSON</small></button></section><div class="workspace-note">��iID: <code>${esc(project.id)}</code><br>�ۑ���: ���̃u���E�U�� IndexedDB�B�ʂ̒[���E�u���E�U�ɂ͎�����������܂���B</div>` : `<div class="workspace-empty">��i���쐬����ƁA�L�����N�^�[�����Ɛ��상������o�^�ł��܂��B</div>`}`;
      $('#workspace-project')?.addEventListener('change', event => { selectedProjectId = event.target.value; renderWorkspace(); });
      $('#new-project')?.addEventListener('submit', async event => { event.preventDefault(); makeProject(new FormData(event.currentTarget).get('name')); await persist('�V������i��ۑ����܂���'); renderWorkspace(); });
      panel.querySelectorAll('[data-go]').forEach(button => button.onclick = () => renderTab(button.dataset.go));
      return;
    }
    if (!project) { panel.innerHTML = '<div class="workspace-empty">���COMMAND�ō�i���쐬���Ă��������B</div>'; return; }
    if (tab === 'dna') renderDNA(panel, project);
    if (tab === 'images') renderImageLibrary(panel, project);
    if (['world','organization','groups','relations'].includes(tab)) renderEntityPage(panel,project,tab);
    if (tab === 'memory') renderMemory(panel, project);
    if (tab === 'link') renderLink(panel, project);
    if (tab === 'backup') renderBackup(panel, project);
  }

  const entityConfig={world:{shelf:'world',title:'WORLD ARCHIVE',name:'World'},organization:{shelf:'teams',title:'ORGANIZATION ARCHIVE',name:'Organization'},groups:{shelf:'teams',title:'CHARACTER GROUPS',name:'Group'},relations:{shelf:'relations',title:'RELATIONSHIP ARCHIVE',name:'Relationship'}};
  function renderEntityPage(panel,project,kind){
    const config=entityConfig[kind],list=project[config.shelf].filter(record=>kind==='organization'?record.extra?.kind!=='group':kind==='groups'?record.extra?.kind==='group':true);
    const characters=project.characters||[];
    const options=characters.map(character=>`<option value="${esc(character.id)}">${esc(character.title)}</option>`).join('');
    panel.innerHTML=`<div class="workspace-head"><div><p class="eyebrow">${config.title} / ${esc(project.name)}</p><h2>${config.name.toUpperCase()} <em>DATABASE</em></h2><p>��i��ID�ŃL�����N�^�[�⎑�����֘A�t���A���̕ύX����Q�Ƃ��ێ����܂��B</p></div></div>
      <form id="entity-form" class="workspace-form"><input name="id" type="hidden"><label class="field">���O<input name="title" required maxlength="120"></label><label class="field">�����E�ݒ�<textarea name="body" maxlength="12000"></textarea></label>
      ${kind==='organization'||kind==='groups'?`<label class="field">�����L�����N�^�[�i�����I���j<select name="members" multiple size="${Math.min(Math.max(characters.length,2),6)}">${options}</select></label>`:''}
      ${kind==='organization'?'<label class="field">�������E��ID<input name="worldId" maxlength="120" placeholder="�C��"></label>':''}
      ${kind==='relations'?`<div class="grid-2"><label class="field">�l�� A<select name="from" required>${options}</select></label><label class="field">�l�� B<select name="to" required>${options}</select></label></div><label class="field">�֌W�̌���<select name="direction"><option value="mutual">����</option><option value="one-way">�����</option></select></label>`:''}
      <div class="form-actions"><button type="submit">${config.name}��ۑ�</button><button type="reset">���͂����Z�b�g</button></div></form>
      <div class="workspace-list"><h3>${config.title} / ${list.length}</h3>${list.map(record=>`<article class="record-card"><div><b>${esc(record.title)}</b><small>ID: ${esc(record.id)}</small><p>${esc(record.body||'')}</p>${record.members?.length?`<small>MEMBERS: ${record.members.map(id=>esc(characters.find(c=>c.id===id)?.title||id)).join(' / ')}</small>`:''}</div><button type="button" data-edit-entity="${esc(record.id)}">�ҏW</button></article>`).join('')||'<p class="muted">�܂��o�^����Ă��܂���B</p>'}</div>`;
    $('#entity-form').onsubmit=async event=>{event.preventDefault();const form=event.currentTarget,data=new FormData(form),id=data.get('id')||uid(kind),record={id,title:String(data.get('title')).trim(),body:String(data.get('body')).trim(),section:config.shelf,projectId:project.id,tags:[],extra:{kind:kind==='groups'?'group':kind,members:[...form.elements.members?.selectedOptions||[]].map(option=>option.value),worldId:String(data.get('worldId')||''),from:String(data.get('from')||''),to:String(data.get('to')||''),direction:String(data.get('direction')||'mutual')}};const index=project[config.shelf].findIndex(item=>item.id===id);if(index<0)project[config.shelf].push(record);else project[config.shelf][index]={...project[config.shelf][index],...record};project.updatedAt=now();await persist(`${config.name}��ۑ����܂���`);renderTab(kind)};
    panel.querySelectorAll('[data-edit-entity]').forEach(button=>button.onclick=()=>{const record=project[config.shelf].find(item=>item.id===button.dataset.editEntity);if(!record)return;const form=$('#entity-form');form.id.value=record.id;form.title.value=record.title;form.body.value=record.body||'';if(form.elements.members)for(const option of form.elements.members.options)option.selected=(record.members||[]).includes(option.value);if(form.elements.worldId)form.elements.worldId.value=record.extra?.worldId||'';if(form.elements.from)form.elements.from.value=record.extra?.from||'';if(form.elements.to)form.elements.to.value=record.extra?.to||'';if(form.elements.direction)form.elements.direction.value=record.extra?.direction||'mutual';form.scrollIntoView({behavior:'smooth',block:'start'})});
  }

  function renderImageLibrary(panel, project) {
    const prefs = state.preferences || (state.preferences = {});
    const ratio = prefs.imageRatio || 'original';
    const size = prefs.imageSize || 'medium';
    const query = prefs.imageQuery || '';
    const images = project.images.filter(image => [image.title, image.body, image.assetType, ...(image.tags || [])].join(' ').toLowerCase().includes(query.toLowerCase()));
    panel.innerHTML = `<div class="workspace-head"><div><p class="eyebrow">IMAGE LIBRARY / ${esc(project.name)}</p><h2>REFERENCE <em>VAULT</em></h2><p>���{�摜��ۊǂ��A�\���䗦�ƃJ�[�h�T�C�Y��؂�ւ��܂��B�ύX�͕\�������ɓK�p����܂��B</p></div></div>
      <form id="image-upload" class="workspace-form"><div class="grid-2"><label class="field">�摜��ǉ�<input name="files" type="file" accept="image/png,image/jpeg,image/webp" multiple></label><label class="field">�摜�̕���<select name="assetType"><option value="reference">���̑�</option><option value="character_turnaround">�O�ʐ}</option><option value="character_expression_sheet">�\��</option><option value="character_outfit_sheet">�ߑ�</option><option value="key_visual">�����G�E�L�[�r�W���A��</option><option value="weapon_sheet">����</option><option value="background_grid">�w�i</option></select></label></div><label class="field">�^�O�i�J���}��؂�j<input name="tags" maxlength="300"></label><button type="submit">�摜�����C�u�����ɒǉ�</button></form>
      <div class="image-toolbar"><label>����<input id="image-search" type="search" value="${esc(query)}" placeholder="���O�E���ށE�^�O"></label><label>�\���䗦<select id="image-ratio"><option value="original" ${ratio==='original'?'selected':''}>ORIGINAL</option><option value="16/9" ${ratio==='16/9'?'selected':''}>16:9</option><option value="4/3" ${ratio==='4/3'?'selected':''}>4:3</option><option value="3/4" ${ratio==='3/4'?'selected':''}>3:4</option><option value="1/1" ${ratio==='1/1'?'selected':''}>1:1</option><option value="9/16" ${ratio==='9/16'?'selected':''}>9:16</option></select></label><label>�J�[�h<select id="image-size"><option value="small" ${size==='small'?'selected':''}>��</option><option value="medium" ${size==='medium'?'selected':''}>��</option><option value="large" ${size==='large'?'selected':''}>��</option></select></label></div>
      <div class="image-library-grid size-${esc(size)} ratio-${ratio.replace('/','-')}">${images.map(image => imageCard(project,image)).join('') || '<p class="muted">�摜�͂܂��o�^����Ă��܂���B</p>'}</div>`;
    $('#image-ratio').onchange=event=>{prefs.imageRatio=event.target.value;renderTab('images')};
    $('#image-size').onchange=event=>{prefs.imageSize=event.target.value;renderTab('images')};
    $('#image-search').oninput=event=>{prefs.imageQuery=event.target.value;const pos=event.target.selectionStart;renderTab('images');const input=$('#image-search');input.focus();input.setSelectionRange(pos,pos)};
    $('#image-upload').onsubmit=async event=>{event.preventDefault();const form=new FormData(event.currentTarget);const files=[...form.getAll('files')].filter(file=>file instanceof File&&file.size);try{for(const file of files){const dataUrl=await dataURL(file);project.images.push({id:uid('image'),title:file.name.replace(/\\.[^.]+$/,''),body:'',section:'images',projectId:project.id,assetType:form.get('assetType'),tags:String(form.get('tags')).split(',').map(tag=>tag.trim()).filter(Boolean),status:'saved',imageUrl:dataUrl,extra:{originalName:file.name,originalMime:file.type}})}await persist(`${files.length}���̉摜��ۑ����܂���`);renderTab('images')}catch(error){message(error.message,'error')}};
    bindImageActions(panel,project);
  }

  function renderDNA(panel, project) {
    const characters = project.characters || [];
    const thumbnailFor = character => {
      const refs = character.extra?.dna?.referenceIds || {};
      return imageById(project, refs.front)?.imageUrl || character.views?.front || imageById(project, refs.sheet)?.imageUrl || '';
    };
    const inspectorMarkup = character => {
      if (!character) return `<div class="character-empty"><span>CHARACTER ARCHIVE / EMPTY</span><b>�܂��L�����N�^�[�����܂���</b><p>�ŏ��̃L�����N�^�[��o�^����ƁA�����Ƀv���t�B�[���ƎQ�Ɖ摜���\������܂��B</p></div>`;
      const refs = character.extra?.dna?.referenceIds || {};
      const images = [['FRONT', imageById(project, refs.front)?.imageUrl || character.views?.front], ['SIDE', imageById(project, refs.side)?.imageUrl || character.views?.side], ['BACK', imageById(project, refs.back)?.imageUrl || character.views?.back], ['SHEET', imageById(project, refs.sheet)?.imageUrl]];
      const approved = character.extra?.dna?.approval === 'user_confirmed';
      return `<div class="character-inspector-grid"><div class="character-stage">${thumbnailFor(character) ? `<img src="${esc(thumbnailFor(character))}" alt="${esc(character.title)} reference" draggable="true">` : `<div class="character-no-image"><span>NO KEY ART</span><b>${esc(character.title.slice(0,2))}</b></div>`}<span class="stage-code">${approved ? 'CONFIRMED' : 'UNCONFIRMED'} / ${esc(character.extra?.dna?.designRevision || 'design-01')}</span></div><div class="character-profile"><p class="eyebrow">CHARACTER DOSSIER / ${esc(character.id)}</p><h3>${esc(character.title)}</h3><span class="character-status ${approved ? 'confirmed' : ''}">${approved ? '�ݒ�m�F�ς�' : '�ݒ�m�F�҂�'}</span><p>${esc(character.body || '')}</p><div class="character-locks">${(character.extra?.dna?.lockedElements || []).map(item => `<span>�� ${esc(item)}</span>`).join('') || '<small>�Œ莖���͂܂�����܂���</small>'}</div><div class="character-turnaround">${images.map(([label,src]) => `<div class="turnaround-cell"><small>${label}</small>${src ? `<img src="${esc(src)}" alt="${esc(character.title)} ${label}" draggable="true">` : '<span>���o�^</span>'}</div>`).join('')}</div><button type="button" class="character-edit-button" data-inspector-edit="${esc(character.id)}">�v���t�B�[����ҏW <span>��</span></button></div></div>`;
    };
    const rosterMarkup = characters.length ? characters.map((character,index) => `<button type="button" class="character-roster-card ${index===0?'selected':''}" data-select-character="${esc(character.id)}" aria-pressed="${index===0}"><span class="roster-portrait">${thumbnailFor(character) ? `<img src="${esc(thumbnailFor(character))}" alt="" draggable="true">` : `<b>${esc(character.title.slice(0,2))}</b>`}</span><span class="roster-label"><b>${esc(character.title)}</b><small>${character.extra?.dna?.approval==='user_confirmed'?'CONFIRMED':'PENDING'} �E ${esc(character.extra?.dna?.designRevision||'design-01')}</small></span><span class="roster-chevron">?</span></button>`).join('') : '<p class="character-roster-empty">�o�^�ς݃L�����N�^�[�͂���܂���B</p>';
    panel.innerHTML = `<div class="workspace-head"><div><p class="eyebrow">CHARACTER DNA / ${esc(project.name)}</p><h2>IDENTITY <em>LOCK</em></h2><p>�m�肵���ݒ�Ɩ��m��̈Ă𕪂��A���{�摜�����̃u���E�U�ɕێ����܂��B</p></div></div>
      <section class="character-archive" aria-label="Character archive"><div class="character-archive-head"><div><span>CHARACTER ARCHIVE</span><b>${characters.length} / REGISTERED</b></div><span>LOCAL DOSSIER �E ${esc(project.name)}</span></div><div class="character-roster">${rosterMarkup}</div><div id="character-inspector" class="character-inspector">${inspectorMarkup(characters[0])}</div></section>
      <form id="dna-form" class="workspace-form">
        <input name="id" type="hidden"><div class="grid-2"><label class="field">�L�����N�^�[��<input name="title" required maxlength="120"></label><label class="field">�݌v��<input name="revision" maxlength="80" placeholder="design-01"></label></div>
        <label class="field">�O���E�ݒ�<textarea name="body" required maxlength="12000" placeholder="��A���A�̊i�A���i�A�ߑ��A�z�F�c"></textarea></label>
        <label class="field">�Œ莖���i1�s���Ɓj<textarea name="locks" maxlength="6000" placeholder="����̔�\n�΂̓�\n���Ƌ��̃����O"></textarea></label>
        <div class="grid-2"><label class="field">���<select name="approval"><option value="unconfirmed">���m�� / �v�m�F</option><option value="user_confirmed">���[�U�[�m�F�ς�</option></select></label><label class="field">�^�O�i�J���}��؂�j<input name="tags" maxlength="300" placeholder="��l��, �V�g"></label></div>
        <fieldset><legend>�����ʉ摜�iPNG / JPEG / WebP�A�e3MB�܂Łj</legend><div class="grid-3"><label class="upload-box">����<input type="file" accept="image/png,image/jpeg,image/webp" name="front"></label><label class="upload-box">����<input type="file" accept="image/png,image/jpeg,image/webp" name="side"></label><label class="upload-box">�w��<input type="file" accept="image/png,image/jpeg,image/webp" name="back"></label></div><label class="upload-box">�O�ʐ}�V�[�g<input type="file" accept="image/png,image/jpeg,image/webp" name="sheet"></label></fieldset>
        <div class="form-actions"><button type="submit">DNA��ۑ�</button><button type="button" id="dna-reset">���͂����Z�b�g</button></div>
      </form>
      <div class="image-grid">${project.images.filter(image => image.characterId).map(image => imageCard(project, image)).join('')}</div>`;
    $('#dna-form').addEventListener('submit', saveDNA);
    $('#dna-reset').onclick = () => $('#dna-form').reset();
    panel.querySelectorAll('[data-select-character]').forEach(button => button.onclick = () => {
      const character=characters.find(item=>item.id===button.dataset.selectCharacter); if(!character)return;
      panel.querySelectorAll('[data-select-character]').forEach(card=>{const active=card===button;card.classList.toggle('selected',active);card.setAttribute('aria-pressed',String(active));});
      const inspector=panel.querySelector('#character-inspector'); inspector.innerHTML=inspectorMarkup(character); inspector.classList.remove('character-reveal'); void inspector.offsetWidth; inspector.classList.add('character-reveal');
      inspector.querySelector('[data-inspector-edit]')?.addEventListener('click',()=>editDNA(character.id));
      window.AinaTerminalSound?.('select');
    });
    panel.querySelector('#character-inspector [data-inspector-edit]')?.addEventListener('click',event=>editDNA(event.currentTarget.dataset.inspectorEdit));
    panel.querySelectorAll('[data-edit-character]').forEach(button => button.onclick = () => editDNA(button.dataset.editCharacter));
    bindImageActions(panel, project);
  }

  function editDNA(id) {
    const project = selectedProject(), character = project?.characters.find(item => item.id === id);
    if (!character) return;
    const form = $('#dna-form');
    form.id.value = character.id; form.title.value = character.title; form.revision.value = character.extra?.dna?.designRevision || ''; form.body.value = character.body || ''; form.locks.value = (character.extra?.dna?.lockedElements || []).join('\n'); form.approval.value = character.extra?.dna?.approval || 'unconfirmed'; form.tags.value = (character.tags || []).join(', ');
    form.scrollIntoView({behavior:'smooth', block:'start'});
  }

  async function dataURL(file) {
    if (!file) return '';
    if (!IMAGE_TYPES.has(file.type)) throw new Error('�摜�`����PNG�EJPEG�EWebP�݂̂ł��B');
    if (!file.size || file.size > MAX_IMAGE_BYTES) throw new Error('�摜��1��3MB�ȉ��ɂ��Ă��������B');
    return new Promise((resolve, reject) => { const reader = new FileReader(); reader.onerror = () => reject(new Error('�摜�̓ǂݍ��݂Ɏ��s���܂����B')); reader.onload = () => resolve(reader.result); reader.readAsDataURL(file); });
  }

  async function saveDNA(event) {
    event.preventDefault();
    const project = selectedProject(); if (!project) return;
    const form = event.currentTarget, data = new FormData(form);
    try {
      const id = data.get('id') || uid('character');
      const referenceIds = {...(project.characters.find(item => item.id === id)?.extra?.dna?.referenceIds || {})};
      for (const [field, label, type] of [['front','����','character_turnaround'],['side','����','character_turnaround'],['back','�w��','character_turnaround'],['sheet','�O�ʐ}�V�[�g','character_turnaround']]) {
        const file = data.get(field); if (!(file instanceof File) || !file.size) continue;
        const imageId = uid('image');
        project.images.push({id:imageId, title:`${data.get('title')} / ${label}`, body:'���{�摜', section:'images', projectId:project.id, characterId:id, assetType:type, tags:[label], status:'�ۑ��ς�', imageUrl:await dataURL(file), extra:{originalName:file.name, originalMime:file.type, role:field}});
        referenceIds[field] = imageId;
      }
      const record = {id, title:String(data.get('title')).trim(), body:String(data.get('body')).trim(), section:'characters', projectId:project.id, subsection:'�L����DNA', status:data.get('approval') === 'user_confirmed' ? 'confirmed' : 'unconfirmed', tags:String(data.get('tags')).split(',').map(value => value.trim()).filter(Boolean), locks:String(data.get('locks')).trim(), views:{front:'',side:'',back:''}, extra:{dna:{version:1, identity:{}, lockedElements:String(data.get('locks')).split('\n').map(value=>value.trim()).filter(Boolean), referenceIds, designRevision:String(data.get('revision')).trim() || 'design-01', approval:data.get('approval'), sourceIds:[]}}};
      for (const direction of ['front','side','back']) record.views[direction] = imageById(project, referenceIds[direction])?.imageUrl || '';
      const index = project.characters.findIndex(item => item.id === id); if (index < 0) project.characters.push(record); else project.characters[index] = {...project.characters[index], ...record};
      project.updatedAt = now();
      await persist('CHARACTER DNA��ۑ����܂���'); renderTab('dna');
    } catch (error) { message(error.message, 'error'); }
  }

  function renderMemory(panel, project) {
    const records = project.sources.filter(source => source.extra?.memory);
    panel.innerHTML = `<div class="workspace-head"><div><p class="eyebrow">CREATIVE MEMORY / ${esc(project.name)}</p><h2>WORK <em>MEMORY</em></h2><p>���j�E����E���쐧��E�������������ɁA�o�T�Ə�Ԃ�ۂ��ĕۑ����܂��B</p></div></div>
      <form id="memory-form" class="workspace-form"><input name="id" type="hidden"><div class="grid-2"><label class="field">���o��<input name="title" required maxlength="120"></label><label class="field">���<select name="kind"><option value="canon">�m��ݒ� / CANON</option><option value="decision">���莖�� / DECISION</option><option value="constraint">���샋�[�� / CONSTRAINT</option><option value="note">���� / NOTE</option></select></label></div><label class="field">�{��<textarea name="body" required maxlength="24000"></textarea></label><div class="grid-2"><label class="field">�m�F���<select name="confirmed"><option value="false">���m��</option><option value="true">�m�F�ς�</option></select></label><label class="field">�u�������鎑��ID�i�C�Ӂj<input name="supersedesId" maxlength="150"></label></div><label class="field">�o�TURL�i�C�Ӂj<input name="sourceUrl" type="url" maxlength="1000" placeholder="https://"></label><div class="form-actions"><button>��������ۑ�</button><button type="button" id="memory-reset">���͂����Z�b�g</button></div></form>
      <div class="workspace-list"><h3>SAVED MEMORY</h3>${records.length ? records.map(record => `<article class="record-card"><div><b>${esc(record.title)}</b><small>${esc(record.extra.memory.kind).toUpperCase()} �E ${record.extra.memory.confirmed ? 'CONFIRMED' : 'UNCONFIRMED'}</small><p>${esc(record.body)}</p></div><button type="button" data-edit-memory="${esc(record.id)}">�ҏW</button></article>`).join('') : '<p class="muted">�܂��ۑ�����Ă��܂���B</p>'}</div>`;
    $('#memory-form').addEventListener('submit', saveMemory); $('#memory-reset').onclick = () => $('#memory-form').reset();
    panel.querySelectorAll('[data-edit-memory]').forEach(button => button.onclick = () => editMemory(button.dataset.editMemory));
  }

  function editMemory(id) { const record = selectedProject()?.sources.find(item=>item.id===id); if (!record) return; const form=$('#memory-form'); form.id.value=record.id; form.title.value=record.title; form.kind.value=record.extra.memory.kind; form.body.value=record.body; form.confirmed.value=String(!!record.extra.memory.confirmed); form.supersedesId.value=record.extra.memory.supersedesId||''; form.sourceUrl.value=record.sourceUrl||''; form.scrollIntoView({behavior:'smooth',block:'start'}); }
  async function saveMemory(event) { event.preventDefault(); const project=selectedProject(); const data=new FormData(event.currentTarget); const id=data.get('id')||uid('memo'); const record={id,title:String(data.get('title')).trim(),body:String(data.get('body')).trim(),section:'sources',projectId:project.id,tags:['���상��'],sourceUrl:String(data.get('sourceUrl')).trim(),extra:{memory:{version:1,scope:'project',kind:data.get('kind'),confirmed:data.get('confirmed')==='true',sourceIds:[],supersedesId:String(data.get('supersedesId')).trim()}}}; const index=project.sources.findIndex(item=>item.id===id);if(index<0)project.sources.push(record);else project.sources[index]={...project.sources[index],...record};project.updatedAt=now();await persist('CREATIVE MEMORY��ۑ����܂���');renderTab('memory'); }

  function renderLink(panel, project) {
    const packageData = currentPackage(project);
    const selected = JSON.stringify(packageData, null, 2);
    panel.innerHTML = `<div class="workspace-head"><div><p class="eyebrow">AI LINK / ${esc(project.name)}</p><h2>HANDOFF <em>PACKET</em></h2><p>AI�֓n�������ƁAAI����߂���𓯂�ID�ŉ��������܂��B�ۑ��͊m�F��݂̂ł��B</p></div></div>
      <div class="ai-actions"><button id="copy-ai-context" type="button">AI�����w�����R�s�[</button><button id="download-package" type="button">��iJSON��ۑ�</button></div>
      <details><summary>AI�֓n��JSON�i�I�𒆂̍�i�j</summary><textarea readonly class="json-view">${esc(selected)}</textarea></details>
      <section class="import-zone"><h3>AI����̍X�V������荞��</h3><p>JSON�͒ǉ��E�X�V�E�d�����E�x�����m�F���Ă���ۑ����܂��B���������̍폜�͍s���܂���B</p><input id="ai-import-file" type="file" accept="application/json,.json"><textarea id="ai-import-text" placeholder="AI���Ԃ��� schemaVersion: 3 ��JSON��\��t��"></textarea><button id="preview-import" type="button">�������m�F</button><div id="import-preview"></div><hr><h3>AI���Ԃ����摜��ۊǂ���</h3><p>�摜���{�����̍�i�̖����ގ����Ƃ��ĕۑ����܂��B�L�����N�^�[�ɕR�t����ꍇ��CHARACTER DNA��ʂœo�^���Ă��������B</p><input id="ai-image-files" type="file" accept="image/png,image/jpeg,image/webp" multiple><button id="import-ai-images" type="button">�I���摜��ۑ�</button></section>`;
    $('#copy-ai-context').onclick = () => copyAIContext(project);
    $('#download-package').onclick = () => download(`aina-terminal-${project.id}.json`, JSON.stringify(packageData, null, 2), 'application/json');
    $('#ai-import-file').addEventListener('change', async event => { const file=event.target.files?.[0]; if(file) $('#ai-import-text').value=await file.text(); });
    $('#preview-import').onclick = previewImport;
    $('#import-ai-images').onclick = importAIImages;
  }

  async function copyAIContext(project) {
    const instruction = `�w�肳�ꂽ��iID�̎����p�b�P�[�W������Ă��������B\n��iID: ${project.id}\n����A�m��ݒ�A�����A��Ă���ʂ��A����ID���ێ����Ă��������B\n����ID�͍X�V���A�V�KID�͒ǉ����ł��B�폜�͏���ɍs��Ȃ��ł��������B\n�摜�͎擾�\�ȉ摜�t�@�C���Ƃ��ēn���A�ꎞblob URL�E���[�J����΃p�X�E�ˋ�URL��JSON�֕ۑ����Ȃ��ł��������B\n�{�l��UI�֎��ۂɎ�荞�܂��܂ł́A��荞�ݑ҂��ƕ񍐂��Ă��������B\n\n�����p�b�P�[�W:\n${JSON.stringify(currentPackage(project), null, 2)}`;
    try { await navigator.clipboard.writeText(instruction); message('AI LINK���R�s�[���܂���', 'success'); } catch { message('�R�s�[�Ɏ��s���܂����B����JSON���蓮�ŃR�s�[���Ă��������B', 'error'); }
  }

  function previewImport() {
    const project=selectedProject(), raw=$('#ai-import-text').value.trim(); if(!raw) { message('JSON��\��t���邩�I�����Ă��������B', 'error'); return; }
    try { const parsed=AinaShelf.packageData(JSON.parse(raw),project); if(parsed.project.id !== project.id) throw new Error('�ʍ�iID�ł��B�Ώۍ�i��I�ђ������A�V�K��i�Ƃ��Ď�荞��ł��������B'); const diff=AinaShelf.importDiff(parsed,project); pendingImport={raw,parsed,diff}; const lines=[['�ǉ�',diff.added],['�X�V',diff.updated],['�d�����',diff.duplicates],['�x��',diff.errors]]; $('#import-preview').innerHTML=`<div class="diff-grid">${lines.map(([label,list])=>`<div><b>${label}: ${list.length}</b><ul>${list.slice(0,8).map(item=>`<li>${esc(item.title)}</li>`).join('') || '<li>�Ȃ�</li>'}</ul></div>`).join('')}</div><button id="commit-import" type="button" ${diff.errors.length?'disabled':''}>���̍�����ۑ�����</button>`; $('#commit-import').onclick=commitImport; message(diff.errors.length?'�x�����������Ă���ۑ����Ă��������B':'�������m�F���Ă��������B�ۑ�����܂ŕύX����܂���B', diff.errors.length?'error':'info'); } catch(error) { pendingImport=null; $('#import-preview').innerHTML=''; message(`��荞�ݕs��: ${error.message}`, 'error'); }
  }

  async function commitImport() { if(!pendingImport)return; const project=selectedProject(); try { state.history=[{importedAt:now(),before:currentPackage(project)}]; const data=AinaShelf.packageData(JSON.parse(pendingImport.raw),project); const merged=AinaShelf.merge(project,data); const index=state.projects.findIndex(item=>item.id===project.id); state.projects[index]=merged; selectedProjectId=merged.id; pendingImport=null; await persist('AI�̍X�V����ۑ����܂���'); renderTab('link'); } catch(error) { message(`�ۑ����s: ${error.message}`, 'error'); } }

  async function importAIImages() { const project=selectedProject(); const files=[...($('#ai-image-files').files || [])]; if(!files.length){message('�摜��I�����Ă��������B','error');return;} try { for(const file of files) project.images.push({id:uid('image'),title:file.name.replace(/\.[^.]+$/,''),body:'AI�ԋp�摜�B���e���m�F���Ă��玑���֕R�t���Ă��������B',section:'images',projectId:project.id,assetType:'misc_reference',tags:['AI import'],status:'�m�F�҂�',imageUrl:await dataURL(file),extra:{originalName:file.name,originalMime:file.type,importedAt:now()}}); project.updatedAt=now(); await persist(`${files.length}����AI�ԋp�摜��ۑ����܂���`); renderTab('link'); } catch(error){message(error.message,'error');} }

  function renderBackup(panel, project) {
    panel.innerHTML=`<div class="workspace-head"><div><p class="eyebrow">BACKUP / LOCAL WORKSPACE</p><h2>DATA <em>SAFETY</em></h2><p>JSON�o�b�N�A�b�v�ɂ͂��̃u���E�U�ɕۑ������摜���{���܂߂܂��B���J�e���_�[�̃f�[�^�͊܂݂܂���B</p></div></div><div class="ai-actions"><button id="download-backup" type="button">�S��i�o�b�N�A�b�v��ۑ�</button><label class="file-button">�o�b�N�A�b�v�𕜌�<input id="restore-backup" type="file" accept="application/json,.json"></label></div><div class="workspace-note">�����͊�����i�𖳒f�ō폜���܂���B������iID�͍����v���r���[��ɍX�V�A��ID�͐V�K��i�Ƃ��Ēǉ����܂��B</div><section class="import-zone"><div id="restore-preview"></div></section>`;
    $('#download-backup').onclick=()=>download(`aina-terminal-backup-${new Date().toISOString().slice(0,10)}.json`,JSON.stringify({format:'aina-terminal-backup',version:1,exportedAt:now(),snapshot:state},null,2),'application/json');
    $('#restore-backup').addEventListener('change',previewRestore);
  }

  async function previewRestore(event) { const file=event.target.files?.[0]; if(!file)return; try {const raw=JSON.parse(await file.text()); const incoming=raw?.snapshot; if(!incoming || !Array.isArray(incoming.projects))throw new Error('AINA TERMINAL�̃o�b�N�A�b�v�ł͂���܂���B'); const added=incoming.projects.filter(project=>!state.projects.some(current=>current.id===project.id));const updates=incoming.projects.filter(project=>state.projects.some(current=>current.id===project.id)); pendingImport={backup:normalizeState(incoming)}; $('#restore-preview').innerHTML=`<p>�V�K��i ${added.length}�� / ������i�ւ̍����m�F ${updates.length}��</p><button id="commit-restore" type="button">�������e���m�F���ĕۑ�</button>`; $('#commit-restore').onclick=commitRestore; message('���������m�F���Ă��������B������i�͍폜����܂���B');}catch(error){message(`�����ł��܂���: ${error.message}`,'error');}}
  async function commitRestore(){if(!pendingImport?.backup)return; const incoming=pendingImport.backup; for(const next of incoming.projects){const old=state.projects.find(project=>project.id===next.id);if(!old){state.projects.push(next);continue;} const data=currentPackage(next);state.projects[state.projects.indexOf(old)]=AinaShelf.merge(old,AinaShelf.packageData(data,old));} selectedProjectId=state.current||selectedProjectId||state.projects[0]?.id||'';pendingImport=null;await persist('�o�b�N�A�b�v�𕜌����܂���');renderTab('backup');}

  function download(filename, text, type) { const blob=new Blob([text],{type});const url=URL.createObjectURL(blob);const link=document.createElement('a');link.href=url;link.download=filename;link.click();setTimeout(()=>URL.revokeObjectURL(url),1000); }
  function bindImageActions(root, project) { root.querySelectorAll('[data-download-image]').forEach(button=>button.onclick=()=>{const image=imageById(project,button.dataset.downloadImage);if(!image?.imageUrl)return;const link=document.createElement('a');link.href=image.imageUrl;link.download=(image.extra?.originalName||`${image.title}.png`).replace(/[^\w.-]+/g,'_');link.click();}); root.querySelectorAll('.local-image').forEach(card=>card.addEventListener('dragstart',event=>{const image=imageById(project,card.dataset.imageId);if(!image?.imageUrl)return;event.dataTransfer.effectAllowed='copy';event.dataTransfer.setData('text/uri-list',image.imageUrl);event.dataTransfer.setData('text/plain',image.title);event.dataTransfer.setData('DownloadURL',`${image.extra?.originalMime||'image/png'}:${image.extra?.originalName||'aina-reference.png'}:${image.imageUrl}`);})); }

  window.AinaWorkspaceOpen = function(tab='overview') { if(!dialog.open){dialog.showModal();renderWorkspace();} if(tab&&tab!=='overview')renderTab(tab); };
  document.addEventListener('click', event => { const trigger=event.target.closest('#open-workspace'); if(trigger){dialog.showModal();renderWorkspace();message('���̃u���E�U���̌l�������J���܂����B');} if(event.target.closest('#close-workspace'))dialog.close(); const tab=event.target.closest('[data-workspace-tab]');if(tab)renderTab(tab.dataset.workspaceTab); });
  read().catch(error=>message(`���[�J���ۑ���ǂݍ��߂܂���: ${error.message}`, 'error'));
})();

