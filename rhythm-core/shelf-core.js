(function (root) {
  'use strict';
  const shelves = {
    sources: ['ソース', 'SOURCE', ['Notion資料', '原作', 'メモ', 'Markdown', 'ユーザーAI']],
    episodes: ['エピソード', 'EPISODES', ['話数構成']],
    pages: ['ページ', 'PAGES', ['ページ構成', 'コマ割り', 'セリフTEXT LOCK']],
    scenes: ['シーン', 'SCENES', ['シーン構成', 'シーケンス']],
    sequences: ['シーケンス', 'SEQUENCES', ['連続場面']],
    world: ['セカイ', 'WORLD', ['世界設定', '地理', '歴史', '神話', '魔法体系', '研究施設', '用語集']],
    characters: ['キャラ', 'CHARACTERS', ['基本設定', 'キャラDNA', '三面図', '表情', '衣装', 'ポーズ', '武器・装備', '禁止変更点']],
    teams: ['チーム', 'TEAMS', ['組織', 'チーム', '派閥', '敵対勢力', '所属関係', '役職', '目的', '禁則']],
    weapons: ['ウェポン', 'WEAPONS', ['武器', '装備', 'エフェクト']],
    backgrounds: ['バックグラウンド', 'BACKGROUNDS', ['背景グリッド', '場所資料']],
    storyboards: ['ネーム', 'STORYBOARDS', ['ネーム', 'Aコンテ', 'Bコンテ', 'コマ割り', 'セリフTEXT LOCK', '生成Prompt', 'INSPECTメモ', 'REPAIRメモ']],
    cuts: ['コンテ', 'CUTS', ['Aコンテ', 'Bコンテ', '生成Prompt', 'INSPECTメモ', 'REPAIRメモ']],
    images: ['ガゾウ', 'IMAGES', ['キービジュアル', '三面図', '表情', '衣装', '武器', '背景', '場所資料', 'アクション', 'ページ生成', '修正版', '採用', 'ボツ', 'その他']],
    materials: ['ソザイ', 'MATERIALS', ['参照', '生成結果', '音声', '動画']],
    relations: ['ソウカン', 'RELATIONS', ['人物関係', '所属関係']],
    relationMaps: ['ソウカンマップ', 'RELATION MAPS', ['相関図']],
    roadmap: ['ロードマップ', 'ROADMAP', ['制作進行', '伏線', '事件', '回収']],
    sections: ['セクション', 'SECTIONS', ['分類定義']],
    imports: ['インポート', 'IMPORTS', ['ユーザーAI', 'Notion資料']]
  };
  const assetTypes = {character_turnaround:'三面図',character_expression_sheet:'表情',character_outfit_sheet:'衣装',weapon_sheet:'武器',background_grid:'背景',location_reference:'場所資料',storyboard_page:'ページ生成',manga_page_generated:'ページ生成',repair_result:'修正版',key_visual:'キービジュアル',misc_reference:'その他'};
  const uuid = () => globalThis.crypto.randomUUID();
  const plain = v => v && typeof v === 'object' && !Array.isArray(v);
  const imageFields=['imageUrl','url','src','thumbnail','previewUrl','assetUrl'];
  const imageValue=x=>imageFields.map(k=>x[k]).find(v=>v!==undefined&&v!=='')||'';
  function imageURL(v) {
    if (typeof v !== 'string') return '';
    if (/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/]*={0,2}$/.test(v)) {const base=v.split(',')[1];if(base.length%4===0&&base.length/4*3-(base.endsWith('==')?2:base.endsWith('=')?1:0)<=3*1024*1024)return v;return '';}
    try { return new URL(v).protocol === 'https:' ? v : ''; } catch { return ''; }
  }
  function sourceURL(v) { try { return ['https:','http:'].includes(new URL(v).protocol) ? v : ''; } catch { return ''; } }
  const fresh = (name, id = uuid()) => ({id,name,...Object.fromEntries(Object.keys(shelves).map(k=>[k,[]]))});
  function normalizeRecord(x, section, projectId) {
    const record = {...x, id:x.id || uuid(), section, projectId, title:x.title || x.name || x.label || x.pageNo || '名称未設定', body:x.body || x.description || '', tags:x.tags || []};
    if (imageValue(x)) record.imageUrl = imageValue(x);
    record.subsection ||= assetTypes[x.assetType] || (section === 'cuts' ? `${x.kind === 'A' ? 'A' : 'B'}コンテ` : shelves[section][2][0]);
    record.status ||= '未展開';
    return record;
  }
  function normalizeProject(x) {
    const p = {...x,...fresh(x.name || '名称未設定', x.id || uuid())};
    if(x.headerImageUrl)p.headerImageUrl=imageURL(x.headerImageUrl);
    for (const k of Object.keys(shelves)) p[k] = (Array.isArray(x[k]) ? x[k] : []).map(r=>normalizeRecord(r,k,p.id));
    return p;
  }
  function validateRecord(x,k) {
    if (!plain(x)) throw Error(`${k}: 資料はオブジェクトにしてください`);
    if (x.id !== undefined && (typeof x.id !== 'string' || !x.id.trim())) throw Error(`${k}: id が不正です`);
    for (const field of ['title','name','body','description','subsection','episodeId','pageId','sceneId','characterId','teamId','sourceUrl','assetType','status','imageUrl','url']) if (x[field]!==undefined && typeof x[field]!=='string') throw Error(`${k}: ${field} は文字列です`);
    for (const field of ['tags','relatedCharacters','relatedTeams','relatedPages','members']) if(x[field]!==undefined && (!Array.isArray(x[field]) || x[field].some(v=>typeof v!=='string'))) throw Error(`${k}: ${field} は文字列の配列です`);
    if(x.extra!==undefined&&!plain(x.extra))throw Error('extra はオブジェクトです');
    if(x.extra?.documentBlocks!==undefined){
      if(!Array.isArray(x.extra.documentBlocks))throw Error('資料ブロックは配列です');
      const ids=new Set();for(const b of x.extra.documentBlocks){
        if(!plain(b)||typeof b.id!=='string'||!b.id.trim()||ids.has(b.id)||!['text','memo','image'].includes(b.type)||b.text!==undefined&&typeof b.text!=='string'||b.url!==undefined&&(typeof b.url!=='string'||b.url&&!imageURL(b.url)))throw Error('資料ブロックのid・種類・本文・画像URLを確認してください');
        ids.add(b.id);
      }
    }
    if(x.extra?.plot!==undefined){const plot=x.extra.plot;if(!plain(plot))throw Error('plot はオブジェクトです');if(plot.clues!==undefined&&(!Array.isArray(plot.clues)||plot.clues.some(c=>!plain(c)||typeof c.text!=='string'||c.payoffId!==undefined&&typeof c.payoffId!=='string')))throw Error('伏線の形式が不正です');if(plot.tension!==undefined&&(!Number.isFinite(plot.tension)||plot.tension<0||plot.tension>100))throw Error('緊張度は0〜100です');}
    if(x.extra?.cards!==undefined&&(!Array.isArray(x.extra.cards)||x.extra.cards.some(c=>!plain(c)||typeof c.title!=='string')))throw Error('カードの形式が不正です');
    for(const field of imageFields)if(x[field]!==undefined&&typeof x[field]!=='string')throw Error(`${field} は文字列です`);
    if (imageValue(x) && !imageURL(imageValue(x))) throw Error('画像はHTTPS URLまたは3MB以下のPNG/JPEG/WebPデータURLにしてください');
    if (k==='relationMaps') {
      for (const list of ['nodes','edges','notes']) if(x[list]!==undefined && !Array.isArray(x[list])) throw Error(`${list} は配列です`);
      const nodes = x.nodes || [], ids = new Set();
      for(const n of nodes) { if(!plain(n)||typeof n.id!=='string'||typeof n.label!=='string'||!Number.isFinite(n.x)||!Number.isFinite(n.y)||ids.has(n.id)) throw Error('相関図ノードのid・label・座標を確認してください'); ids.add(n.id); }
      for(const n of x.notes||[]) {if(!plain(n)||typeof n.id!=='string'||typeof n.text!=='string'||!Number.isFinite(n.x)||!Number.isFinite(n.y)||ids.has(n.id))throw Error('相関図メモのid・text・座標を確認してください');ids.add(n.id);}
      const edgeIds=new Set();
      for(const edge of x.edges||[]) { if(!plain(edge)||typeof edge.id!=='string'||edgeIds.has(edge.id)||!ids.has(edge.from)||!ids.has(edge.to)||(edge.strength!==undefined&&(!Number.isFinite(edge.strength)||edge.strength<0||edge.strength>100))) throw Error('相関図の接続・強度を確認してください');edgeIds.add(edge.id); }
    }
  }
  function packageData(raw, fallback) {
    if (!plain(raw)) throw Error('JSONはオブジェクトにしてください');
    if (![2,3].includes(raw.schemaVersion)) throw Error('schemaVersion は 2 または 3 にしてください');
    if (!plain(raw.project)||typeof raw.project.name!=='string'||!raw.project.name.trim()) throw Error('project.name が必要です');
    if(raw.project.id!==undefined&&typeof raw.project.id!=='string')throw Error('project.id は文字列です');
    const id=raw.project.id || (fallback?.name===raw.project.name?fallback.id:uuid()), data={schemaVersion:3,project:{id,name:raw.project.name},...Object.fromEntries(Object.keys(shelves).map(k=>[k,[]]))};
    const header=raw.project.headerImageUrl??raw.headerImageUrl;
    if(header!==undefined){if(typeof header!=='string'||header&&!imageURL(header))throw Error('ヘッダー画像URLが不正です');data.project.headerImageUrl=header;}
    for (const k of Object.keys(shelves)) {
      if(raw[k]!==undefined && !Array.isArray(raw[k]))throw Error(`${k} は配列です`);
      const list=[...(raw[k]||[])];if(k==='episodes'&&raw.episode)list.push(raw.episode);
      const ids=new Set();
      data[k]=list.map(x=>{validateRecord(x,k);const r=normalizeRecord(x,k,id);Object.defineProperty(r,'provided',{value:Object.keys(x),enumerable:false});if(ids.has(r.id))throw Error(`${k} の id が重複しています`);ids.add(r.id);return r;});
    }
    return data;
  }
  function merge(project,data) {
    const p=normalizeProject(project);
    if(data.project.headerImageUrl!==undefined)p.headerImageUrl=data.project.headerImageUrl;
    for(const k of Object.keys(shelves)) for(const x of data[k]||[]) {const i=p[k].findIndex(r=>r.id===x.id);const r={...x,projectId:p.id};if(i<0)p[k].push(r);else {if(x.provided)for(const field of ['title','body','tags','subsection','status'])if(!x.provided.includes(field)&&!(field==='title'&&x.provided.includes('name'))&&!(field==='body'&&x.provided.includes('description')))delete r[field];if(plain(r.extra)){const previous=p[k][i].extra||{};r.extra={...previous,...r.extra};if(plain(x.extra.plot))r.extra.plot={...previous.plot,...x.extra.plot};}p[k][i]={...p[k][i],...r};}}
    return p;
  }
  const pageNumber = value => { const n=String(value||'').match(/\d+/);return n?Number(n[0]):null; };
  function inScope(r,scope,p) {
    if(scope.unit&&!unitMatches(r,scope.unit,p))return false;
    if(scope.episode && r.episodeId && r.episodeId!==scope.episode && !r.relatedEpisodes?.includes(scope.episode))return false;
    if(scope.episode && r.section==='episodes' && r.id!==scope.episode)return false;
    const pageIds=[r.pageId,...(r.relatedPages||[]),...(r.section==='pages'?[r.id]:[])].filter(Boolean);
    const numbers=[pageNumber(r.pageNo),...pageIds.map(id=>pageNumber(p.pages.find(x=>x.id===id)?.pageNo))].filter(x=>x!==null);
    if((scope.start||scope.end) && numbers.length && !numbers.some(n=>(!scope.start||n>=Number(scope.start))&&(!scope.end||n<=Number(scope.end))))return false;
    if(scope.character && r.id!==scope.character && r.characterId!==scope.character && !r.relatedCharacters?.includes(scope.character))return false;
    if(scope.team && r.id!==scope.team && r.teamId!==scope.team && !r.relatedTeams?.includes(scope.team))return false;
    if(scope.asset && r.assetType!==scope.asset)return false;
    return true;
  }
  const rules=[
    [/三面図|turnaround|正面.*側面.*背面/i,'characters','三面図','character_turnaround'],
    [/表情|expression/i,'characters','表情','character_expression_sheet'],
    [/衣装|outfit/i,'characters','衣装','character_outfit_sheet'],
    [/武器|装備|weapon/i,'weapons','武器','weapon_sheet'],
    [/背景|路地|住宅街|background/i,'backgrounds','背景グリッド','background_grid'],
    [/キービジュアル|key.?visual/i,'images','キービジュアル','key_visual'],
    [/禁止変更|固定要素/,'characters','禁止変更点',''],
    [/REPAIR|修正版|修復/i,'cuts','REPAIRメモ','repair_result'],
    [/INSPECT|検品/i,'cuts','INSPECTメモ',''],
    [/TEXT LOCK|セリフ/i,'storyboards','セリフTEXT LOCK',''],
    [/Aコンテ/,'cuts','Aコンテ',''],[/Bコンテ/,'cuts','Bコンテ',''],
    [/伏線/,'roadmap','伏線',''],[/組織|チーム|派閥/,'teams','組織',''],
    [/魔法|神話|世界設定/,'world','世界設定',''],
    [/キャラ|少女|少年|性格|銀髪|白い羽|恐怖時|主人公/,'characters','キャラDNA','']
  ];
  function classify(text,p,scope={}) {
    const data={schemaVersion:3,project:{id:p.id,name:p.name},...Object.fromEntries(Object.keys(shelves).map(k=>[k,[]]))};
    const episodeMatch=text.match(/(?:第[一二三四五六七八九十百\d]+話|第?\d+(?:\.\d+)?話)/);
    let episodeId=scope.episode||'';
    if(episodeMatch){const title=episodeMatch[0];const old=p.episodes.find(x=>x.title===title);episodeId=old?.id||`episode-${title}`;data.episodes.push(normalizeRecord({id:episodeId,title},'episodes',p.id));}
    const blocks=text.split(text.trim().startsWith('#')?/\n(?=#{1,6}\s)/:/\n\s*\n|\n(?=(?:#{1,6}\s|P\d+\s*[｜|:：]))/).map(x=>x.trim()).filter(Boolean);
    for(const block of blocks) {
      const title=block.split('\n')[0].replace(/^#+\s*/, '').slice(0,160);
      const page=block.match(/\bP\s*(\d+)\b/i);const pageNo=page?`P${page[1].padStart(2,'0')}`:'';
      const oldPage=p.pages.find(x=>x.pageNo===pageNo&&x.episodeId===episodeId);
      const pageId=pageNo?(oldPage?.id||`${episodeId||'project'}-${pageNo}`):'';
      if(pageNo)data.pages.push(normalizeRecord({id:pageId,title:title.replace(/^P\s*\d+\s*[｜|:：]?\s*/i,''),pageNo,episodeId,subsection:'ページ構成'},'pages',p.id));
      const rule=rules.find(([re])=>re.test(block));let section=rule?.[1]||'sources',subsection=rule?.[2]||(text.includes('notion')?'Notion資料':'メモ');
      const urls=[...block.matchAll(/https:\/\/[^\s<>"')]+/g)].map(x=>x[0]);
      const images=urls.filter(url=>!/(?:^|\/)\/?(?:www\.|app\.)?notion\.(?:so|com)(?:\/|$)/i.test(url)&&(/\.(png|jpe?g|webp)(?:[?#]|$)/i.test(url)||rule?.[3]||block.trim()===url));
      const character=p.characters.find(x=>block.includes(x.title));
      const knownName=character?.title || block.match(/^([^\s。]+)\s+(?:三面図|表情|衣装)/)?.[1];
      const characterId=character?.id || (knownName?`character-${knownName}`:'');
      if(knownName&&!character) data.characters.push(normalizeRecord({id:characterId,title:knownName,body:'入力から検出した名称。設定は未確認。'},'characters',p.id));
      const common={title,body:block.startsWith('#')?block.split('\n').slice(1).join('\n').trim():block,episodeId,pageId,characterId,assetType:rule?.[3]||'',tags:[knownName,pageNo,subsection].filter(Boolean),classification:{method:'keyword',reason:rule?`「${rule[2]}」に一致`:'分類キーワードなし',confidence:null}};
      if(images.length) {section='images';subsection=rule?assetTypes[rule[3]]||rule[2]:'その他';for(const imageUrl of images)data.images.push(normalizeRecord({...common,id:uuid(),imageUrl,subsection,assetType:rule?.[3]||'misc_reference',status:'画像生成済み'},'images',p.id));}
      else data[section].push(normalizeRecord({...common,id:uuid(),subsection},section,p.id));
    }
    for(const k of Object.keys(shelves)) data[k]=[...new Map(data[k].map(x=>[x.id,x])).values()];
    return data;
  }
  const mediaMatches=(r,value)=>!value||r.subsection===value||r.tags?.includes(value)||assetTypes[r.assetType]===value||(['採用','ボツ'].includes(value)&&r.status===value);
  function productionUnits(p){
    const episodes=p.episodes||[],sections=(p.sections||[]).filter(s=>!s.extra?.kind||s.extra.kind==='road');
    const units=sections.map(s=>{if(s.extra?.episodeId||s.extra?.unitType!=='episode')return s;const matches=episodes.filter(e=>e.title===s.title);if(matches.length===1&&sections.filter(x=>x.extra?.unitType==='episode'&&x.title===s.title).length===1)return {...s,extra:{...s.extra,episodeId:matches[0].id}};return s;});
    return [...units,...episodes.filter(e=>!units.some(s=>s.id===e.id||s.extra?.episodeId===e.id)).map(e=>({...e,extra:{...e.extra,unitType:'episode',kind:'road'}}))];
  }
  function unitMatches(r,id,p){const units=productionUnits(p),seen=new Set();let own=r.section==='episodes'?r.id:r.extra?.unitId||r.extra?.roadSectionId||r.episodeId||'';own=units.find(s=>s.extra?.episodeId===own)?.id||own;while(own&&!seen.has(own)){if(own===id)return true;seen.add(own);own=units.find(s=>s.id===own)?.extra?.parentId||'';}return false;}
  function moveRecord(list,id,targetId){const a=list.findIndex(r=>r.id===id),b=list.findIndex(r=>r.id===targetId);if(a<0||b<0||a===b)return list;const next=[...list],record=next.splice(a,1)[0];next.splice(b,0,record);return next;}
  function importDiff(data,p){const added=[],updated=[],duplicates=[],errors=[],images=[];for(const k of Object.keys(shelves))for(const r of data[k]||[]){const item={section:k,id:r.id,title:r.title};(p?.[k]?.some(x=>x.id===r.id)?updated:added).push(item);if(p?.[k]?.some(x=>x.id!==r.id&&(x.title===r.title||imageValue(r)&&imageValue(x)===imageValue(r))))duplicates.push(item);try{validateRecord(r,k);}catch(e){errors.push({...item,message:e.message});}if(k==='images')images.push({...item,valid:!!imageURL(imageValue(r))});}return {added,updated,duplicates,errors,images};}
  const api={shelves,assetTypes,fresh,normalizeProject,normalizeRecord,packageData,validateRecord,merge,inScope,imageURL,sourceURL,classify,pageNumber,mediaMatches,imageValue,importDiff,productionUnits,unitMatches,moveRecord};
  if(typeof module!=='undefined')module.exports=api;else root.AinaShelf=api;
})(globalThis);
