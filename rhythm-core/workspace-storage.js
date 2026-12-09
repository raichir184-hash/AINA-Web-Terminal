(function(root){
  'use strict';
  const imagePattern=/data:(?:image\/(?:png|jpeg|webp)|video\/(?:mp4|webm)|audio\/(?:mpeg|mp4|ogg|wav|webm));base64,[A-Za-z0-9+/]+={0,2}/g;
  const referencePattern=/aina-asset:\/\/[a-f0-9]{64}/g;
  function create({indexedDB=root.indexedDB,crypto=root.crypto,legacy=root.localStorage,name='aina-workspace-db'}={}){
    let connection,queue=Promise.resolve(),revision;
    function open(){if(connection)return connection;connection=new Promise((resolve,reject)=>{if(!indexedDB)return reject(new Error('���̊��ł�IndexedDB�𗘗p�ł��܂���'));const request=indexedDB.open(name,1);request.onupgradeneeded=()=>{request.result.createObjectStore('state');request.result.createObjectStore('images');};request.onerror=()=>reject(request.error);request.onblocked=()=>reject(new Error('�ۑ��̈悪�ʂ̃^�u�Ŏg�p���ł�'));request.onsuccess=()=>{const db=request.result;db.onversionchange=()=>{db.close();connection=null;};resolve(db);};});return connection;}
    const result=request=>new Promise((resolve,reject)=>{request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(request.error);});
    async function pack(snapshot){
      const images=new Map(),memo=new Map();
      async function ref(url){if(memo.has(url))return memo.get(url);const [header,base]=url.split(',');if(base.length%4)return url;const mime=header.slice(5,header.indexOf(';')),bytes=Uint8Array.from(root.atob(base),c=>c.charCodeAt(0));const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(url));const id=[...new Uint8Array(hash)].map(n=>n.toString(16).padStart(2,'0')).join('');images.set(id,{mime,bytes,tail:base.slice(-4)});const token='aina-asset://'+id;memo.set(url,token);return token;}
      async function walk(value){if(typeof value==='string'){const source=value.replaceAll('~','~0').replaceAll('aina-asset://','~1');let text='',end=0;for(const match of source.matchAll(imagePattern)){text+=source.slice(end,match.index)+await ref(match[0]);end=match.index+match[0].length;}return end?text+source.slice(end):source;}if(Array.isArray(value)){const out=[];for(const x of value)out.push(await walk(x));return out;}if(value&&typeof value==='object'){const entries=[];for(const [k,v] of Object.entries(value))entries.push([k,await walk(v)]);return Object.fromEntries(entries);}return value;}
      return {data:await walk(snapshot),images};
    }
    async function hydrate(data,images){
      const memo=new Map();function url(token){if(memo.has(token))return memo.get(token);const entry=images.get(token.slice(13));if(!entry)throw Error('�ۑ����ꂽ�摜��������܂���B�o�b�N�A�b�v�ŕ������Ă�������');let binary='';const bytes=new Uint8Array(entry.bytes);for(let i=0;i<bytes.length;i+=8192)binary+=String.fromCharCode(...bytes.subarray(i,i+8192));const base=root.btoa(binary),text=`data:${entry.mime};base64,${entry.tail?base.slice(0,-4)+entry.tail:base}`;memo.set(token,text);return text;}
      function walk(value){if(typeof value==='string')return value.replace(referencePattern,url).replaceAll('~1','aina-asset://').replaceAll('~0','~');if(Array.isArray(value))return value.map(walk);if(value&&typeof value==='object')return Object.fromEntries(Object.entries(value).map(([k,v])=>[k,walk(v)]));return value;}return walk(data);
    }
    function save(snapshot){
      const copy=JSON.parse(JSON.stringify(snapshot));
      const job=queue.catch(()=>{}).then(async()=>{
        const packed=await pack(copy),db=await open();
        await new Promise((resolve,reject)=>{
          const tx=db.transaction(['state','images'],'readwrite');let failure,next;
          tx.oncomplete=()=>{revision=next;resolve();};tx.onabort=()=>reject(failure||tx.error||new Error('�ۑ����������f����܂���'));tx.onerror=()=>{};
          const current=tx.objectStore('state').get('main');
          current.onsuccess=()=>{try{
            const storedRevision=current.result?.revision||0;
            if(storedRevision!==(revision||0)){failure=new Error('�ʂ̃^�u�ō�i���X�V����܂����B�o�b�N�A�b�v��ޔ����čēǂݍ��݂��Ă�������');failure.name='ConflictError';tx.abort();return;}
            next=storedRevision+1;const store=tx.objectStore('images');
            for(const [id,image] of packed.images)store.put(image,id);
            tx.objectStore('state').put({storageVersion:1,revision:next,data:packed.data,savedAt:new Date().toISOString()},'main');
            // The state and its image references commit or abort together.
            const cursor=store.openKeyCursor();cursor.onsuccess=()=>{const c=cursor.result;if(c){if(!packed.images.has(c.key))store.delete(c.key);c.continue();}};
          }catch(error){failure=error;tx.abort();}};
        });
      });queue=job;return job;
    }
    async function load(){
      const db=await open(),tx=db.transaction(['state','images'],'readonly');const stateP=result(tx.objectStore('state').get('main')),keysP=result(tx.objectStore('images').getAllKeys()),imagesP=result(tx.objectStore('images').getAll());const [state,keys,values]=await Promise.all([stateP,keysP,imagesP]);
      revision=state?.revision||0;if(state){if(state.storageVersion!==1||!state.data?.projects?.length)throw Error('�ۑ��f�[�^�̌`�����m�F�ł��܂���');return hydrate(state.data,new Map(keys.map((key,i)=>[key,values[i]])));}
      const raw=legacy?.getItem('aina-workspace-v3')||legacy?.getItem('aina-workspace-v2');if(!raw)return null;const old=JSON.parse(raw);if(!Array.isArray(old?.projects)||!old.projects.length)throw Error('���ۑ��f�[�^�̌`�����m�F�ł��܂���');try{await save(old);}catch(error){error.recoverableLegacy=true;throw error;}return old;
    }
    return {load,save,flush:()=>queue,async close(){await queue.catch(()=>{});if(connection)(await connection).close();connection=null;}};
  }
  // TERMINAL adapter: expose the factory so this site can create an isolated store.
  // The RHYTHM source package itself is untouched; this copied browser entrypoint
  // intentionally avoids constructing its default RHYTHM-named instance.
  const api={create};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.AinaStorage=api;
})(globalThis);

