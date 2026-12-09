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
  function imageCard(project,image) {
    const src=image.imageUrl||'',linked=image.characterId?(project.characters||[]).find(x=>x.id===image.characterId)?.title:image.teamId?(project.teams||[]).find(x=>x.id===image.teamId)?.title:image.worldId?(project.world||[]).find(x=>x.id===image.worldId)?.title:image.extra?.relatedName;
    const tags=(image.tags||[]).slice(0,4).map(tag=>`<span>${esc(tag)}</span>`).join(''),favorite=Boolean(image.extra?.favorite);
    return `<article class="local-image" draggable="true" data-image-id="${esc(image.id)}"><figure><img src="${esc(src)}" alt="${esc(image.title)}" loading="lazy"></figure><div class="local-image-meta"><b>${esc(image.title)}</b><small>${esc(image.assetType||'参考画像')}${linked?` ・ ${esc(linked)}`:''}</small>${image.extra?.folder?`<small>フォルダー / ${esc(image.extra.folder)}</small>`:''}${tags?`<div class="image-tag-list">${tags}</div>`:''}</div><div class="image-card-actions"><button type="button" data-toggle-favorite="${esc(image.id)}" aria-pressed="${favorite}">${favorite?'★ お気に入り済み':'☆ お気に入り'}</button><button type="button" data-download-image="${esc(image.id)}">端末へ保存</button></div></article>`;
  }
  function renderWorkspace() {
    content.innerHTML = `<div class="workspace-hud"><span>マイアーカイブ</span><span>このブラウザーに保存</span><span>クラウド同期なし</span></div>
      <div class="workspace-layout"><nav class="workspace-tabs" aria-label="個人資料メニュー">
        <div class="workspace-nav-group"><span class="workspace-nav-heading">ホーム</span><button type="button" data-workspace-tab="overview" class="active"><small>00</small><b>制作ロビー</b></button></div>
        <div class="workspace-nav-group"><span class="workspace-nav-heading">人物・画像</span><button type="button" data-workspace-tab="dna"><small>01</small><b>キャラクター</b></button><button type="button" data-workspace-tab="images"><small>02</small><b>画像ライブラリ</b></button></div>
        <div class="workspace-nav-group"><span class="workspace-nav-heading">作品設定</span><button type="button" data-workspace-tab="world"><small>03</small><b>世界観</b></button><button type="button" data-workspace-tab="organization"><small>04</small><b>組織</b></button><button type="button" data-workspace-tab="groups"><small>05</small><b>キャラグループ</b></button><button type="button" data-workspace-tab="relations"><small>06</small><b>関係性</b></button></div>
        <div class="workspace-nav-group"><span class="workspace-nav-heading">制作・連携</span><button type="button" data-workspace-tab="scenes"><small>07</small><b>脚本・シーン</b></button><button type="button" data-workspace-tab="memory"><small>08</small><b>制作メモリ</b></button><button type="button" data-workspace-tab="link"><small>09</small><b>AI連携</b></button><button type="button" data-workspace-tab="backup"><small>10</small><b>バックアップ</b></button></div>
      </nav><section class="workspace-panel" id="workspace-panel"></section></div>`;
    renderTab('overview');
  }
  function renderTab(tab) {
    document.querySelectorAll('[data-workspace-tab]').forEach(button => button.classList.toggle('active', button.dataset.workspaceTab === tab));
    const panel = $('#workspace-panel');
    panel.className = `workspace-panel panel-enter panel-${tab}`;
    const project = selectedProject();
    if (tab === 'overview') {
      panel.innerHTML = `<div class="workspace-head"><div><p class="eyebrow">ローカル保存 / 個人アーカイブ</p><h2>MY <em>ARCHIVE</em></h2><p>キャラクター、画像、脚本、制作メモを作品ごとに整理します。</p></div><div class="archive-rank"><b>個人用</b><span>この端末に保存</span></div></div>
        <label class="field">作品を選択<select id="workspace-project">${projectOptions()}</select></label>
        <form id="new-project" class="inline-form"><input name="name" maxlength="120" placeholder="新しい作品名"><button>作品を作成</button></form>
        ${project ? `<div class="workspace-stats"><span><b>${project.characters.length}</b> キャラクター</span><span><b>${project.sources.length}</b> 制作メモ</span><span><b>${project.images.length}</b> 画像資料</span></div><section class="command-deck"><button type="button" data-go="dna"><i>01</i><b>キャラクター</b><small>設定と参考画像を登録</small></button><button type="button" data-go="images"><i>02</i><b>画像ライブラリ</b><small>資料を探して取り込む</small></button><button type="button" data-go="scenes"><i>03</i><b>脚本・シーン</b><small>脚本とト書きを保存</small></button><button type="button" data-go="backup"><i>04</i><b>バックアップ</b><small>個人資料をJSONで保存</small></button></section><div class="workspace-note">作品ID: <code>${esc(project.id)}</code><br>データと画像はこのブラウザーのIndexedDBに保存されます。</div>` : `<div class="workspace-empty">作品を作成すると、キャラクターや資料を登録できます。</div>`}`;
      $('#workspace-project')?.addEventListener('change', event => { selectedProjectId = event.target.value; renderWorkspace(); });
      $('#new-project')?.addEventListener('submit', async event => { event.preventDefault(); makeProject(new FormData(event.currentTarget).get('name')); await persist('新しい作品を保存しました'); renderWorkspace(); });
      panel.querySelectorAll('[data-go]').forEach(button => button.onclick = () => renderTab(button.dataset.go));
      return;
    }
    if (!project) {
      const pages = {
        dna: ['キャラクター資料', 'キャラクター', '作品の登場人物と設定画像を管理します。'],
        images: ['画像ライブラリ', '画像ライブラリ', '画像を取り込み、作品・キャラクター・組織から探せます。'],
        world: ['世界観アーカイブ', '世界観', '舞台、歴史、地域、文化、技術などを整理します。'],
        organization: ['組織アーカイブ', '組織', '組織の説明、所属キャラクター、役職を管理します。'],
        groups: ['キャラクターグループ', 'キャラグループ', 'チームやエピソードごとに使うキャラクターをまとめます。'],
        relations: ['キャラクター関係', '関係性', '関係の名称と方向を記録します。'],
        scenes: ['脚本アーカイブ', '脚本・シーン', '脚本、セリフ、ト書きを作品と登場人物に結びつけて保存します。'],
        memory: ['制作メモリ', '制作メモリ', '確定設定、仮説、成功プロンプト、改善点を保存します。'],
        link: ['AI連携', 'AIへ渡す制作パッケージ', '選んだ設定や画像をまとめて出力します。'],
        backup: ['バックアップ', 'バックアップ', '個人資料をJSONに書き出し、別のブラウザーで復元します。']
      };
      const [code, title, description] = pages[tab] || pages.dna;
      panel.innerHTML = `<section class="workspace-empty-page"><p class="eyebrow">${code} / 個人アーカイブ</p><h2>${title}</h2><p>${description}</p><div class="workspace-empty-callout"><b>作品アーカイブがありません</b><span>ホームで作品を作成すると、このページの資料を追加できます。</span><button type="button" data-empty-create>作品を作成する</button></div></section>`;
      panel.querySelector('[data-empty-create]').onclick = () => renderTab('overview');
      return;
    }
    if (tab === 'dna') renderDNA(panel, project);
    if (tab === 'images') renderImageLibrary(panel, project);
    if (tab === 'scenes') renderScenes(panel, project);
    if (['world','organization','groups','relations'].includes(tab)) renderEntityPage(panel,project,tab);
    if (tab === 'memory') renderMemory(panel, project);
    if (tab === 'link') renderLink(panel, project);
    if (tab === 'backup') renderBackup(panel, project);
  }
  const entityConfig={world:{shelf:'world',title:'世界観アーカイブ',name:'世界観'},organization:{shelf:'teams',title:'組織アーカイブ',name:'組織'},groups:{shelf:'teams',title:'キャラグループ',name:'キャラグループ'},relations:{shelf:'relations',title:'関係性アーカイブ',name:'関係性'}};
  function renderEntityPage(panel,project,kind){
    const config=entityConfig[kind],list=project[config.shelf].filter(record=>kind==='organization'?record.extra?.kind!=='group':kind==='groups'?record.extra?.kind==='group':true);
    const characters=project.characters||[];
    const options=characters.map(character=>`<option value="${esc(character.id)}">${esc(character.title)}</option>`).join('');
    panel.innerHTML=`<div class="workspace-head"><div><p class="eyebrow">${config.title} / ${esc(project.name)}</p><h2>${config.name} <em>アーカイブ</em></h2><p>作品内IDでキャラクターや資料を関連付け、名称変更後も参照を維持します。</p></div></div>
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
    const size = prefs.imageSize || 'large';
    const query = prefs.imageQuery || '';
    const category = prefs.imageCategory || 'all';
    const entityFilter = prefs.imageEntity || 'all';
    const folderFilter = prefs.imageFolder || 'all';
    const sort = prefs.imageSort || 'newest';
    const favoritesOnly = Boolean(prefs.imageFavorites);
    const pageSize = 24;
    const characters = project.characters || [];
    const organizations = (project.teams || []).filter(item => item.extra?.kind !== 'group');
    const worlds = project.world || [];
    const entityOptions = [
      ...characters.map(item => [`character:${item.id}`, `キャラクター / ${item.title}`]),
      ...organizations.map(item => [`organization:${item.id}`, `組織 / ${item.title}`]),
      ...worlds.map(item => [`world:${item.id}`, `世界観 / ${item.title}`])
    ];
    const entityFor = image => {
      const id = image.characterId || image.teamId || image.worldId || image.extra?.relatedId || '';
      const kind = image.characterId ? 'character' : image.teamId ? 'organization' : image.worldId ? 'world' : image.extra?.relatedKind || '';
      const records = kind === 'character' ? characters : kind === 'organization' ? organizations : worlds;
      return {kind, id, name: records.find(item => item.id === id)?.title || image.extra?.relatedName || ''};
    };
    const folders = [...new Set(project.images.map(image => String(image.extra?.folder || '').trim()).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'ja'));
    const matches = project.images.filter(image => {
      const linked = entityFor(image);
      const isCharacter = linked.kind === 'character' || image.assetType?.startsWith('character_');
      const isOrganization = linked.kind === 'organization';
      const categoryMatch = category === 'all' || category === 'character' && isCharacter || category === 'organization' && isOrganization || category === 'project' && !isCharacter && !isOrganization;
      const entityMatch = entityFilter === 'all' || `${linked.kind}:${linked.id}` === entityFilter;
      const folderMatch = folderFilter === 'all' || String(image.extra?.folder || '') === folderFilter;
      const favoriteMatch = !favoritesOnly || Boolean(image.extra?.favorite);
      const search = [image.title, image.body, image.assetType, linked.name, image.extra?.folder, image.extra?.originalName, ...(image.tags || [])].join(' ').toLocaleLowerCase();
      return categoryMatch && entityMatch && folderMatch && favoriteMatch && search.includes(query.toLocaleLowerCase());
    });
    const stamp = image => Date.parse(image.extra?.importedAt || image.createdAt || 0) || 0;
    matches.sort((a,b) => sort === 'name' ? a.title.localeCompare(b.title,'ja') : sort === 'oldest' ? stamp(a)-stamp(b) : sort === 'favorites' ? Number(Boolean(b.extra?.favorite))-Number(Boolean(a.extra?.favorite)) || stamp(b)-stamp(a) : stamp(b)-stamp(a));
    const pageCount = Math.max(1,Math.ceil(matches.length/pageSize));
    const page = Math.min(Math.max(0,Number(prefs.imagePage)||0),pageCount-1);
    prefs.imagePage = page;
    const visibleImages = matches.slice(page*pageSize,(page+1)*pageSize);
    const filters = [['all','すべて'],['character','キャラクター'],['organization','組織'],['project','作品・世界観']];
    panel.innerHTML = `<div class="workspace-head"><div><p class="eyebrow">画像アーカイブ / ${esc(project.name)}</p><h2>画像 <em>ライブラリ</em></h2><p>フォルダー・タグ・関連先で整理し、大きな一覧から資料を探せます。</p></div></div>
      <details class="image-ingest"><summary><span><b>画像を新規取り込み</b><small>ドラッグ＆ドロップ、またはファイルを選択</small></span><i>＋</i></summary><div class="image-ingest-body"><section id="image-dropzone" class="image-dropzone" tabindex="0" aria-label="画像をここへドロップ"><b>画像をここへドラッグ＆ドロップ</b><span>PNG・JPEG・WebP / 1枚3MBまで。ChatGPTから取り込めない場合は、画像をダウンロードしてからここへドロップしてください。</span><label class="file-button">画像を選ぶ<input id="image-files" type="file" accept="image/png,image/jpeg,image/webp" multiple></label></section>
      <form id="image-upload" class="workspace-form image-upload-form"><div class="grid-2"><label class="field">資料の種類<select name="assetType"><option value="reference">参考画像</option><option value="character_turnaround">三面図</option><option value="character_expression_sheet">表情</option><option value="character_outfit_sheet">衣装</option><option value="key_visual">キービジュアル</option><option value="weapon_sheet">武器</option><option value="background_grid">背景</option><option value="misc_reference">その他</option></select></label><label class="field">関連先<select name="related">${'<option value="">作品全体</option>'}${entityOptions.map(([value,label])=>`<option value="${esc(value)}">${esc(label)}</option>`).join('')}</select></label></div><div class="grid-2"><label class="field">フォルダー<input name="folder" maxlength="120" placeholder="例：キャラクター / アイナ"></label><label class="field">タグ（カンマ区切り）<input name="tags" maxlength="300" placeholder="立ち絵, 表情"></label></div><button type="submit">選択画像をライブラリに追加</button></form></div></details>
      <div class="image-library-tools"><label class="image-search">検索<input id="image-search" type="search" value="${esc(query)}" placeholder="画像名・フォルダー・タグ・関連先"></label><label class="field image-entity-filter">関連先で絞り込み<select id="image-entity-filter"><option value="all">すべての関連先</option>${entityOptions.map(([value,label])=>`<option value="${esc(value)}" ${entityFilter===value?'selected':''}>${esc(label)}</option>`).join('')}</select></label><label class="field">フォルダー<select id="image-folder-filter"><option value="all">すべてのフォルダー</option>${folders.map(folder=>`<option value="${esc(folder)}" ${folderFilter===folder?'selected':''}>${esc(folder)}</option>`).join('')}</select></label><label class="field">並べ替え<select id="image-sort"><option value="newest" ${sort==='newest'?'selected':''}>新しい順</option><option value="oldest" ${sort==='oldest'?'selected':''}>古い順</option><option value="name" ${sort==='name'?'selected':''}>名前順</option><option value="favorites" ${sort==='favorites'?'selected':''}>お気に入り優先</option></select></label><div class="image-filter-tabs" role="group" aria-label="画像の分類">${filters.map(([value,label])=>`<button type="button" data-image-category="${value}" aria-pressed="${category===value}">${label}</button>`).join('')}<button type="button" id="image-favorite-filter" aria-pressed="${favoritesOnly}">${favoritesOnly?'★ お気に入りのみ':'☆ お気に入り'}</button></div><div class="image-display-controls"><label>表示比率<select id="image-ratio"><option value="original" ${ratio==='original'?'selected':''}>元の比率</option><option value="16/9" ${ratio==='16/9'?'selected':''}>16:9</option><option value="4/3" ${ratio==='4/3'?'selected':''}>4:3</option><option value="3/4" ${ratio==='3/4'?'selected':''}>3:4</option><option value="1/1" ${ratio==='1/1'?'selected':''}>1:1</option><option value="9/16" ${ratio==='9/16'?'selected':''}>9:16</option></select></label><label>カードサイズ<select id="image-size"><option value="small" ${size==='small'?'selected':''}>小</option><option value="medium" ${size==='medium'?'selected':''}>中</option><option value="large" ${size==='large'?'selected':''}>大</option></select></label></div></div>
      <p class="image-result-count">表示中 ${matches.length ? page*pageSize+1 : 0}–${Math.min((page+1)*pageSize,matches.length)} / ${matches.length} 件</p><div class="image-library-grid size-${esc(size)} ratio-${ratio.replace('/','-')}">${matches.map(image => imageCard(project,image)).join('') || '<p class="muted image-empty">条件に合う画像がありません。画像を追加するか、絞り込み条件を変更してください。</p>'}</div><nav class="image-pagination"><button type="button" data-image-page="-1" ${page===0?'disabled':''}>前へ</button><span>${page+1} / ${pageCount} ページ</span><button type="button" data-image-page="1" ${page>=pageCount-1?'disabled':''}>次へ</button></nav>`;

    const relationSelect = panel.querySelector('[name="related"]');
    const fileInput = $('#image-files', panel);
    const dropzone = $('#image-dropzone', panel);
    const relationName = value => entityOptions.find(([option]) => option === value)?.[1].split(' / ').slice(1).join(' / ') || '';
    async function saveFiles(inputFiles) {
      const files = [...inputFiles];
      if (!files.length) { message('画像ファイルを選択してください。','error'); return; }
      const form = $('#image-upload', panel);
      const formData = new FormData(form);
      const [relatedKind='', relatedId=''] = String(formData.get('related') || '').split(':');
      const relatedName = relationName(String(formData.get('related') || ''));
      const folder = String(formData.get('folder') || '').trim();
      try {
        const additions = [];
        for (const source of files) {
          const file = await verifiedImageFile(source);
          additions.push({id:uid('image'),title:file.name.replace(/\.[^.]+$/,''),body:'',section:'images',projectId:project.id,characterId:relatedKind==='character'?relatedId:undefined,teamId:relatedKind==='organization'?relatedId:undefined,worldId:relatedKind==='world'?relatedId:undefined,assetType:formData.get('assetType'),tags:String(formData.get('tags')).split(',').map(tag=>tag.trim()).filter(Boolean),status:'saved',imageUrl:await dataURL(file),extra:{originalName:file.name,originalMime:file.type,relatedKind,relatedId,relatedName,folder,importedAt:now()}});
        }
        project.images.push(...additions); project.updatedAt=now(); await persist(`${additions.length}枚の画像を保存しました`); renderTab('images');
      } catch (error) { message(error.message || '画像を取り込めませんでした。','error'); }
    }
    fileInput.addEventListener('change', event => { saveFiles(event.target.files); });
    $('#image-upload', panel).onsubmit = event => { event.preventDefault(); if (fileInput.files?.length) saveFiles(fileInput.files); else message('上の「画像を選ぶ」かドロップ領域から画像を追加してください。','error'); };
    dropzone.addEventListener('dragenter', event => { event.preventDefault(); dropzone.classList.add('is-dragging'); });
    dropzone.addEventListener('dragover', event => { event.preventDefault(); if (event.dataTransfer) event.dataTransfer.dropEffect='copy'; dropzone.classList.add('is-dragging'); });
    dropzone.addEventListener('dragleave', event => { if (!dropzone.contains(event.relatedTarget)) dropzone.classList.remove('is-dragging'); });
    dropzone.addEventListener('drop', async event => { event.preventDefault(); dropzone.classList.remove('is-dragging'); try { const files=await readDroppedImages(event.dataTransfer); await saveFiles(files); } catch(error) { message(error.message,'error'); } });
    dropzone.addEventListener('keydown', event => { if(event.key==='Enter'||event.key===' '){event.preventDefault();fileInput.click();} });
    $('#image-ratio',panel).onchange=event=>{prefs.imageRatio=event.target.value;renderTab('images')};
    $('#image-size',panel).onchange=event=>{prefs.imageSize=event.target.value;renderTab('images')};
    $('#image-entity-filter',panel).onchange=event=>{prefs.imageEntity=event.target.value;renderTab('images')};
    $('#image-search',panel).oninput=event=>{prefs.imageQuery=event.target.value;prefs.imagePage=0;const pos=event.target.selectionStart;renderTab('images');const input=$('#image-search');input.focus();input.setSelectionRange(pos,pos)};
    $('#image-folder-filter',panel).onchange=event=>{prefs.imageFolder=event.target.value;prefs.imagePage=0;renderTab('images')};
    $('#image-sort',panel).onchange=event=>{prefs.imageSort=event.target.value;prefs.imagePage=0;renderTab('images')};
    $('#image-favorite-filter',panel)?.addEventListener('click',()=>{prefs.imageFavorites=!favoritesOnly;prefs.imagePage=0;renderTab('images')});
    panel.querySelectorAll('[data-image-page]').forEach(button=>button.onclick=()=>{prefs.imagePage=page+Number(button.dataset.imagePage);renderTab('images')});
    panel.querySelectorAll('[data-image-category]').forEach(button=>button.onclick=()=>{prefs.imageCategory=button.dataset.imageCategory;prefs.imagePage=0;renderTab('images')});
    bindImageActions(panel,project);
  }

  function renderDNA(panel, project) {
    const characters = project.characters || [];
    const prefs = state.preferences || (state.preferences = {});
    const query = prefs.characterQuery || '';
    const thumbnailFor = character => {
      const refs = character.extra?.dna?.referenceIds || {};
      return imageById(project, refs.front)?.imageUrl || character.views?.front || imageById(project, refs.sheet)?.imageUrl || '';
    };
    const inspectorMarkup = character => {
      if (!character) return `<div class="character-empty"><b>キャラクターがまだ登録されていません</b><p>下の登録フォームから追加できます。</p></div>`;
      const refs = character.extra?.dna?.referenceIds || {};
      const images = [['正面', imageById(project, refs.front)?.imageUrl || character.views?.front], ['側面', imageById(project, refs.side)?.imageUrl || character.views?.side], ['背面', imageById(project, refs.back)?.imageUrl || character.views?.back], ['三面図', imageById(project, refs.sheet)?.imageUrl]];
      const approved = character.extra?.dna?.approval === 'user_confirmed';
      return `<div class="character-inspector-grid"><div class="character-stage">${thumbnailFor(character) ? `<img src="${esc(thumbnailFor(character))}" alt="${esc(character.title)}の参考画像">` : `<div class="character-no-image"><span>画像未登録</span><b>${esc(character.title.slice(0,2))}</b></div>`}<span class="stage-code">${approved ? '設定確認済み' : '確認待ち'} / ${esc(character.extra?.dna?.designRevision || 'design-01')}</span></div><div class="character-profile"><p class="eyebrow">キャラクター設定 / ${esc(character.id)}</p><h3>${esc(character.title)}</h3><span class="character-status ${approved ? 'confirmed' : ''}">${approved ? '設定確認済み' : '確認待ち'}</span><p>${esc(character.body || '')}</p><div class="character-locks">${(character.extra?.dna?.lockedElements || []).map(item => `<span>固定：${esc(item)}</span>`).join('') || '<small>固定設定はまだありません</small>'}</div><div class="character-turnaround">${images.map(([label,src]) => `<div class="turnaround-cell"><small>${label}</small>${src ? `<img src="${esc(src)}" alt="${esc(character.title)} ${label}">` : '<span>未登録</span>'}</div>`).join('')}</div><button type="button" class="character-edit-button" data-inspector-edit="${esc(character.id)}">プロフィールを編集 <span>編集</span></button></div></div>`;
    };
    const cardMarkup = characters.map((character,index) => {
      const search = [character.title,character.body,...(character.tags||[])].join(' ').toLocaleLowerCase();
      const image = thumbnailFor(character);
      const approved = character.extra?.dna?.approval === 'user_confirmed';
      return `<button type="button" class="character-roster-card ${index===0?'selected':''}" data-select-character="${esc(character.id)}" data-search="${esc(search)}" aria-pressed="${index===0}"><span class="roster-portrait">${image ? `<img src="${esc(image)}" alt="${esc(character.title)}">` : `<b>${esc(character.title.slice(0,2))}</b>`}</span><span class="roster-label"><b>${esc(character.title)}</b><small>${approved?'設定確認済み':'確認待ち'} ・ ${esc(character.extra?.dna?.designRevision||'design-01')}</small></span></button>`;
    }).join('');
    panel.innerHTML = `<div class="workspace-head"><div><p class="eyebrow">キャラクター図鑑 / ${esc(project.name)}</p><h2>キャラクター <em>アーカイブ</em></h2><p>大きなカードから人物を選び、プロフィールや三面図を確認できます。</p></div></div>
      <section class="character-archive" aria-label="キャラクター一覧"><div class="character-archive-head"><div><span>登録キャラクター</span><b>${characters.length} 人</b></div><span>作品 / ${esc(project.name)}</span></div><label class="character-search">キャラクターを検索<input id="character-search" type="search" value="${esc(query)}" placeholder="名前・設定・タグ"></label><div class="character-roster">${cardMarkup || '<p class="character-roster-empty">キャラクターはまだ登録されていません。下のフォームから登録してください。</p>'}</div><div id="character-inspector" class="character-inspector">${inspectorMarkup(characters[0])}</div></section>
      <form id="dna-form" class="workspace-form"><h3>キャラクターを登録・編集</h3>
        <input name="id" type="hidden"><div class="grid-2"><label class="field">キャラクター名<input name="title" required maxlength="120"></label><label class="field">設定バージョン<input name="revision" maxlength="80" placeholder="design-01"></label></div>
        <label class="field">プロフィール・外見・性格<textarea name="body" required maxlength="12000" placeholder="外見、性格、口調、衣装、能力など"></textarea></label>
        <label class="field">生成時に固定する設定（1行に1項目）<textarea name="locks" maxlength="6000" placeholder="髪色\n目の色\n衣装の特徴"></textarea></label>
        <div class="grid-2"><label class="field">設定の確認状態<select name="approval"><option value="unconfirmed">未確認</option><option value="user_confirmed">確認済み</option></select></label><label class="field">タグ（カンマ区切り）<input name="tags" maxlength="300" placeholder="主人公, エンジン"></label></div>
        <fieldset><legend>参考画像（PNG・JPEG・WebP、1枚3MB以下）</legend><div class="grid-3"><label class="upload-box">正面<input type="file" accept="image/png,image/jpeg,image/webp" name="front"></label><label class="upload-box">側面<input type="file" accept="image/png,image/jpeg,image/webp" name="side"></label><label class="upload-box">背面<input type="file" accept="image/png,image/jpeg,image/webp" name="back"></label></div><label class="upload-box">三面図シート<input type="file" accept="image/png,image/jpeg,image/webp" name="sheet"></label></fieldset>
        <div class="form-actions"><button type="submit">キャラクターを保存</button><button type="button" id="dna-reset">入力をリセット</button></div>
      </form><div class="image-grid">${project.images.filter(image => image.characterId).map(image => imageCard(project, image)).join('')}</div>`;
    $('#dna-form').addEventListener('submit', saveDNA);
    $('#dna-reset').onclick = () => $('#dna-form').reset();
    $('#character-search').oninput = event => {
      prefs.characterQuery = event.target.value.toLocaleLowerCase();
      const value = prefs.characterQuery;
      panel.querySelectorAll('[data-select-character]').forEach(card => { card.hidden = !card.dataset.search.includes(value); });
    };
    panel.querySelectorAll('[data-select-character]').forEach(button => button.onclick = () => {
      const character=characters.find(item=>item.id===button.dataset.selectCharacter); if(!character)return;
      panel.querySelectorAll('[data-select-character]').forEach(card=>{const active=card===button;card.classList.toggle('selected',active);card.setAttribute('aria-pressed',String(active));});
      const inspector=panel.querySelector('#character-inspector'); inspector.innerHTML=inspectorMarkup(character); inspector.classList.remove('character-reveal'); void inspector.offsetWidth; inspector.classList.add('character-reveal');
      inspector.querySelector('[data-inspector-edit]')?.addEventListener('click',()=>editDNA(character.id));
      window.AinaTerminalSound?.('select');
    });
    panel.querySelector('#character-inspector [data-inspector-edit]')?.addEventListener('click',event=>editDNA(event.currentTarget.dataset.inspectorEdit));
    bindImageActions(panel,project);
  }

  function editDNA(id) {
    const project = selectedProject(), character = project?.characters.find(item => item.id === id);
    if (!character) return;
    const form = $('#dna-form');
    form.id.value = character.id; form.title.value = character.title; form.revision.value = character.extra?.dna?.designRevision || ''; form.body.value = character.body || ''; form.locks.value = (character.extra?.dna?.lockedElements || []).join('\n'); form.approval.value = character.extra?.dna?.approval || 'unconfirmed'; form.tags.value = (character.tags || []).join(', ');
    form.scrollIntoView({behavior:'smooth', block:'start'});
  }

  function renderScenes(panel, project) {
    const records=(project.scenes||[]).filter(record=>record.extra?.kind==='script');
    const characters=project.characters||[];
    const options=characters.map(character=>`<option value="${esc(character.id)}">${esc(character.title)}</option>`).join('');
    panel.innerHTML=`<div class="workspace-head"><div><p class="eyebrow">作品資料 / ${esc(project.name)}</p><h2>脚本・<em>シーン</em></h2><p>脚本、セリフ、場面のト書きを作品と登場人物に関連付けて保存します。</p></div></div>
      <form id="scene-form" class="workspace-form"><h3>脚本資料を作成・編集</h3><input name="id" type="hidden"><label class="field">タイトル<input name="title" required maxlength="160" placeholder="第1話・屋上の出会い"></label><label class="field">あらすじ・場面メモ<textarea name="summary" maxlength="5000" placeholder="この場面で起こること、目的、感情の変化"></textarea></label><label class="field">脚本・セリフ<textarea name="body" maxlength="50000" rows="12" placeholder="人物名：セリフ\n動作や場面転換も含めて記録できます"></textarea></label><label class="field">ト書き・演出メモ<textarea name="stageDirections" maxlength="20000" rows="7" placeholder="場所、時間、カメラ、動き、音、表情など"></textarea></label><label class="field">登場キャラクター<select name="castIds" multiple size="${Math.min(Math.max(characters.length,2),6)}">${options}</select></label><label class="field">タグ（カンマ区切り）<input name="tags" maxlength="300" placeholder="第1話, 日常"></label><div class="form-actions"><button type="submit">脚本を保存</button><button type="button" id="scene-reset">入力をリセット</button></div></form>
      <div class="workspace-list"><h3>保存した脚本 / ${records.length}</h3>${records.map(record=>`<article class="record-card script-record"><div><b>${esc(record.title)}</b><small>${(record.extra.castIds||[]).map(id=>esc(characters.find(character=>character.id===id)?.title||'')).filter(Boolean).join(' ・ ')||'登場人物未設定'}</small><p>${esc(record.extra.summary||'')}${record.body?`\n\n${esc(record.body)}`:''}</p>${record.extra.stageDirections?`<details><summary>ト書きを表示</summary><p>${esc(record.extra.stageDirections)}</p></details>`:''}</div><button type="button" data-edit-scene="${esc(record.id)}">編集</button></article>`).join('')||'<p class="muted">脚本はまだありません。上のフォームから追加できます。</p>'}</div>`;
    const form=$('#scene-form');
    form.addEventListener('submit',async event=>{event.preventDefault();const data=new FormData(form);const id=String(data.get('id')||uid('scene'));const record={id,title:String(data.get('title')).trim(),body:String(data.get('body')).trim(),section:'scenes',projectId:project.id,tags:String(data.get('tags')).split(',').map(value=>value.trim()).filter(Boolean),extra:{kind:'script',summary:String(data.get('summary')).trim(),stageDirections:String(data.get('stageDirections')).trim(),castIds:[...form.elements.castIds.selectedOptions].map(option=>option.value)}};const index=project.scenes.findIndex(item=>item.id===id);if(index<0)project.scenes.push(record);else project.scenes[index]={...project.scenes[index],...record};project.updatedAt=now();await persist('脚本を保存しました');renderTab('scenes');});
    $('#scene-reset').onclick=()=>form.reset();
    panel.querySelectorAll('[data-edit-scene]').forEach(button=>button.onclick=()=>{const record=records.find(item=>item.id===button.dataset.editScene);if(!record)return;form.elements.id.value=record.id;form.elements.title.value=record.title;form.elements.summary.value=record.extra.summary||'';form.elements.body.value=record.body||'';form.elements.stageDirections.value=record.extra.stageDirections||'';form.elements.tags.value=(record.tags||[]).join(', ');for(const option of form.elements.castIds.options)option.selected=(record.extra.castIds||[]).includes(option.value);form.scrollIntoView({behavior:'smooth',block:'start'});});
  }
  async function readDroppedImages(dataTransfer) {
    const files=[...(dataTransfer?.files||[])].filter(file=>file.type.startsWith('image/'));
    for(const item of [...(dataTransfer?.items||[])]) if(item.kind==='file'){const file=item.getAsFile();if(file&&file.type.startsWith('image/')&&!files.includes(file))files.push(file);}
    if(files.length)return files;
    let candidate=String(dataTransfer?.getData('text/uri-list')||'').split(/\r?\n/).find(value=>value.trim()&&!value.trim().startsWith('#'))?.trim()||'';
    if(!candidate){const markup=String(dataTransfer?.getData('text/html')||'');const doc=new DOMParser().parseFromString(markup,'text/html');candidate=doc.querySelector('img[src]')?.getAttribute('src')||'';}
    if(!candidate)throw new Error('画像ファイルを受け取れませんでした。画像を保存してからドロップしてください。');
    if(candidate.startsWith('data:image/')){const response=await fetch(candidate);const blob=await response.blob();return [new File([blob],'chatgpt-image',{type:blob.type})];}
    let url;try{url=new URL(candidate,location.href);}catch{throw new Error('この形式のドラッグには対応していません。画像を保存してからドロップしてください。');}
    const trusted=['oaiusercontent.com','openai.com','chatgpt.com'].some(domain=>url.hostname===domain||url.hostname.endsWith('.'+domain));
    if(url.protocol!=='https:'||!trusted)throw new Error('安全のためこの画像リンクは取得しません。画像を保存してからドロップしてください。');
    const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),15000);
    try{const response=await fetch(url.href,{mode:'cors',credentials:'omit',redirect:'follow',signal:controller.signal});const finalUrl=new URL(response.url);if(!response.ok||!['oaiusercontent.com','openai.com','chatgpt.com'].some(domain=>finalUrl.hostname===domain||finalUrl.hostname.endsWith('.'+domain)))throw new Error('ChatGPT画像を取得できませんでした。画像を保存してからドロップしてください。');if(Number(response.headers.get('content-length')||0)>MAX_IMAGE_BYTES)throw new Error('画像は1枚3MB以下にしてください。');const blob=await response.blob();if(blob.size>MAX_IMAGE_BYTES)throw new Error('画像は1枚3MB以下にしてください。');return [new File([blob],`chatgpt-image.${blob.type.split('/')[1]||'png'}`,{type:blob.type})];}catch(error){if(error.name==='AbortError')throw new Error('画像の受信がタイムアウトしました。画像を保存してからドロップしてください。');throw error;}finally{clearTimeout(timeout);}
  }

  async function verifiedImageFile(file) {
    if (!file || !file.size || file.size > MAX_IMAGE_BYTES) throw new Error('画像は1枚3MB以下にしてください。');
    const bytes = new Uint8Array(await file.slice(0,12).arrayBuffer());
    const png = [137,80,78,71,13,10,26,10].every((byte,index)=>bytes[index]===byte);
    const jpeg = bytes[0]===255 && bytes[1]===216 && bytes[2]===255;
    const webp = String.fromCharCode(...bytes.slice(0,4))==='RIFF' && String.fromCharCode(...bytes.slice(8,12))==='WEBP';
    const type = png ? 'image/png' : jpeg ? 'image/jpeg' : webp ? 'image/webp' : '';
    if (!type || !IMAGE_TYPES.has(type)) throw new Error('PNG・JPEG・WebP画像のみ取り込めます。');
    return file.type===type ? file : new File([file],file.name||`chatgpt-image.${type.split('/')[1]}`,{type,lastModified:Date.now()});
  }

  async function dataURL(file) {
    if (!file) return '';
    const verified = await verifiedImageFile(file);
    return new Promise((resolve,reject)=>{const reader=new FileReader();reader.onerror=()=>reject(new Error('画像を読み込めませんでした。'));reader.onload=()=>resolve(reader.result);reader.readAsDataURL(verified);});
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
  function bindImageActions(root,project) {
    root.querySelectorAll('[data-download-image]').forEach(button=>button.onclick=()=>{const image=imageById(selectedProject()||project,button.dataset.downloadImage);if(!image?.imageUrl)return;const link=document.createElement('a');link.href=image.imageUrl;link.download=(image.extra?.originalName||`${image.title}.png`).replace(/[^\\w.-]+/g,'_');link.click();});
    root.querySelectorAll('[data-toggle-favorite]').forEach(button=>button.onclick=async()=>{const current=selectedProject()||project,image=imageById(current,button.dataset.toggleFavorite);if(!image)return;image.extra={...(image.extra||{}),favorite:!image.extra?.favorite};current.updatedAt=now();const tab=root.closest('#workspace-panel')?.className.match(/\\bpanel-([a-z]+)\\b/)?.[1]||'images';await persist(image.extra.favorite?'お気に入りに追加しました':'お気に入りを解除しました');renderTab(tab);});
    root.querySelectorAll('.local-image').forEach(card=>card.addEventListener('dragstart',event=>{const image=imageById(selectedProject()||project,card.dataset.imageId);if(!image?.imageUrl)return;event.dataTransfer.effectAllowed='copy';event.dataTransfer.setData('text/uri-list',image.imageUrl);event.dataTransfer.setData('text/plain',image.title);event.dataTransfer.setData('DownloadURL',`${image.extra?.originalMime||'image/png'}:${image.extra?.originalName||'aina-reference.png'}:${image.imageUrl}`);}));
  }

  window.AinaWorkspaceOpen = function(tab='overview') { if(!dialog.open){dialog.showModal();renderWorkspace();} if(tab&&tab!=='overview')renderTab(tab); };
  document.querySelector('#close-workspace')?.addEventListener('click', event => { event.preventDefault(); event.stopPropagation(); if(dialog.open) dialog.close(); });
  document.addEventListener('click', event => { const trigger=event.target.closest('#open-workspace'); if(trigger){if(!dialog.open)dialog.showModal();renderWorkspace();message('このブラウザ内の個人資料を開きました。');return;} const tab=event.target.closest('[data-workspace-tab]');if(tab){renderTab(tab.dataset.workspaceTab);window.AinaTerminalSound?.('select');} });
  read().catch(error=>message(`ローカル保存を読み込めません: ${error.message}`, 'error'));
})();
