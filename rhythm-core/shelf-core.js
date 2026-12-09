(function (root) {
  'use strict';
  const shelves = {
    sources: ['�\�[�X', 'SOURCE', ['Notion����', '����', '����', 'Markdown', '���[�U�[AI']],
    episodes: ['�G�s�\�[�h', 'EPISODES', ['�b���\��']],
    pages: ['�y�[�W', 'PAGES', ['�y�[�W�\��', '�R�}����', '�Z���tTEXT LOCK']],
    scenes: ['�V�[��', 'SCENES', ['�V�[���\��', '�V�[�P���X']],
    sequences: ['�V�[�P���X', 'SEQUENCES', ['�A�����']],
    world: ['�Z�J�C', 'WORLD', ['���E�ݒ�', '�n��', '���j', '�_�b', '���@�̌n', '�����{��', '�p��W']],
    characters: ['�L����', 'CHARACTERS', ['��{�ݒ�', '�L����DNA', '�O�ʐ}', '�\��', '�ߑ�', '�|�[�Y', '����E����', '�֎~�ύX�_']],
    teams: ['�`�[��', 'TEAMS', ['�g�D', '�`�[��', '�h��', '�G�ΐ���', '�����֌W', '��E', '�ړI', '�֑�']],
    weapons: ['�E�F�|��', 'WEAPONS', ['����', '����', '�G�t�F�N�g']],
    backgrounds: ['�o�b�N�O���E���h', 'BACKGROUNDS', ['�w�i�O���b�h', '�ꏊ����']],
    storyboards: ['�l�[��', 'STORYBOARDS', ['�l�[��', 'A�R���e', 'B�R���e', '�R�}����', '�Z���tTEXT LOCK', '����Prompt', 'INSPECT����', 'REPAIR����']],
    cuts: ['�R���e', 'CUTS', ['A�R���e', 'B�R���e', '����Prompt', 'INSPECT����', 'REPAIR����']],
    images: ['�K�]�E', 'IMAGES', ['�L�[�r�W���A��', '�O�ʐ}', '�\��', '�ߑ�', '����', '�w�i', '�ꏊ����', '�A�N�V����', '�y�[�W����', '�C����', '�̗p', '�{�c', '���̑�']],
    materials: ['�\�U�C', 'MATERIALS', ['�Q��', '��������', '����', '����']],
    relations: ['�\�E�J��', 'RELATIONS', ['�l���֌W', '�����֌W']],
    relationMaps: ['�\�E�J���}�b�v', 'RELATION MAPS', ['���֐}']],
    roadmap: ['���[�h�}�b�v', 'ROADMAP', ['����i�s', '����', '����', '���']],
    sections: ['�Z�N�V����', 'SECTIONS', ['���ޒ�`']],
    imports: ['�C���|�[�g', 'IMPORTS', ['���[�U�[AI', 'Notion����']]
  };
  const assetTypes = {character_turnaround:'�O�ʐ}',character_expression_sheet:'�\��',character_outfit_sheet:'�ߑ�',weapon_sheet:'����',background_grid:'�w�i',location_reference:'�ꏊ����',storyboard_page:'�y�[�W����',manga_page_generated:'�y�[�W����',repair_result:'�C����',key_visual:'�L�[�r�W���A��',misc_reference:'���̑�'};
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
    const record = {...x, id:x.id || uuid(), section, projectId, title:x.title || x.name || x.label || x.pageNo || '���̖��ݒ�', body:x.body || x.description || '', tags:x.tags || []};
    if (imageValue(x)) record.imageUrl = imageValue(x);
    record.subsection ||= assetTypes[x.assetType] || (section === 'cuts' ? `${x.kind === 'A' ? 'A' : 'B'}�R���e` : shelves[section][2][0]);
    record.status ||= '���W�J';
    return record;
  }
  function normalizeProject(x) {
    const p = {...x,...fresh(x.name || '���̖��ݒ�', x.id || uuid())};
    if(x.headerImageUrl)p.headerImageUrl=imageURL(x.headerImageUrl);
    for (const k of Object.keys(shelves)) p[k] = (Array.isArray(x[k]) ? x[k] : []).map(r=>normalizeRecord(r,k,p.id));
    return p;
  }
  function validateRecord(x,k) {
    if (!plain(x)) throw Error(`${k}: �����̓I�u�W�F�N�g�ɂ��Ă�������`);
    if (x.id !== undefined && (typeof x.id !== 'string' || !x.id.trim())) throw Error(`${k}: id ���s���ł�`);
    for (const field of ['title','name','body','description','subsection','episodeId','pageId','sceneId','characterId','teamId','sourceUrl','assetType','status','imageUrl','url']) if (x[field]!==undefined && typeof x[field]!=='string') throw Error(`${k}: ${field} �͕�����ł�`);
    for (const field of ['tags','relatedCharacters','relatedTeams','relatedPages','members']) if(x[field]!==undefined && (!Array.isArray(x[field]) || x[field].some(v=>typeof v!=='string'))) throw Error(`${k}: ${field} �͕�����̔z��ł�`);
    if(x.extra!==undefined&&!plain(x.extra))throw Error('extra �̓I�u�W�F�N�g�ł�');
    if(x.extra?.documentBlocks!==undefined){
      if(!Array.isArray(x.extra.documentBlocks))throw Error('�����u���b�N�͔z��ł�');
      const ids=new Set();for(const b of x.extra.documentBlocks){
        if(!plain(b)||typeof b.id!=='string'||!b.id.trim()||ids.has(b.id)||!['text','memo','image'].includes(b.type)||b.text!==undefined&&typeof b.text!=='string'||b.url!==undefined&&(typeof b.url!=='string'||b.url&&!imageURL(b.url)))throw Error('�����u���b�N��id�E��ށE�{���E�摜URL���m�F���Ă�������');
        ids.add(b.id);
      }
    }
    if(x.extra?.plot!==undefined){const plot=x.extra.plot;if(!plain(plot))throw Error('plot �̓I�u�W�F�N�g�ł�');if(plot.clues!==undefined&&(!Array.isArray(plot.clues)||plot.clues.some(c=>!plain(c)||typeof c.text!=='string'||c.payoffId!==undefined&&typeof c.payoffId!=='string')))throw Error('�����̌`�����s���ł�');if(plot.tension!==undefined&&(!Number.isFinite(plot.tension)||plot.tension<0||plot.tension>100))throw Error('�ْ��x��0?100�ł�');}
    if(x.extra?.cards!==undefined&&(!Array.isArray(x.extra.cards)||x.extra.cards.some(c=>!plain(c)||typeof c.title!=='string')))throw Error('�J�[�h�̌`�����s���ł�');
    for(const field of imageFields)if(x[field]!==undefined&&typeof x[field]!=='string')throw Error(`${field} �͕�����ł�`);
    if (imageValue(x) && !imageURL(imageValue(x))) throw Error('�摜��HTTPS URL�܂���3MB�ȉ���PNG/JPEG/WebP�f�[�^URL�ɂ��Ă�������');
    if (k==='relationMaps') {
      for (const list of ['nodes','edges','notes']) if(x[list]!==undefined && !Array.isArray(x[list])) throw Error(`${list} �͔z��ł�`);
      const nodes = x.nodes || [], ids = new Set();
      for(const n of nodes) { if(!plain(n)||typeof n.id!=='string'||typeof n.label!=='string'||!Number.isFinite(n.x)||!Number.isFinite(n.y)||ids.has(n.id)) throw Error('���֐}�m�[�h��id�Elabel�E���W���m�F���Ă�������'); ids.add(n.id); }
      for(const n of x.notes||[]) {if(!plain(n)||typeof n.id!=='string'||typeof n.text!=='string'||!Number.isFinite(n.x)||!Number.isFinite(n.y)||ids.has(n.id))throw Error('���֐}������id�Etext�E���W���m�F���Ă�������');ids.add(n.id);}
      const edgeIds=new Set();
      for(const edge of x.edges||[]) { if(!plain(edge)||typeof edge.id!=='string'||edgeIds.has(edge.id)||!ids.has(edge.from)||!ids.has(edge.to)||(edge.strength!==undefined&&(!Number.isFinite(edge.strength)||edge.strength<0||edge.strength>100))) throw Error('���֐}�̐ڑ��E���x���m�F���Ă�������');edgeIds.add(edge.id); }
    }
  }
  function packageData(raw, fallback) {
    if (!plain(raw)) throw Error('JSON�̓I�u�W�F�N�g�ɂ��Ă�������');
    if (![2,3].includes(raw.schemaVersion)) throw Error('schemaVersion �� 2 �܂��� 3 �ɂ��Ă�������');
    if (!plain(raw.project)||typeof raw.project.name!=='string'||!raw.project.name.trim()) throw Error('project.name ���K�v�ł�');
    if(raw.project.id!==undefined&&typeof raw.project.id!=='string')throw Error('project.id �͕�����ł�');
    const id=raw.project.id || (fallback?.name===raw.project.name?fallback.id:uuid()), data={schemaVersion:3,project:{id,name:raw.project.name},...Object.fromEntries(Object.keys(shelves).map(k=>[k,[]]))};
    const header=raw.project.headerImageUrl??raw.headerImageUrl;
    if(header!==undefined){if(typeof header!=='string'||header&&!imageURL(header))throw Error('�w�b�_�[�摜URL���s���ł�');data.project.headerImageUrl=header;}
    for (const k of Object.keys(shelves)) {
      if(raw[k]!==undefined && !Array.isArray(raw[k]))throw Error(`${k} �͔z��ł�`);
      const list=[...(raw[k]||[])];if(k==='episodes'&&raw.episode)list.push(raw.episode);
      const ids=new Set();
      data[k]=list.map(x=>{validateRecord(x,k);const r=normalizeRecord(x,k,id);Object.defineProperty(r,'provided',{value:Object.keys(x),enumerable:false});if(ids.has(r.id))throw Error(`${k} �� id ���d�����Ă��܂�`);ids.add(r.id);return r;});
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
    [/�O�ʐ}|turnaround|����.*����.*�w��/i,'characters','�O�ʐ}','character_turnaround'],
    [/�\��|expression/i,'characters','�\��','character_expression_sheet'],
    [/�ߑ�|outfit/i,'characters','�ߑ�','character_outfit_sheet'],
    [/����|����|weapon/i,'weapons','����','weapon_sheet'],
    [/�w�i|�H�n|�Z��X|background/i,'backgrounds','�w�i�O���b�h','background_grid'],
    [/�L�[�r�W���A��|key.?visual/i,'images','�L�[�r�W���A��','key_visual'],
    [/�֎~�ύX|�Œ�v�f/,'characters','�֎~�ύX�_',''],
    [/REPAIR|�C����|�C��/i,'cuts','REPAIR����','repair_result'],
    [/INSPECT|���i/i,'cuts','INSPECT����',''],
    [/TEXT LOCK|�Z���t/i,'storyboards','�Z���tTEXT LOCK',''],
    [/A�R���e/,'cuts','A�R���e',''],[/B�R���e/,'cuts','B�R���e',''],
    [/����/,'roadmap','����',''],[/�g�D|�`�[��|�h��/,'teams','�g�D',''],
    [/���@|�_�b|���E�ݒ�/,'world','���E�ݒ�',''],
    [/�L����|����|���N|���i|�┯|�����H|���|��|��l��/,'characters','�L����DNA','']
  ];
  function classify(text,p,scope={}) {
    const data={schemaVersion:3,project:{id:p.id,name:p.name},...Object.fromEntries(Object.keys(shelves).map(k=>[k,[]]))};
    const episodeMatch=text.match(/(?:��[���O�l�ܘZ������\�S\d]+�b|��?\d+(?:\.\d+)?�b)/);
    let episodeId=scope.episode||'';
    if(episodeMatch){const title=episodeMatch[0];const old=p.episodes.find(x=>x.title===title);episodeId=old?.id||`episode-${title}`;data.episodes.push(normalizeRecord({id:episodeId,title},'episodes',p.id));}
    const blocks=text.split(text.trim().startsWith('#')?/\n(?=#{1,6}\s)/:/\n\s*\n|\n(?=(?:#{1,6}\s|P\d+\s*[�b|:�F]))/).map(x=>x.trim()).filter(Boolean);
    for(const block of blocks) {
      const title=block.split('\n')[0].replace(/^#+\s*/, '').slice(0,160);
      const page=block.match(/\bP\s*(\d+)\b/i);const pageNo=page?`P${page[1].padStart(2,'0')}`:'';
      const oldPage=p.pages.find(x=>x.pageNo===pageNo&&x.episodeId===episodeId);
      const pageId=pageNo?(oldPage?.id||`${episodeId||'project'}-${pageNo}`):'';
      if(pageNo)data.pages.push(normalizeRecord({id:pageId,title:title.replace(/^P\s*\d+\s*[�b|:�F]?\s*/i,''),pageNo,episodeId,subsection:'�y�[�W�\��'},'pages',p.id));
      const rule=rules.find(([re])=>re.test(block));let section=rule?.[1]||'sources',subsection=rule?.[2]||(text.includes('notion')?'Notion����':'����');
      const urls=[...block.matchAll(/https:\/\/[^\s<>"')]+/g)].map(x=>x[0]);
      const images=urls.filter(url=>!/(?:^|\/)\/?(?:www\.|app\.)?notion\.(?:so|com)(?:\/|$)/i.test(url)&&(/\.(png|jpe?g|webp)(?:[?#]|$)/i.test(url)||rule?.[3]||block.trim()===url));
      const character=p.characters.find(x=>block.includes(x.title));
      const knownName=character?.title || block.match(/^([^\s�B]+)\s+(?:�O�ʐ}|�\��|�ߑ�)/)?.[1];
      const characterId=character?.id || (knownName?`character-${knownName}`:'');
      if(knownName&&!character) data.characters.push(normalizeRecord({id:characterId,title:knownName,body:'���͂��猟�o�������́B�ݒ�͖��m�F�B'},'characters',p.id));
      const common={title,body:block.startsWith('#')?block.split('\n').slice(1).join('\n').trim():block,episodeId,pageId,characterId,assetType:rule?.[3]||'',tags:[knownName,pageNo,subsection].filter(Boolean),classification:{method:'keyword',reason:rule?`�u${rule[2]}�v�Ɉ�v`:'���ރL�[���[�h�Ȃ�',confidence:null}};
      if(images.length) {section='images';subsection=rule?assetTypes[rule[3]]||rule[2]:'���̑�';for(const imageUrl of images)data.images.push(normalizeRecord({...common,id:uuid(),imageUrl,subsection,assetType:rule?.[3]||'misc_reference',status:'�摜�����ς�'},'images',p.id));}
      else data[section].push(normalizeRecord({...common,id:uuid(),subsection},section,p.id));
    }
    for(const k of Object.keys(shelves)) data[k]=[...new Map(data[k].map(x=>[x.id,x])).values()];
    return data;
  }
  const mediaMatches=(r,value)=>!value||r.subsection===value||r.tags?.includes(value)||assetTypes[r.assetType]===value||(['�̗p','�{�c'].includes(value)&&r.status===value);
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

