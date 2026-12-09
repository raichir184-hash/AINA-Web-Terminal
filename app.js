(()=>{'use strict';
let items=window.EGANIS_ITEMS||[];
const $=s=>document.querySelector(s),cards=$('#cards'),dlg=$('#detail'),toast=$('#toast'),log=$('#log-text');
const UI_PREF_KEY='aina-terminal-ui-v1';
let savedPrefs={};try{savedPrefs=JSON.parse(localStorage.getItem(UI_PREF_KEY)||'{}')}catch{}
let filter='ALL',timer,soundOn=savedPrefs.soundOn!==false,volume=Math.max(0,Math.min(100,Number(savedPrefs.volume??55))),motionOn=savedPrefs.motionOn!==false,ctx,unlocked=false,previousTenderUrl='';
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const labels={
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
'x018-eganis-color-trace-tender-v2-0':['�J���[�E�g���[�X','������F���ɒu�����A����Ɣz�F�����܂���B']};
const labelFor=x=>labels[x.id]||[x.name,x.description||'EGANIS TECH TENDER'];
function status(text){if(log)log.textContent=text}
function saveUiPrefs(){try{localStorage.setItem(UI_PREF_KEY,JSON.stringify({soundOn,volume,motionOn}))}catch{}}
function syncUiPrefs(){const sound=$('#sound-toggle'),slider=$('#sound-volume'),motion=$('#motion-toggle');if(sound){sound.textContent=soundOn?'SOUND ON':'SOUND OFF';sound.setAttribute('aria-pressed',String(soundOn))}if(slider)slider.value=String(volume);if(motion){motion.textContent=motionOn?'MOTION ON':'MOTION OFF';motion.setAttribute('aria-pressed',String(motionOn))}document.body.classList.toggle('motion-disabled',!motionOn);document.body.classList.toggle('motion-enabled',motionOn)}
function unlockAudio(){if(unlocked)return;const Audio=window.AudioContext||window.webkitAudioContext;if(!Audio)return;ctx=new Audio();ctx.resume?.();unlocked=true}
function sfx(kind='tap'){if(!soundOn||volume<=0)return;unlockAudio();if(!ctx)return;const now=ctx.currentTime,tones={tap:[410,620,.07],select:[510,760,.085],back:[520,390,.1],transition:[260,390,.16],copy:[620,920,.13],save:[540,820,.15],error:[240,180,.18],boot:[190,410,.23],open:[340,510,.16],signal:[260,390,.24]}[kind]||[410,620,.07];[0,.045].forEach((offset,i)=>{const osc=ctx.createOscillator(),gain=ctx.createGain();osc.type=i?'sine':'triangle';osc.frequency.setValueAtTime(tones[i?1:0],now+offset);osc.frequency.exponentialRampToValueAtTime(tones[1]*1.05,now+offset+tones[2]);gain.gain.setValueAtTime((i?.04:.075)*(volume/100),now+offset);gain.gain.exponentialRampToValueAtTime(.001,now+offset+tones[2]);osc.connect(gain).connect(ctx.destination);osc.start(now+offset);osc.stop(now+offset+tones[2]+.015)})}
window.AinaTerminalSound=sfx;
function promptOnly(value){const raw=String(value||'').trim(),marker=/(?:�v�����v�g�S��|PROMPT\s*(?:FULL|TEXT)?|FULL\s*PROMPT)\s*[:�F]\s*/ig;let m,last=-1;while((m=marker.exec(raw)))last=m.index+m[0].length;return(last>=0?raw.slice(last):raw).trim()}
function mediaUrl(file){return file.url||('/api/media/'+encodeURIComponent(file.key.split('/').at(-1)))}
function mediaMarkup(item,detail=false){const file=(item.media||[]).find(f=>f.type==='image')||(item.media||[])[0];if(!file)return '';const src=esc(mediaUrl(file));return file.type==='video'?'<video '+(detail?'controls':'muted autoplay loop')+' playsinline preload="metadata"><source src="'+src+'"></video>':'<img src="'+src+'" alt="'+esc(item.english)+' comparison poster" loading="lazy">'}
function posterFor(x,detail=false){return mediaMarkup(x,detail)||(x.image?'<img src="'+esc(x.image)+'" alt="'+esc(x.english)+' comparison poster" loading="lazy">':'<div class="poster-empty"><span>EGANIS / TECH '+esc(x.category)+'</span><strong>ASSET PENDING</strong><small>Original X image is being mapped</small></div>')}
function visible(){const q=$('#query').value.trim().toLowerCase();return items.filter(x=>{const [t,d]=labelFor(x);return(filter==='ALL'||x.category===filter)&&[x.english,x.name,t,d,x.description,...(x.tags||[])].join(' ').toLowerCase().includes(q)})}
function render(){const list=visible();$('#count').textContent=items.length;$('#shown').textContent=list.length;$('#empty').hidden=list.length>0;cards.innerHTML=list.map(x=>{const [title,summary]=labelFor(x);return '<button class="card" data-id="'+esc(x.id)+'" type="button"><div class="poster">'+posterFor(x)+'<span class="badge">TECH '+esc(x.category)+'</span><span class="badge draft">'+(x.status==='published'?'PUBLIC':'X POST')+'</span></div><div class="card-body"><span class="en">'+esc(x.english)+' �E '+esc(x.version)+'</span><h3>'+esc(title)+'</h3><p>'+esc(summary)+'</p><div class="card-bottom"><span>'+esc(x.type||'IMAGE')+'</span><span>OPEN ��</span></div></div></button>'}).join('')}
function notify(text){toast.textContent=text;toast.classList.add('show');clearTimeout(timer);timer=setTimeout(()=>toast.classList.remove('show'),1800)}
function open(id,updateUrl=true){const x=items.find(v=>v.id===id);if(!x)return;const [title,summary]=labelFor(x),prompt=promptOnly(x.prompt),state=x.status==='published'?'PUBLIC':'X POST SOURCE',source=x.source?'<p><a href="'+esc(x.source)+'" target="_blank" rel="noopener">����X���e������ ��</a></p>':'',history=(x.versions||[]).length?'<div class="version-list"><h3>VERSION HISTORY</h3><ul>'+x.versions.slice().reverse().map(v=>'<li>v'+esc(v.version)+' �E '+esc(v.savedAt)+' �E '+esc(v.status)+'</li>').join('')+'</ul></div>':'';$('#detail-content').innerHTML='<div class="detail-grid">'+posterFor(x,true)+'<div><div class="detail-meta">TECH '+esc(x.category)+' �E '+esc(x.version)+' �E '+state+'</div><h2>'+esc(title)+'</h2><p class="detail-summary">'+esc(summary)+'</p><p>'+esc(x.description||'')+'</p><p class="status-note">'+(x.verificationStatus==='official-confirmed'?'�����e�Əƍ��ς݁B':'X���e�̎��W�f�[�^�B')+'</p>'+source+'<button class="share" id="share" type="button">��URL���R�s�[</button>'+history+'</div></div><div class="detail-copy"><h3>FREE PROMPT</h3><pre id="prompt">'+esc(prompt)+'</pre><button class="copy" id="copy" type="button">�v�����v�g���R�s�[</button></div>';dlg.showModal();sfx('open');status('TENDER OPENED �E '+title);$('#copy').onclick=async()=>{try{await navigator.clipboard.writeText(prompt);sfx('copy');notify('PROMPT COPIED');status('PROMPT COPIED �E READY TO USE')}catch{notify('�v�����v�g��I�����ăR�s�[���Ă�������')}};$('#share').onclick=async()=>{const url=new URL('/tender/'+encodeURIComponent(x.id),location.origin).href;try{await navigator.clipboard.writeText(url);sfx('copy');notify('INDIVIDUAL URL COPIED')}catch{notify(url)}};if(updateUrl){previousTenderUrl=location.href;history.pushState(null,'','/tender/'+encodeURIComponent(id))}}
function showLibrary(){$('#splash').hidden=true;$('#library').hidden=false;document.body.classList.add('library-open');render();syncUiPrefs();status('SYSTEM ONLINE / '+items.length+' TENDERS AVAILABLE')}
function routeTenderId(){const match=location.pathname.match(/^\/tender\/([^/]+)\/?$/);return match?decodeURIComponent(match[1]):null}
window.addEventListener('popstate',()=>{const id=routeTenderId();if(id){if(!dlg.open)open(id,false)}else if(dlg.open)dlg.close()});
document.addEventListener('pointerdown',unlockAudio,{once:true});
$('#enter').onclick=()=>{sfx('signal');showLibrary();const id=routeTenderId();if(id)open(id,false)};
$('#new-signal').onclick=()=>{if(window.AinaTerminalNavigate)window.AinaTerminalNavigate('tenders');else{sfx('signal');$('#cards').scrollIntoView({behavior:'smooth',block:'start'})}status('NEW SIGNAL DETECTED / CATALOG OPEN')};
$('#query').addEventListener('input',render);
document.querySelectorAll('[data-filter]').forEach(b=>b.onclick=()=>{sfx('tap');filter=b.dataset.filter;document.querySelectorAll('[data-filter]').forEach(x=>x.classList.toggle('active',x===b));render();status('FILTER SET �E TECH '+filter)});
cards.onclick=e=>{const card=e.target.closest('[data-id]');if(card)open(card.dataset.id)};
$('.close').onclick=()=>{sfx('back');dlg.close()};dlg.addEventListener('close',()=>{if(location.pathname.startsWith('/tender/')){if(previousTenderUrl){previousTenderUrl='';history.back()}else history.replaceState(null,'','/')}});
$('#sound-toggle').onclick=()=>{soundOn=!soundOn;saveUiPrefs();syncUiPrefs();if(soundOn)sfx('tap')};
$('#sound-volume')?.addEventListener('input',event=>{volume=Number(event.currentTarget.value);saveUiPrefs()});
$('#motion-toggle')?.addEventListener('click',()=>{motionOn=!motionOn;saveUiPrefs();syncUiPrefs();if(motionOn)sfx('tap')});
syncUiPrefs();
const initial=routeTenderId();if(initial){showLibrary();open(initial,false)}
})();

