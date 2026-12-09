(()=>{'use strict';
let items=window.EGANIS_ITEMS||[];
const $=s=>document.querySelector(s),cards=$('#cards'),dlg=$('#detail'),toast=$('#toast'),log=$('#log-text');
const UI_PREF_KEY='aina-terminal-ui-v1';
let savedPrefs={};try{savedPrefs=JSON.parse(localStorage.getItem(UI_PREF_KEY)||'{}')}catch{}
let filter='ALL',timer,soundOn=savedPrefs.soundOn!==false,volume=Math.max(0,Math.min(100,Number(savedPrefs.volume??55))),motionOn=savedPrefs.motionOn!==false,ctx,unlocked=false,previousTenderUrl='';
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const labels={
'x001-eganis-character-sheet-v1-1-zero-head-tilt-lock':['キャラクターシート','三面図の頭部角度とキャラクター情報を安定させる。'],
'x002-eganis-manga-ink-economy-lite-v1-0':['マンガ墨経済ライト','太線・黒ベタ・余白で日本漫画らしい線画をつくる。'],
'x003-eganis-camera-tender-v1-0-dynamic-low-angle-cinematic-engine':['ローアングルカメラ','見上げ構図と映画的な奥行きを強化する。'],
'x004-eganis-depth-tender-v1-0-spatial-composition-enhancement-engine':['空間深度エンジン','前景・中景・背景を分け、画面に深さをつくる。'],
'x005-eganis-fisheye-tender-v1-0-curvilinear-perspective-enhancement-engine':['フィッシュアイパース','歪みのある広角パースを自然に設計する。'],
'x006-eganis-double-spread-tender-v1-1':['ダブルスプレッド','見開き漫画の視線誘導と広がりをつくる。'],
'x007-eganis-dynamic-panel-tender-v1-0':['ダイナミックコマ割り','動きのある漫画レイアウトを設計する。'],
'x008-eganis-digital-scan-tender-v2-1':['デジタルスキャン','デジタル画面・HUD・監視映像風の質感を加える。'],
'x009-eganis-perspective-link-tender-v1-0':['パースリンク','人物と背景を一体化した遠近構図にする。'],
'x010-eganis-manga-escape-tender-v1-1':['マンガエスケープ','キャラクターがコマ枠を飛び出す演出をつくる。'],
'x011-eganis-line-hierarchy-tender-v1-0':['線画ヒエラルキー','線の太さと優先順位を整理して読みやすくする。'],
'x012-eganis-smear-motion-tender-v1-0':['スミアモーション','残像と変形で手描きアニメの勢いを加える。'],
'x013-eganis-gacha-reveal-tender-v1-0':['ガチャリビール','星5演出のような登場とUI演出をつくる。'],
'x014-eganis-analog-cinema-tender-v1-2':['アナログシネマ','フィルム感のある光と質感で映像を演出する。'],
'x015-eganis-anime-opening-gravity-zero':['オープニング重力ゼロ','浮遊感と高速カメラでアニメOPを設計する。'],
'x016-eganis-anime-screenshot-tender-v2-3':['平成アニメスクリーン','2005〜2015年のテレビアニメ画面を再現する。'],
'x017-eganis-impact-frame-tender-v1-0':['インパクトフレーム','衝突の瞬間を特殊作画で強調する。'],
'x018-eganis-color-trace-tender-v2-0':['カラー・トレース','黒線を色線に置換し、線画と配色を馴染ませる。']};
const labelFor=x=>labels[x.id]||[x.name,x.description||'EGANIS TECH TENDER'];
function status(text){if(log)log.textContent=text}
function saveUiPrefs(){try{localStorage.setItem(UI_PREF_KEY,JSON.stringify({soundOn,volume,motionOn}))}catch{}}
function syncUiPrefs(){const sound=$('#sound-toggle'),slider=$('#sound-volume'),motion=$('#motion-toggle');if(sound){sound.textContent=soundOn?'SOUND ON':'SOUND OFF';sound.setAttribute('aria-pressed',String(soundOn))}if(slider)slider.value=String(volume);if(motion){motion.textContent=motionOn?'MOTION ON':'MOTION OFF';motion.setAttribute('aria-pressed',String(motionOn))}document.body.classList.toggle('motion-disabled',!motionOn);document.body.classList.toggle('motion-enabled',motionOn)}
function unlockAudio(){if(unlocked)return;const Audio=window.AudioContext||window.webkitAudioContext;if(!Audio)return;ctx=new Audio();ctx.resume?.();unlocked=true}
function sfx(kind='tap'){if(!soundOn||volume<=0)return;unlockAudio();if(!ctx)return;const now=ctx.currentTime,tones={tap:[410,620,.07],select:[510,760,.085],back:[520,390,.1],transition:[260,390,.16],copy:[620,920,.13],save:[540,820,.15],error:[240,180,.18],boot:[190,410,.23],open:[340,510,.16],signal:[260,390,.24]}[kind]||[410,620,.07];[0,.045].forEach((offset,i)=>{const osc=ctx.createOscillator(),gain=ctx.createGain();osc.type=i?'sine':'triangle';osc.frequency.setValueAtTime(tones[i?1:0],now+offset);osc.frequency.exponentialRampToValueAtTime(tones[1]*1.05,now+offset+tones[2]);gain.gain.setValueAtTime((i?.04:.075)*(volume/100),now+offset);gain.gain.exponentialRampToValueAtTime(.001,now+offset+tones[2]);osc.connect(gain).connect(ctx.destination);osc.start(now+offset);osc.stop(now+offset+tones[2]+.015)})}
window.AinaTerminalSound=sfx;
function promptOnly(value){const raw=String(value||'').trim(),marker=/(?:プロンプト全文|PROMPT\s*(?:FULL|TEXT)?|FULL\s*PROMPT)\s*[:：]\s*/ig;let m,last=-1;while((m=marker.exec(raw)))last=m.index+m[0].length;return(last>=0?raw.slice(last):raw).trim()}
function mediaUrl(file){return file.url||('/api/media/'+encodeURIComponent(file.key.split('/').at(-1)))}
function mediaMarkup(item,detail=false){const file=(item.media||[]).find(f=>f.type==='image')||(item.media||[])[0];if(!file)return '';const src=esc(mediaUrl(file));return file.type==='video'?'<video '+(detail?'controls':'muted autoplay loop')+' playsinline preload="metadata"><source src="'+src+'"></video>':'<img src="'+src+'" alt="'+esc(item.english)+' comparison poster" loading="lazy">'}
function posterFor(x,detail=false){return mediaMarkup(x,detail)||(x.image?'<img src="'+esc(x.image)+'" alt="'+esc(x.english)+' comparison poster" loading="lazy">':'<div class="poster-empty"><span>EGANIS / TECH '+esc(x.category)+'</span><strong>ASSET PENDING</strong><small>Original X image is being mapped</small></div>')}
function visible(){const q=$('#query').value.trim().toLowerCase();return items.filter(x=>{const [t,d]=labelFor(x);return(filter==='ALL'||x.category===filter)&&[x.english,x.name,t,d,x.description,...(x.tags||[])].join(' ').toLowerCase().includes(q)})}
function render(){const list=visible();$('#count').textContent=items.length;$('#shown').textContent=list.length;$('#empty').hidden=list.length>0;cards.innerHTML=list.map(x=>{const [title,summary]=labelFor(x);return '<button class="card" data-id="'+esc(x.id)+'" type="button"><div class="poster">'+posterFor(x)+'<span class="badge">TECH '+esc(x.category)+'</span><span class="badge draft">'+(x.status==='published'?'PUBLIC':'X POST')+'</span></div><div class="card-body"><span class="en">'+esc(x.english)+' · '+esc(x.version)+'</span><h3>'+esc(title)+'</h3><p>'+esc(summary)+'</p><div class="card-bottom"><span>'+esc(x.type||'IMAGE')+'</span><span>OPEN →</span></div></div></button>'}).join('')}
function notify(text){toast.textContent=text;toast.classList.add('show');clearTimeout(timer);timer=setTimeout(()=>toast.classList.remove('show'),1800)}
function open(id,updateUrl=true){const x=items.find(v=>v.id===id);if(!x)return;const [title,summary]=labelFor(x),prompt=promptOnly(x.prompt),state=x.status==='published'?'PUBLIC':'X POST SOURCE',source=x.source?'<p><a href="'+esc(x.source)+'" target="_blank" rel="noopener">元のX投稿を見る →</a></p>':'',history=(x.versions||[]).length?'<div class="version-list"><h3>VERSION HISTORY</h3><ul>'+x.versions.slice().reverse().map(v=>'<li>v'+esc(v.version)+' · '+esc(v.savedAt)+' · '+esc(v.status)+'</li>').join('')+'</ul></div>':'';$('#detail-content').innerHTML='<div class="detail-grid">'+posterFor(x,true)+'<div><div class="detail-meta">TECH '+esc(x.category)+' · '+esc(x.version)+' · '+state+'</div><h2>'+esc(title)+'</h2><p class="detail-summary">'+esc(summary)+'</p><p>'+esc(x.description||'')+'</p><p class="status-note">'+(x.verificationStatus==='official-confirmed'?'原投稿と照合済み。':'X投稿の収集データ。')+'</p>'+source+'<button class="share" id="share" type="button">個別URLをコピー</button>'+history+'</div></div><div class="detail-copy"><h3>FREE PROMPT</h3><pre id="prompt">'+esc(prompt)+'</pre><button class="copy" id="copy" type="button">プロンプトをコピー</button></div>';dlg.showModal();sfx('open');status('TENDER OPENED · '+title);$('#copy').onclick=async()=>{try{await navigator.clipboard.writeText(prompt);sfx('copy');notify('PROMPT COPIED');status('PROMPT COPIED · READY TO USE')}catch{notify('プロンプトを選択してコピーしてください')}};$('#share').onclick=async()=>{const url=new URL('/tender/'+encodeURIComponent(x.id),location.origin).href;try{await navigator.clipboard.writeText(url);sfx('copy');notify('INDIVIDUAL URL COPIED')}catch{notify(url)}};if(updateUrl){previousTenderUrl=location.href;history.pushState(null,'','/tender/'+encodeURIComponent(id))}}
function showLibrary(){$('#splash').hidden=true;$('#library').hidden=false;document.body.classList.add('library-open');render();syncUiPrefs();status('SYSTEM ONLINE / '+items.length+' TENDERS AVAILABLE')}
function routeTenderId(){const match=location.pathname.match(/^\/tender\/([^/]+)\/?$/);return match?decodeURIComponent(match[1]):null}
window.addEventListener('popstate',()=>{const id=routeTenderId();if(id){if(!dlg.open)open(id,false)}else if(dlg.open)dlg.close()});
document.addEventListener('pointerdown',unlockAudio,{once:true});
$('#enter').onclick=()=>{sfx('signal');showLibrary();const id=routeTenderId();if(id)open(id,false)};
$('#new-signal').onclick=()=>{if(window.AinaTerminalNavigate)window.AinaTerminalNavigate('tenders');else{sfx('signal');$('#cards').scrollIntoView({behavior:'smooth',block:'start'})}status('NEW SIGNAL DETECTED / CATALOG OPEN')};
$('#query').addEventListener('input',render);
document.querySelectorAll('[data-filter]').forEach(b=>b.onclick=()=>{sfx('tap');filter=b.dataset.filter;document.querySelectorAll('[data-filter]').forEach(x=>x.classList.toggle('active',x===b));render();status('FILTER SET · TECH '+filter)});
cards.onclick=e=>{const card=e.target.closest('[data-id]');if(card)open(card.dataset.id)};
$('.close').onclick=()=>{sfx('back');dlg.close()};dlg.addEventListener('close',()=>{if(location.pathname.startsWith('/tender/')){if(previousTenderUrl){previousTenderUrl='';history.back()}else history.replaceState(null,'','/')}});
$('#sound-toggle').onclick=()=>{soundOn=!soundOn;saveUiPrefs();syncUiPrefs();if(soundOn)sfx('tap')};
$('#sound-volume')?.addEventListener('input',event=>{volume=Number(event.currentTarget.value);saveUiPrefs()});
$('#motion-toggle')?.addEventListener('click',()=>{motionOn=!motionOn;saveUiPrefs();syncUiPrefs();if(motionOn)sfx('tap')});
syncUiPrefs();
const initial=routeTenderId();if(initial){showLibrary();open(initial,false)}
})();
