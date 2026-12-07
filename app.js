(()=>{'use strict';
let items=window.EGANIS_ITEMS||[];
const $=s=>document.querySelector(s),cards=$('#cards'),dlg=$('#detail'),toast=$('#toast');
let filter='ALL',timer,soundOn=true,audioContext;
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const localized={
  'x001-eganis-character-sheet-v1-1-zero-head-tilt-lock':['�L�����N�^�[�V�[�g','�O�ʐ}�̓����p�x�ƃL�����N�^�[�������肳����B'],
  'x002-eganis-manga-ink-economy-lite-v1-0':['�}���K�n�o�σ��C�g','�����E���x�^�E�]���œ��{����炵�����������B'],
  'x003-eganis-camera-tender-v1-0-dynamic-low-angle-cinematic-engine':['���[�A���O���J����','���グ�\�}�Ɖf��I�ȉ��s������������B'],
  'x004-eganis-depth-tender-v1-0-spatial-composition-enhancement-engine':['��Ԑ[�x�G���W��','�O�i�E���i�E�w�i�𕪂��A��ʂɐ[��������B'],
  'x005-eganis-fisheye-tender-v1-0-curvilinear-perspective-enhancement-engine':['�t�B�b�V���A�C�p�[�X','�c�݂̂���L�p�p�[�X�����R�ɐ݌v����B'],
  'x006-eganis-double-spread-tender-v1-1':['�_�u���X�v���b�h','���J������̎����U���ƍL���������B'],
  'x007-eganis-dynamic-panel-tender-v1-0':['�_�C�i�~�b�N�R�}����','�����̂��閟�惌�C�A�E�g��݌v����B'],
  'x008-eganis-digital-scan-tender-v2-1':['�f�W�^���X�L����','�f�W�^����ʁEHUD�E�Ď��f�����̎�����������B'],
  'x009-eganis-perspective-link-tender-v1-0':['�p�[�X�����N','�l���Ɣw�i����̉��������ߍ\�}�ɂ���B'],
  'x010-eganis-manga-escape-tender-v1-1':['�}���K�G�X�P�[�v','�L�����N�^�[���R�}�g���яo�����o������B'],
  'x011-eganis-line-hierarchy-tender-v1-0':['����q�G�����L�[','���̑����ƗD�揇�ʂ𐮗����ēǂ݂₷������B'],
  'x012-eganis-smear-motion-tender-v1-0':['�X�~�A���[�V����','�c���ƕό`�Ŏ�`���A�j���̐�����������B'],
  'x013-eganis-gacha-reveal-tender-v1-0':['�K�`�����r�[��','��5���o�̂悤�ȓo���UI���o������B'],
  'x014-eganis-analog-cinema-tender-v1-2':['�A�i���O�V�l�}','�t�B�������̂�����Ǝ����ŉf�������o����B'],
  'x015-eganis-anime-opening-gravity-zero':['�I�[�v�j���O�d�̓[��','���V���ƍ����J�����ŃA�j��OP��݌v����B'],
  'x016-eganis-anime-screenshot-tender-v2-3':['�����A�j���X�N���[��','2005?2015�N�̃e���r�A�j����ʂ��Č�����B'],
  'x017-eganis-impact-frame-tender-v1-0':['�C���p�N�g�t���[��','�Փ˂̏u�Ԃ������ŋ�������B'],
  'x018-eganis-color-trace-tender-v2-0':['�J���[�E�g���[�X','������F���ɒu�����A����Ɣz�F�����܂���B']
};
function labelFor(x){return localized[x.id]||[x.name,x.description||'EGANIS TECH TENDER'];}
function visible(){const q=$('#query').value.trim().toLowerCase();return items.filter(x=>{const [title,summary]=labelFor(x);return(filter==='ALL'||x.category===filter)&&[x.english,x.name,title,summary,x.description,...(x.tags||[])].join(' ').toLowerCase().includes(q)})}
function mediaUrl(file){return file.url||('/api/media/'+encodeURIComponent(file.key.split('/').at(-1)))}
function promptOnly(value){const raw=String(value||'').trim();const marker=/(?:�v�����v�g�S��|PROMPT\s*(?:FULL|TEXT)?|FULL\s*PROMPT)\s*[:�F]\s*/ig;let match,last=-1;while((match=marker.exec(raw)))last=match.index+match[0].length;return(last>=0?raw.slice(last):raw).trim()}
function mediaMarkup(item,detail=false){const list=item.media||[];const file=list.find(f=>f.type==='image')||list[0];if(!file)return '';const src=esc(mediaUrl(file));if(file.type==='video')return `<video ${detail?'controls':'muted autoplay loop'} playsinline preload="metadata" aria-label="${esc(file.name||item.name)}"><source src="${src}"></video>`;return `<img src="${src}" alt="${esc(item.english)} comparison poster" ${detail?'':'loading="lazy"'}>`}
function posterFor(x,detail=false){return mediaMarkup(x,detail)||(x.image?`<img src="${esc(x.image)}" alt="${esc(x.english)} comparison poster" loading="lazy">`:`<div class="poster-empty"><span>EGANIS / TECH ${esc(x.category)}</span><strong>ASSET PENDING</strong><small>Original X image is being mapped</small></div>`)}
function tone(kind='tap'){if(!soundOn||(!window.AudioContext&&!window.webkitAudioContext))return;try{audioContext||=new(window.AudioContext||window.webkitAudioContext)();const now=audioContext.currentTime,osc=audioContext.createOscillator(),gain=audioContext.createGain(),data={tap:[430,.045,.045],open:[590,.08,.05],copy:[780,.11,.05],signal:[320,.14,.06]}[kind]||[430,.05,.04];osc.type=kind==='signal'?'triangle':'sine';osc.frequency.setValueAtTime(data[0],now);osc.frequency.exponentialRampToValueAtTime(data[0]*1.38,now+data[1]);gain.gain.setValueAtTime(data[2],now);gain.gain.exponentialRampToValueAtTime(.001,now+data[1]);osc.connect(gain).connect(audioContext.destination);osc.start(now);osc.stop(now+data[1]+.01)}catch{}}
function render(){const list=visible();$('#count').textContent=items.length;$('#shown').textContent=list.length;$('#empty').hidden=list.length>0;cards.innerHTML=list.map(x=>{const [title,summary]=labelFor(x),badge=x.status==='published'?'PUBLIC':'X POST';return `<button class="card" data-id="${esc(x.id)}"><div class="poster">${posterFor(x)}<span class="badge">TECH ${esc(x.category)}</span><span class="badge draft">${badge}</span></div><div class="card-body"><span class="en">${esc(x.english)} �E ${esc(x.version)}</span><h3>${esc(title)}</h3><p>${esc(summary)}</p><div class="card-bottom"><span>${esc(x.type||'IMAGE')}</span><span>OPEN ��</span></div></div></button>`}).join('')}
function notify(text){toast.textContent=text;toast.classList.add('show');clearTimeout(timer);timer=setTimeout(()=>toast.classList.remove('show'),1800)}
function open(id,updateUrl=true){
  const x=items.find(v=>v.id===id);if(!x)return;
  const [title,summary]=labelFor(x),cleanPrompt=promptOnly(x.prompt),state=x.status==='published'?'PUBLIC':'X POST SOURCE';
  const history=(x.versions||[]).length?'<div class="version-list"><h3>VERSION HISTORY</h3><ul>'+(x.versions.slice().reverse().map(v=>'<li>v'+esc(v.version)+' �E '+esc(v.savedAt)+' �E '+esc(v.status)+'</li>').join(''))+'</ul></div>':'';
  const source=x.source?'<p><a href="'+esc(x.source)+'" target="_blank" rel="noopener">����X���e������ ��</a></p>':'';
  const verification=x.verificationStatus==='official-confirmed'?'�����e�Əƍ��ς݁B':'X���e�̎��W�f�[�^�B�ʂ̐����ƍ��͖��L�^�B';
  $('#detail-content').innerHTML='<div class="detail-grid">'+posterFor(x,true)+'<div><div class="detail-meta">TECH '+esc(x.category)+' �E '+esc(x.version)+' �E '+esc(state)+'</div><h2>'+esc(title)+'</h2><p class="detail-summary">'+esc(summary)+'</p><p>'+esc(x.description||'')+'</p><p>'+esc(x.use||'')+'</p><p class="status-note">'+esc(verification)+'</p>'+source+'<button class="share" id="share">��URL���R�s�[</button>'+history+'</div></div><div class="detail-copy"><h3>FREE PROMPT</h3><pre id="prompt">'+esc(cleanPrompt)+'</pre><button class="copy" id="copy">�v�����v�g���R�s�[</button></div>';
  dlg.showModal();tone('open');
  $('#copy').onclick=async()=>{try{await navigator.clipboard.writeText(cleanPrompt);tone('copy');notify('PROMPT COPIED')}catch{notify('�v�����v�g��I�����ăR�s�[���Ă�������')}};
  $('#share').onclick=async()=>{const url=new URL('/tender/'+encodeURIComponent(x.id),location.origin).href;try{await navigator.clipboard.writeText(url);tone('copy');notify('INDIVIDUAL URL COPIED')}catch{notify(url)}};
  if(updateUrl){if(location.protocol==='file:')history.replaceState(null,'#tender/'+encodeURIComponent(id));else history.pushState(null,'','/tender/'+encodeURIComponent(id))}
}
function showLibrary(){$('#splash').hidden=true;$('#library').hidden=false;render()}
function routeTenderId(){const match=location.pathname.match(/^\/tender\/([^/]+)\/?$/);if(match)return decodeURIComponent(match[1]);if(location.hash.startsWith('#tender/'))return decodeURIComponent(location.hash.slice(8));return null}
$('#enter').onclick=()=>{tone('signal');showLibrary();const id=routeTenderId();if(id)open(id,false);else $('#library').scrollIntoView()};$('#query').addEventListener('input',render);document.querySelectorAll('[data-filter]').forEach(b=>b.onclick=()=>{tone('tap');filter=b.dataset.filter;document.querySelectorAll('[data-filter]').forEach(x=>x.classList.toggle('active',x===b));render()});cards.onclick=e=>{const b=e.target.closest('[data-id]');if(b)open(b.dataset.id)};$('.close').onclick=()=>{tone('tap');dlg.close()};dlg.addEventListener('close',()=>{if(location.protocol==='file:')history.replaceState(null,'',location.pathname);else if(location.pathname.startsWith('/tender/'))history.pushState(null,'','/')});dlg.addEventListener('click',e=>{if(e.target===dlg)dlg.close()});function syncRoute(){const id=routeTenderId();if(id){if($('#library').hidden)showLibrary();open(id,false)}else if(dlg.open)dlg.close()}window.addEventListener('hashchange',syncRoute);window.addEventListener('popstate',syncRoute);const initialTender=routeTenderId();if(initialTender){showLibrary();open(initialTender,false)}const aina=$('.aina');aina?.addEventListener('error',()=>aina.hidden=true);
$('#sound-toggle')?.addEventListener('click',()=>{soundOn=!soundOn;$('#sound-toggle').textContent=soundOn?'SOUND ON':'SOUND OFF';if(soundOn)tone('tap')});
if(location.protocol!=='file:')fetch('/api/tenders').then(r=>{if(!r.ok)throw Error();return r.json()}).then(rows=>{const indexed=new Map((window.EGANIS_ITEMS||[]).map(x=>[x.id,x]));for(const x of rows){const base=indexed.get(x.id),imageFile=(x.media||[]).find(m=>m.type==='image'),item={...base,...x,english:x.name,version:x.tenderVersion||base?.version||('v'+x.version),image:imageFile?mediaUrl(imageFile):(base?.image||''),use:x.description};indexed.set(item.id,item)}items=[...indexed.values()];if(!$('#library').hidden)render();const id=routeTenderId();if(id&&items.some(x=>x.id===id)){if($('#library').hidden)showLibrary();open(id,false)}}).catch(()=>{});
})();

