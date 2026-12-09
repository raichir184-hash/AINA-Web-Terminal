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

  async function persist(note = 'このブラウザ内へ保存済み') {
    if (busy) return;
    busy = true;
    message('保存中…');
    try {
      state.current = selectedProjectId;
      await storage.save(state);
      const readback = normalizeState(await storage.load());
      const original = selectedProject();
      const verified = readback.projects.find(project => project.id === original?.id);
      if (original && !verified) throw new Error('保存後の再読込確認に失敗しました。');
      state = readback;
      message(`${note} · 再読込確認済み`, 'success');
    } catch (error) {
      message(`保存失敗: ${error.message || '容量または別タブの競合を確認してください。'}`, 'error');
    } finally {
      busy = false;
    }
  }

  function makeProject(name) {
    const project = AinaShelf.fresh(name.trim() || '名称未設定の作品', uid('project'));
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
      <button type="button" data-download-image="${esc(image.id)}">保存</button>
    </article>`;
  }

  function renderWorkspace() {
    const project = selectedProject();
    content.innerHTML = `<div class="workspace-hud"><span>MY ARCHIVE</span><span>LOCAL NODE / SECURE</span><span>NO CLOUD SYNC</span></div><nav class="workspace-tabs" aria-label="個人資料">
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
      panel.innerHTML = `<div class="workspace-head"><div><p class="eyebrow">LOCAL ONLY / PRIVATE ARCHIVE</p><h2>MY <em>ARCHIVE</em></h2><p>公開テンダーと完全に分離された、このブラウザ専用の制作資料です。</p></div><div class="archive-rank"><b>LV. 01</b><span>CREATOR NODE</span></div></div>
        <label class="field">作品を選択<select id="workspace-project">${projectOptions()}</select></label>
        <form id="new-project" class="inline-form"><input name="name" maxlength="120" placeholder="新しい作品名"><button>作品を作成</button></form>
        ${project ? `<div class="workspace-stats"><span><b>${project.characters.length}</b> CHARACTERS</span><span><b>${project.sources.length}</b> MEMORIES</span><span><b>${project.images.length}</b> ORIGINAL IMAGES</span></div><section class="command-deck"><button type="button" data-go="dna"><i>01</i><b>CHARACTER DNA</b><small>キャラの固定事項と原本を登録</small></button><button type="button" data-go="memory"><i>02</i><b>CREATIVE MEMORY</b><small>正史・ルール・改善点を整理</small></button><button type="button" data-go="link"><i>03</i><b>AI LINK</b><small>AIへ渡し、候補を取り込む</small></button><button type="button" data-go="backup"><i>04</i><b>BACKUP VAULT</b><small>別端末へ持ち出せるJSON</small></button></section><div class="workspace-note">作品ID: <code>${esc(project.id)}</code><br>保存先: このブラウザの IndexedDB。別の端末・ブラウザには自動同期されません。</div>` : `<div class="workspace-empty">作品を作成すると、キャラクター資料と制作メモリを登録できます。</div>`}`;
      $('#workspace-project')?.addEventListener('change', event => { selectedProjectId = event.target.value; renderWorkspace(); });
      $('#new-project')?.addEventListener('submit', async event => { event.preventDefault(); makeProject(new FormData(event.currentTarget).get('name')); await persist('新しい作品を保存しました'); renderWorkspace(); });
      panel.querySelectorAll('[data-go]').forEach(button => button.onclick = () => renderTab(button.dataset.go));
      return;
    }
    if (!project) {
      const pages = {
        dna: ['CHARACTER DNA', '\u30ad\u30e3\u30e9\u30af\u30bf\u30fc\u8a2d\u5b9a', '\u540d\u524d\u3001\u5916\u898b\u3001\u8863\u88c5\u3001\u4e09\u9762\u56f3\u306a\u3069\u306e\u8cc7\u6599\u3092\u4f5c\u54c1\u3054\u3068\u306b\u4fdd\u5b58\u3057\u307e\u3059\u3002'],
        images: ['IMAGE LIBRARY', '\u753b\u50cf\u30e9\u30a4\u30d6\u30e9\u30ea', '\u539f\u672c\u753b\u50cf\u3001\u30bf\u30b0\u3001\u30d5\u30a9\u30eb\u30c0\u3001\u8868\u793a\u6bd4\u7387\u3092\u4f5c\u54c1\u5185\u3067\u6574\u7406\u3057\u307e\u3059\u3002'],
        world: ['WORLD ARCHIVE', '\u4e16\u754c\u89b3\u30a2\u30fc\u30ab\u30a4\u30d6', '\u821e\u53f0\u3001\u6b74\u53f2\u3001\u5730\u57df\u3001\u6587\u5316\u3001\u6280\u8853\u306a\u3069\u306e\u8a2d\u5b9a\u3092\u307e\u3068\u3081\u307e\u3059\u3002'],
        organization: ['ORGANIZATION ARCHIVE', '\u7d44\u7e54\u30a2\u30fc\u30ab\u30a4\u30d6', '\u7d44\u7e54\u306e\u8aac\u660e\u3001\u6240\u5c5e\u30ad\u30e3\u30e9\u30af\u30bf\u30fc\u3001\u5f79\u8077\u3001\u95a2\u4fc2\u3059\u308b\u7d44\u7e54\u3092\u7ba1\u7406\u3057\u307e\u3059\u3002'],
        groups: ['CHARACTER GROUPS', '\u30ad\u30e3\u30e9\u30af\u30bf\u30fc\u30b0\u30eb\u30fc\u30d7', '\u30c1\u30fc\u30e0\u3084\u30a8\u30d4\u30bd\u30fc\u30c9\u3054\u3068\u306b\u4f7f\u3046\u30ad\u30e3\u30e9\u30af\u30bf\u30fc\u3092\u30bb\u30c3\u30c8\u3067\u4fdd\u5b58\u3057\u307e\u3059\u3002'],
        relations: ['RELATIONSHIPS', '\u30ad\u30e3\u30e9\u30af\u30bf\u30fc\u95a2\u4fc2', '\u95a2\u4fc2\u306e\u540d\u79f0\u3068\u65b9\u5411\u3092\u8a18\u9332\u3057\u3001\u767b\u5834\u4eba\u7269\u306e\u3064\u306a\u304c\u308a\u3092\u6574\u7406\u3057\u307e\u3059\u3002'],
        memory: ['CREATIVE MEMORY', '\u5236\u4f5c\u30e1\u30e2\u30ea', '\u78ba\u5b9a\u8a2d\u5b9a\u3001\u4eee\u8aac\u3001\u6210\u529f\u30d7\u30ed\u30f3\u30d7\u30c8\u3001\u6539\u5584\u70b9\u3092\u5206\u3051\u3066\u84c4\u7a4d\u3057\u307e\u3059\u3002'],
        link: ['AI LINK', 'AI\u3078\u6e21\u3059\u5236\u4f5c\u30d1\u30c3\u30b1\u30fc\u30b8', '\u9078\u629e\u3057\u305f\u8a2d\u5b9a\u3084\u753b\u50cf\u3092\u307e\u3068\u3081\u3066\u30b3\u30d4\u30fc\u7528\u306b\u51fa\u529b\u3057\u307e\u3059\u3002'],
        backup: ['BACKUP VAULT', '\u30d0\u30c3\u30af\u30a2\u30c3\u30d7\u4fdd\u7ba1\u5eab', '\u500b\u4eba\u8cc7\u6599\u3092JSON\u3067\u66f8\u304d\u51fa\u3057\u3001\u5225\u306e\u30d6\u30e9\u30a6\u30b6\u3067\u5fa9\u5143\u3057\u307e\u3059\u3002']
      };
      const [code, title, description] = pages[tab] || pages.dna;
      panel.innerHTML = `<section class="workspace-empty-page"><p class="eyebrow">${code} / PRIVATE ARCHIVE</p><h2>${title}</h2><p>${description}</p><div class="workspace-empty-callout"><b>\u4f5c\u54c1\u30a2\u30fc\u30ab\u30a4\u30d6\u304c\u307e\u3060\u3042\u308a\u307e\u305b\u3093</b><span>\u6700\u521d\u306b\u4f5c\u54c1\u3092\u4f5c\u6210\u3059\u308b\u3068\u3001\u3053\u306e\u30da\u30fc\u30b8\u306e\u8cc7\u6599\u3092\u8ffd\u52a0\u3067\u304d\u307e\u3059\u3002</span><button type="button" data-empty-create>\u4f5c\u54c1\u3092\u4f5c\u6210\u3059\u308b</button></div></section>`;
      panel.querySelector('[data-empty-create]').onclick = () => renderTab('overview');
      return;
    }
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
    panel.innerHTML=`<div class="workspace-head"><div><p class="eyebrow">${config.title} / ${esc(project.name)}</p><h2>${config.name.toUpperCase()} <em>DATABASE</em></h2><p>作品内IDでキャラクターや資料を関連付け、名称変更後も参照を維持します。</p></div></div>
      <form id="entity-form" class="workspace-form"><input name="id" type="hidden"><label class="field">名前<input name="title" required maxlength="120"></label><label class="field">説明・設定<textarea name="body" maxlength="12000"></textarea></label>
      ${kind==='organization'||kind==='groups'?`<label class="field">所属キャラクター（複数選択）<select name="members" multiple size="${Math.min(Math.max(characters.length,2),6)}">${options}</select></label>`:''}
      ${kind==='organization'?'<label class="field">所属世界のID<input name="worldId" maxlength="120" placeholder="任意"></label>':''}
      ${kind==='relations'?`<div class="grid-2"><label class="field">人物 A<select name="from" required>${options}</select></label><label class="field">人物 B<select name="to" required>${options}</select></label></div><label class="field">関係の向き<select name="direction"><option value="mutual">相互</option><option value="one-way">一方向</option></select></label>`:''}
      <div class="form-actions"><button type="submit">${config.name}を保存</button><button type="reset">入力をリセット</button></div></form>
      <div class="workspace-list"><h3>${config.title} / ${list.length}</h3>${list.map(record=>`<article class="record-card"><div><b>${esc(record.title)}</b><small>ID: ${esc(record.id)}</small><p>${esc(record.body||'')}</p>${record.members?.length?`<small>MEMBERS: ${record.members.map(id=>esc(characters.find(c=>c.id===id)?.title||id)).join(' / ')}</small>`:''}</div><button type="button" data-edit-entity="${esc(record.id)}">編集</button></article>`).join('')||'<p class="muted">まだ登録されていません。</p>'}</div>`;
    $('#entity-form').onsubmit=async event=>{event.preventDefault();const form=event.currentTarget,data=new FormData(form),id=data.get('id')||uid(kind),record={id,title:String(data.get('title')).trim(),body:String(data.get('body')).trim(),section:config.shelf,projectId:project.id,tags:[],extra:{kind:kind==='groups'?'group':kind,members:[...form.elements.members?.selectedOptions||[]].map(option=>option.value),worldId:String(data.get('worldId')||''),from:String(data.get('from')||''),to:String(data.get('to')||''),direction:String(data.get('direction')||'mutual')}};const index=project[config.shelf].findIndex(item=>item.id===id);if(index<0)project[config.shelf].push(record);else project[config.shelf][index]={...project[config.shelf][index],...record};project.updatedAt=now();await persist(`${config.name}を保存しました`);renderTab(kind)};
    panel.querySelectorAll('[data-edit-entity]').forEach(button=>button.onclick=()=>{const record=project[config.shelf].find(item=>item.id===button.dataset.editEntity);if(!record)return;const form=$('#entity-form');form.id.value=record.id;form.title.value=record.title;form.body.value=record.body||'';if(form.elements.members)for(const option of form.elements.members.options)option.selected=(record.members||[]).includes(option.value);if(form.elements.worldId)form.elements.worldId.value=record.extra?.worldId||'';if(form.elements.from)form.elements.from.value=record.extra?.from||'';if(form.elements.to)form.elements.to.value=record.extra?.to||'';if(form.elements.direction)form.elements.direction.value=record.extra?.direction||'mutual';form.scrollIntoView({behavior:'smooth',block:'start'})});
  }

  function renderImageLibrary(panel, project) {
    const prefs = state.preferences || (state.preferences = {});
    const ratio = prefs.imageRatio || 'original';
    const size = prefs.imageSize || 'medium';
    const query = prefs.imageQuery || '';
    const images = project.images.filter(image => [image.title, image.body, image.assetType, ...(image.tags || [])].join(' ').toLowerCase().includes(query.toLowerCase()));
    panel.innerHTML = `<div class="workspace-head"><div><p class="eyebrow">IMAGE LIBRARY / ${esc(project.name)}</p><h2>REFERENCE <em>VAULT</em></h2><p>原本画像を保管し、表示比率とカードサイズを切り替えます。変更は表示だけに適用されます。</p></div></div>
      <form id="image-upload" class="workspace-form"><div class="grid-2"><label class="field">画像を追加<input name="files" type="file" accept="image/png,image/jpeg,image/webp" multiple></label><label class="field">画像の分類<select name="assetType"><option value="reference">その他</option><option value="character_turnaround">三面図</option><option value="character_expression_sheet">表情</option><option value="character_outfit_sheet">衣装</option><option value="key_visual">立ち絵・キービジュアル</option><option value="weapon_sheet">武器</option><option value="background_grid">背景</option></select></label></div><label class="field">タグ（カンマ区切り）<input name="tags" maxlength="300"></label><button type="submit">画像をライブラリに追加</button></form>
      <div class="image-toolbar"><label>検索<input id="image-search" type="search" value="${esc(query)}" placeholder="名前・分類・タグ"></label><label>表示比率<select id="image-ratio"><option value="original" ${ratio==='original'?'selected':''}>ORIGINAL</option><option value="16/9" ${ratio==='16/9'?'selected':''}>16:9</option><option value="4/3" ${ratio==='4/3'?'selected':''}>4:3</option><option value="3/4" ${ratio==='3/4'?'selected':''}>3:4</option><option value="1/1" ${ratio==='1/1'?'selected':''}>1:1</option><option value="9/16" ${ratio==='9/16'?'selected':''}>9:16</option></select></label><label>カード<select id="image-size"><option value="small" ${size==='small'?'selected':''}>小</option><option value="medium" ${size==='medium'?'selected':''}>中</option><option value="large" ${size==='large'?'selected':''}>大</option></select></label></div>
      <div class="image-library-grid size-${esc(size)} ratio-${ratio.replace('/','-')}">${images.map(image => imageCard(project,image)).join('') || '<p class="muted">画像はまだ登録されていません。</p>'}</div>`;
    $('#image-ratio').onchange=event=>{prefs.imageRatio=event.target.value;renderTab('images')};
    $('#image-size').onchange=event=>{prefs.imageSize=event.target.value;renderTab('images')};
    $('#image-search').oninput=event=>{prefs.imageQuery=event.target.value;const pos=event.target.selectionStart;renderTab('images');const input=$('#image-search');input.focus();input.setSelectionRange(pos,pos)};
    $('#image-upload').onsubmit=async event=>{event.preventDefault();const form=new FormData(event.currentTarget);const files=[...form.getAll('files')].filter(file=>file instanceof File&&file.size);try{for(const file of files){const dataUrl=await dataURL(file);project.images.push({id:uid('image'),title:file.name.replace(/\\.[^.]+$/,''),body:'',section:'images',projectId:project.id,assetType:form.get('assetType'),tags:String(form.get('tags')).split(',').map(tag=>tag.trim()).filter(Boolean),status:'saved',imageUrl:dataUrl,extra:{originalName:file.name,originalMime:file.type}})}await persist(`${files.length}件の画像を保存しました`);renderTab('images')}catch(error){message(error.message,'error')}};
    bindImageActions(panel,project);
  }

  function renderDNA(panel, project) {
    const characters = project.characters || [];
    const thumbnailFor = character => {
      const refs = character.extra?.dna?.referenceIds || {};
      return imageById(project, refs.front)?.imageUrl || character.views?.front || imageById(project, refs.sheet)?.imageUrl || '';
    };
    const inspectorMarkup = character => {
      if (!character) return `<div class="character-empty"><span>CHARACTER ARCHIVE / EMPTY</span><b>まだキャラクターがいません</b><p>最初のキャラクターを登録すると、ここにプロフィールと参照画像が表示されます。</p></div>`;
      const refs = character.extra?.dna?.referenceIds || {};
      const images = [['FRONT', imageById(project, refs.front)?.imageUrl || character.views?.front], ['SIDE', imageById(project, refs.side)?.imageUrl || character.views?.side], ['BACK', imageById(project, refs.back)?.imageUrl || character.views?.back], ['SHEET', imageById(project, refs.sheet)?.imageUrl]];
      const approved = character.extra?.dna?.approval === 'user_confirmed';
      return `<div class="character-inspector-grid"><div class="character-stage">${thumbnailFor(character) ? `<img src="${esc(thumbnailFor(character))}" alt="${esc(character.title)} reference" draggable="true">` : `<div class="character-no-image"><span>NO KEY ART</span><b>${esc(character.title.slice(0,2))}</b></div>`}<span class="stage-code">${approved ? 'CONFIRMED' : 'UNCONFIRMED'} / ${esc(character.extra?.dna?.designRevision || 'design-01')}</span></div><div class="character-profile"><p class="eyebrow">CHARACTER DOSSIER / ${esc(character.id)}</p><h3>${esc(character.title)}</h3><span class="character-status ${approved ? 'confirmed' : ''}">${approved ? '設定確認済み' : '設定確認待ち'}</span><p>${esc(character.body || '')}</p><div class="character-locks">${(character.extra?.dna?.lockedElements || []).map(item => `<span>◆ ${esc(item)}</span>`).join('') || '<small>固定事項はまだありません</small>'}</div><div class="character-turnaround">${images.map(([label,src]) => `<div class="turnaround-cell"><small>${label}</small>${src ? `<img src="${esc(src)}" alt="${esc(character.title)} ${label}" draggable="true">` : '<span>未登録</span>'}</div>`).join('')}</div><button type="button" class="character-edit-button" data-inspector-edit="${esc(character.id)}">プロフィールを編集 <span>→</span></button></div></div>`;
    };
    const rosterMarkup = characters.length ? characters.map((character,index) => `<button type="button" class="character-roster-card ${index===0?'selected':''}" data-select-character="${esc(character.id)}" aria-pressed="${index===0}"><span class="roster-portrait">${thumbnailFor(character) ? `<img src="${esc(thumbnailFor(character))}" alt="" draggable="true">` : `<b>${esc(character.title.slice(0,2))}</b>`}</span><span class="roster-label"><b>${esc(character.title)}</b><small>${character.extra?.dna?.approval==='user_confirmed'?'CONFIRMED':'PENDING'} · ${esc(character.extra?.dna?.designRevision||'design-01')}</small></span><span class="roster-chevron">›</span></button>`).join('') : '<p class="character-roster-empty">登録済みキャラクターはありません。</p>';
    panel.innerHTML = `<div class="workspace-head"><div><p class="eyebrow">CHARACTER DNA / ${esc(project.name)}</p><h2>IDENTITY <em>LOCK</em></h2><p>確定した設定と未確定の案を分け、原本画像をこのブラウザに保持します。</p></div></div>
      <section class="character-archive" aria-label="Character archive"><div class="character-archive-head"><div><span>CHARACTER ARCHIVE</span><b>${characters.length} / REGISTERED</b></div><span>LOCAL DOSSIER · ${esc(project.name)}</span></div><div class="character-roster">${rosterMarkup}</div><div id="character-inspector" class="character-inspector">${inspectorMarkup(characters[0])}</div></section>
      <form id="dna-form" class="workspace-form">
        <input name="id" type="hidden"><div class="grid-2"><label class="field">キャラクター名<input name="title" required maxlength="120"></label><label class="field">設計版<input name="revision" maxlength="80" placeholder="design-01"></label></div>
        <label class="field">外見・設定<textarea name="body" required maxlength="12000" placeholder="顔、髪、体格、性格、衣装、配色…"></textarea></label>
        <label class="field">固定事項（1行ごと）<textarea name="locks" maxlength="6000" placeholder="白銀の髪\n緑の瞳\n翼と金のリング"></textarea></label>
        <div class="grid-2"><label class="field">状態<select name="approval"><option value="unconfirmed">未確定 / 要確認</option><option value="user_confirmed">ユーザー確認済み</option></select></label><label class="field">タグ（カンマ区切り）<input name="tags" maxlength="300" placeholder="主人公, 天使"></label></div>
        <fieldset><legend>方向別画像（PNG / JPEG / WebP、各3MBまで）</legend><div class="grid-3"><label class="upload-box">正面<input type="file" accept="image/png,image/jpeg,image/webp" name="front"></label><label class="upload-box">側面<input type="file" accept="image/png,image/jpeg,image/webp" name="side"></label><label class="upload-box">背面<input type="file" accept="image/png,image/jpeg,image/webp" name="back"></label></div><label class="upload-box">三面図シート<input type="file" accept="image/png,image/jpeg,image/webp" name="sheet"></label></fieldset>
        <div class="form-actions"><button type="submit">DNAを保存</button><button type="button" id="dna-reset">入力をリセット</button></div>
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
    if (!IMAGE_TYPES.has(file.type)) throw new Error('画像形式はPNG・JPEG・WebPのみです。');
    if (!file.size || file.size > MAX_IMAGE_BYTES) throw new Error('画像は1枚3MB以下にしてください。');
    return new Promise((resolve, reject) => { const reader = new FileReader(); reader.onerror = () => reject(new Error('画像の読み込みに失敗しました。')); reader.onload = () => resolve(reader.result); reader.readAsDataURL(file); });
  }

  async function saveDNA(event) {
    event.preventDefault();
    const project = selectedProject(); if (!project) return;
    const form = event.currentTarget, data = new FormData(form);
    try {
      const id = data.get('id') || uid('character');
      const referenceIds = {...(project.characters.find(item => item.id === id)?.extra?.dna?.referenceIds || {})};
      for (const [field, label, type] of [['front','正面','character_turnaround'],['side','側面','character_turnaround'],['back','背面','character_turnaround'],['sheet','三面図シート','character_turnaround']]) {
        const file = data.get(field); if (!(file instanceof File) || !file.size) continue;
        const imageId = uid('image');
        project.images.push({id:imageId, title:`${data.get('title')} / ${label}`, body:'原本画像', section:'images', projectId:project.id, characterId:id, assetType:type, tags:[label], status:'保存済み', imageUrl:await dataURL(file), extra:{originalName:file.name, originalMime:file.type, role:field}});
        referenceIds[field] = imageId;
      }
      const record = {id, title:String(data.get('title')).trim(), body:String(data.get('body')).trim(), section:'characters', projectId:project.id, subsection:'キャラDNA', status:data.get('approval') === 'user_confirmed' ? 'confirmed' : 'unconfirmed', tags:String(data.get('tags')).split(',').map(value => value.trim()).filter(Boolean), locks:String(data.get('locks')).trim(), views:{front:'',side:'',back:''}, extra:{dna:{version:1, identity:{}, lockedElements:String(data.get('locks')).split('\n').map(value=>value.trim()).filter(Boolean), referenceIds, designRevision:String(data.get('revision')).trim() || 'design-01', approval:data.get('approval'), sourceIds:[]}}};
      for (const direction of ['front','side','back']) record.views[direction] = imageById(project, referenceIds[direction])?.imageUrl || '';
      const index = project.characters.findIndex(item => item.id === id); if (index < 0) project.characters.push(record); else project.characters[index] = {...project.characters[index], ...record};
      project.updatedAt = now();
      await persist('CHARACTER DNAを保存しました'); renderTab('dna');
    } catch (error) { message(error.message, 'error'); }
  }

  function renderMemory(panel, project) {
    const records = project.sources.filter(source => source.extra?.memory);
    panel.innerHTML = `<div class="workspace-head"><div><p class="eyebrow">CREATIVE MEMORY / ${esc(project.name)}</p><h2>WORK <em>MEMORY</em></h2><p>正史・決定・制作制約・メモを混ぜずに、出典と状態を保って保存します。</p></div></div>
      <form id="memory-form" class="workspace-form"><input name="id" type="hidden"><div class="grid-2"><label class="field">見出し<input name="title" required maxlength="120"></label><label class="field">種類<select name="kind"><option value="canon">確定設定 / CANON</option><option value="decision">決定事項 / DECISION</option><option value="constraint">制作ルール / CONSTRAINT</option><option value="note">メモ / NOTE</option></select></label></div><label class="field">本文<textarea name="body" required maxlength="24000"></textarea></label><div class="grid-2"><label class="field">確認状態<select name="confirmed"><option value="false">未確定</option><option value="true">確認済み</option></select></label><label class="field">置き換える資料ID（任意）<input name="supersedesId" maxlength="150"></label></div><label class="field">出典URL（任意）<input name="sourceUrl" type="url" maxlength="1000" placeholder="https://"></label><div class="form-actions"><button>メモリを保存</button><button type="button" id="memory-reset">入力をリセット</button></div></form>
      <div class="workspace-list"><h3>SAVED MEMORY</h3>${records.length ? records.map(record => `<article class="record-card"><div><b>${esc(record.title)}</b><small>${esc(record.extra.memory.kind).toUpperCase()} · ${record.extra.memory.confirmed ? 'CONFIRMED' : 'UNCONFIRMED'}</small><p>${esc(record.body)}</p></div><button type="button" data-edit-memory="${esc(record.id)}">編集</button></article>`).join('') : '<p class="muted">まだ保存されていません。</p>'}</div>`;
    $('#memory-form').addEventListener('submit', saveMemory); $('#memory-reset').onclick = () => $('#memory-form').reset();
    panel.querySelectorAll('[data-edit-memory]').forEach(button => button.onclick = () => editMemory(button.dataset.editMemory));
  }

  function editMemory(id) { const record = selectedProject()?.sources.find(item=>item.id===id); if (!record) return; const form=$('#memory-form'); form.id.value=record.id; form.title.value=record.title; form.kind.value=record.extra.memory.kind; form.body.value=record.body; form.confirmed.value=String(!!record.extra.memory.confirmed); form.supersedesId.value=record.extra.memory.supersedesId||''; form.sourceUrl.value=record.sourceUrl||''; form.scrollIntoView({behavior:'smooth',block:'start'}); }
  async function saveMemory(event) { event.preventDefault(); const project=selectedProject(); const data=new FormData(event.currentTarget); const id=data.get('id')||uid('memo'); const record={id,title:String(data.get('title')).trim(),body:String(data.get('body')).trim(),section:'sources',projectId:project.id,tags:['制作メモ'],sourceUrl:String(data.get('sourceUrl')).trim(),extra:{memory:{version:1,scope:'project',kind:data.get('kind'),confirmed:data.get('confirmed')==='true',sourceIds:[],supersedesId:String(data.get('supersedesId')).trim()}}}; const index=project.sources.findIndex(item=>item.id===id);if(index<0)project.sources.push(record);else project.sources[index]={...project.sources[index],...record};project.updatedAt=now();await persist('CREATIVE MEMORYを保存しました');renderTab('memory'); }

  function renderLink(panel, project) {
    const packageData = currentPackage(project);
    const selected = JSON.stringify(packageData, null, 2);
    panel.innerHTML = `<div class="workspace-head"><div><p class="eyebrow">AI LINK / ${esc(project.name)}</p><h2>HANDOFF <em>PACKET</em></h2><p>AIへ渡す資料と、AIから戻る候補を同じIDで往復させます。保存は確認後のみです。</p></div></div>
      <div class="ai-actions"><button id="copy-ai-context" type="button">AI向け指示をコピー</button><button id="download-package" type="button">作品JSONを保存</button></div>
      <details><summary>AIへ渡すJSON（選択中の作品）</summary><textarea readonly class="json-view">${esc(selected)}</textarea></details>
      <section class="import-zone"><h3>AIからの更新候補を取り込む</h3><p>JSONは追加・更新・重複候補・警告を確認してから保存します。既存資料の削除は行いません。</p><input id="ai-import-file" type="file" accept="application/json,.json"><textarea id="ai-import-text" placeholder="AIが返した schemaVersion: 3 のJSONを貼り付け"></textarea><button id="preview-import" type="button">差分を確認</button><div id="import-preview"></div><hr><h3>AIが返した画像を保管する</h3><p>画像原本をこの作品の未分類資料として保存します。キャラクターに紐付ける場合はCHARACTER DNA画面で登録してください。</p><input id="ai-image-files" type="file" accept="image/png,image/jpeg,image/webp" multiple><button id="import-ai-images" type="button">選択画像を保存</button></section>`;
    $('#copy-ai-context').onclick = () => copyAIContext(project);
    $('#download-package').onclick = () => download(`aina-terminal-${project.id}.json`, JSON.stringify(packageData, null, 2), 'application/json');
    $('#ai-import-file').addEventListener('change', async event => { const file=event.target.files?.[0]; if(file) $('#ai-import-text').value=await file.text(); });
    $('#preview-import').onclick = previewImport;
    $('#import-ai-images').onclick = importAIImages;
  }

  async function copyAIContext(project) {
    const instruction = `指定された作品IDの資料パッケージを作ってください。\n作品ID: ${project.id}\n原作、確定設定、推測、提案を区別し、既存IDを維持してください。\n同じIDは更新候補、新規IDは追加候補です。削除は勝手に行わないでください。\n画像は取得可能な画像ファイルとして渡し、一時blob URL・ローカル絶対パス・架空URLはJSONへ保存しないでください。\n本人のUIへ実際に取り込まれるまでは、取り込み待ちと報告してください。\n\n資料パッケージ:\n${JSON.stringify(currentPackage(project), null, 2)}`;
    try { await navigator.clipboard.writeText(instruction); message('AI LINKをコピーしました', 'success'); } catch { message('コピーに失敗しました。下のJSONを手動でコピーしてください。', 'error'); }
  }

  function previewImport() {
    const project=selectedProject(), raw=$('#ai-import-text').value.trim(); if(!raw) { message('JSONを貼り付けるか選択してください。', 'error'); return; }
    try { const parsed=AinaShelf.packageData(JSON.parse(raw),project); if(parsed.project.id !== project.id) throw new Error('別作品IDです。対象作品を選び直すか、新規作品として取り込んでください。'); const diff=AinaShelf.importDiff(parsed,project); pendingImport={raw,parsed,diff}; const lines=[['追加',diff.added],['更新',diff.updated],['重複候補',diff.duplicates],['警告',diff.errors]]; $('#import-preview').innerHTML=`<div class="diff-grid">${lines.map(([label,list])=>`<div><b>${label}: ${list.length}</b><ul>${list.slice(0,8).map(item=>`<li>${esc(item.title)}</li>`).join('') || '<li>なし</li>'}</ul></div>`).join('')}</div><button id="commit-import" type="button" ${diff.errors.length?'disabled':''}>この差分を保存する</button>`; $('#commit-import').onclick=commitImport; message(diff.errors.length?'警告を解決してから保存してください。':'差分を確認してください。保存するまで変更されません。', diff.errors.length?'error':'info'); } catch(error) { pendingImport=null; $('#import-preview').innerHTML=''; message(`取り込み不可: ${error.message}`, 'error'); }
  }

  async function commitImport() { if(!pendingImport)return; const project=selectedProject(); try { state.history=[{importedAt:now(),before:currentPackage(project)}]; const data=AinaShelf.packageData(JSON.parse(pendingImport.raw),project); const merged=AinaShelf.merge(project,data); const index=state.projects.findIndex(item=>item.id===project.id); state.projects[index]=merged; selectedProjectId=merged.id; pendingImport=null; await persist('AIの更新候補を保存しました'); renderTab('link'); } catch(error) { message(`保存失敗: ${error.message}`, 'error'); } }

  async function importAIImages() { const project=selectedProject(); const files=[...($('#ai-image-files').files || [])]; if(!files.length){message('画像を選択してください。','error');return;} try { for(const file of files) project.images.push({id:uid('image'),title:file.name.replace(/\.[^.]+$/,''),body:'AI返却画像。内容を確認してから資料へ紐付けてください。',section:'images',projectId:project.id,assetType:'misc_reference',tags:['AI import'],status:'確認待ち',imageUrl:await dataURL(file),extra:{originalName:file.name,originalMime:file.type,importedAt:now()}}); project.updatedAt=now(); await persist(`${files.length}枚のAI返却画像を保存しました`); renderTab('link'); } catch(error){message(error.message,'error');} }

  function renderBackup(panel, project) {
    panel.innerHTML=`<div class="workspace-head"><div><p class="eyebrow">BACKUP / LOCAL WORKSPACE</p><h2>DATA <em>SAFETY</em></h2><p>JSONバックアップにはこのブラウザに保存した画像原本を含めます。公開テンダーのデータは含みません。</p></div></div><div class="ai-actions"><button id="download-backup" type="button">全作品バックアップを保存</button><label class="file-button">バックアップを復元<input id="restore-backup" type="file" accept="application/json,.json"></label></div><div class="workspace-note">復元は既存作品を無断で削除しません。同じ作品IDは差分プレビュー後に更新、別IDは新規作品として追加します。</div><section class="import-zone"><div id="restore-preview"></div></section>`;
    $('#download-backup').onclick=()=>download(`aina-terminal-backup-${new Date().toISOString().slice(0,10)}.json`,JSON.stringify({format:'aina-terminal-backup',version:1,exportedAt:now(),snapshot:state},null,2),'application/json');
    $('#restore-backup').addEventListener('change',previewRestore);
  }

  async function previewRestore(event) { const file=event.target.files?.[0]; if(!file)return; try {const raw=JSON.parse(await file.text()); const incoming=raw?.snapshot; if(!incoming || !Array.isArray(incoming.projects))throw new Error('AINA TERMINALのバックアップではありません。'); const added=incoming.projects.filter(project=>!state.projects.some(current=>current.id===project.id));const updates=incoming.projects.filter(project=>state.projects.some(current=>current.id===project.id)); pendingImport={backup:normalizeState(incoming)}; $('#restore-preview').innerHTML=`<p>新規作品 ${added.length}件 / 既存作品への差分確認 ${updates.length}件</p><button id="commit-restore" type="button">復元内容を確認して保存</button>`; $('#commit-restore').onclick=commitRestore; message('復元候補を確認してください。既存作品は削除されません。');}catch(error){message(`復元できません: ${error.message}`,'error');}}
  async function commitRestore(){if(!pendingImport?.backup)return; const incoming=pendingImport.backup; for(const next of incoming.projects){const old=state.projects.find(project=>project.id===next.id);if(!old){state.projects.push(next);continue;} const data=currentPackage(next);state.projects[state.projects.indexOf(old)]=AinaShelf.merge(old,AinaShelf.packageData(data,old));} selectedProjectId=state.current||selectedProjectId||state.projects[0]?.id||'';pendingImport=null;await persist('バックアップを復元しました');renderTab('backup');}

  function download(filename, text, type) { const blob=new Blob([text],{type});const url=URL.createObjectURL(blob);const link=document.createElement('a');link.href=url;link.download=filename;link.click();setTimeout(()=>URL.revokeObjectURL(url),1000); }
  function bindImageActions(root, project) { root.querySelectorAll('[data-download-image]').forEach(button=>button.onclick=()=>{const image=imageById(project,button.dataset.downloadImage);if(!image?.imageUrl)return;const link=document.createElement('a');link.href=image.imageUrl;link.download=(image.extra?.originalName||`${image.title}.png`).replace(/[^\w.-]+/g,'_');link.click();}); root.querySelectorAll('.local-image').forEach(card=>card.addEventListener('dragstart',event=>{const image=imageById(project,card.dataset.imageId);if(!image?.imageUrl)return;event.dataTransfer.effectAllowed='copy';event.dataTransfer.setData('text/uri-list',image.imageUrl);event.dataTransfer.setData('text/plain',image.title);event.dataTransfer.setData('DownloadURL',`${image.extra?.originalMime||'image/png'}:${image.extra?.originalName||'aina-reference.png'}:${image.imageUrl}`);})); }

  window.AinaWorkspaceOpen = function(tab='overview') { if(!dialog.open){dialog.showModal();renderWorkspace();} if(tab&&tab!=='overview')renderTab(tab); };
  document.addEventListener('click', event => { const trigger=event.target.closest('#open-workspace'); if(trigger){dialog.showModal();renderWorkspace();message('このブラウザ内の個人資料を開きました。');} if(event.target.closest('#close-workspace'))dialog.close(); const tab=event.target.closest('[data-workspace-tab]');if(tab)renderTab(tab.dataset.workspaceTab); });
  read().catch(error=>message(`ローカル保存を読み込めません: ${error.message}`, 'error'));
})();
