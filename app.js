import * as X from "./crypto.js";
import * as S from "./store.js";
import { fireworks } from "./sky.js";

const C = window.CONFIG, app = document.getElementById("app");
const $ = (q,r=document) => r.querySelector(q);
const esc = s => String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const other = s => s==="a"?"b":"a";
const opened = () => Date.now() >= new Date(C.BUKA_PADA).getTime();
let timer, dirty=false, rec=null;
addEventListener("beforeunload",e=>{ if(dirty) e.preventDefault(); });

function toast(m){ const t=$("#toast"); t.textContent=m; t.style.display="block"; clearTimeout(t.h); t.h=setTimeout(()=>t.style.display="none",6000); }
function explain(e){
  const m=String(e&&e.message||e);
  if(m.includes("SANDI_SALAH")) return "Sandi pribadi salah untuk ruang ini.";
  if(m.includes("SUDAH_DIBUKA")) return "Hadiah sudah dibuka, tidak bisa diubah lagi.";
  if(m.includes("KODE_BEDA")) return "Kode berdua tidak cocok. Samakan dengan pasanganmu (huruf besar/kecil berpengaruh).";
  return "Gagal: "+m.slice(0,160);
}
async function busy(btn, fn){
  const old=btn.textContent; btn.disabled=true; btn.textContent="Sebentar…";
  try{ await fn(); }catch(e){ console.error(e); toast(explain(e)); }
  finally{ btn.disabled=false; btn.textContent=old; }
}
const coupleKey = code => X.deriveKey(code.trim(),"berdua");
async function checkCode(key, rooms){
  for(const r of Object.values(rooms)){ try{ await X.openJSON(key,r.payload.check); }catch{ throw new Error("KODE_BEDA"); } }
}

// ---------- BERANDA ----------
async function home(){
  clearInterval(timer); dirty=false;
  let rooms={}, err="";
  try{ rooms=await S.getRooms(); }catch(e){ err=explain(e); }
  const status = s => rooms[s] ? "sudah menyimpan hadiah 🎁" : "belum menyimpan";
  app.innerHTML = `
  <h1>${esc(C.JUDUL)}</h1>
  <p class="center muted">Dua ruang rahasia, satu langit tahun baru</p>
  ${S.DEMO?`<div class="card muted"><b>Mode coba-coba.</b> Data hanya tersimpan di browser ini. Isi config.js sebelum dipakai berdua.</div>`:""}
  ${err?`<div class="card">${esc(err)}</div>`:""}
  <div class="count" id="count"></div>
  <div class="card center">
    <h2>${opened()?"Selamat tahun baru, sayang 🎆":"Hadiah masih terkunci"}</h2>
    <p>${esc(C.RUANG.a)}: ${status("a")}<br>${esc(C.RUANG.b)}: ${status("b")}</p>
    <label for="who">Aku adalah</label>
    <select id="who"><option value="a">${esc(C.RUANG.a)}</option><option value="b">${esc(C.RUANG.b)}</option></select>
    ${opened()?`
      <label for="code">Kode berdua</label><input id="code" type="password">
      <button id="see">Buka hadiah untukku 💌</button>`
    :`<button id="fill">Masuk ke ruangku</button>`}
  </div>`;
  const tick=()=>{ let s=Math.max(0,(new Date(C.BUKA_PADA)-Date.now())/1000|0);
    if(!s && $("#fill")) { fireworks(10000); return home(); }
    $("#count").innerHTML=[["hari",86400],["jam",3600],["menit",60],["detik",1]].map(([n,v])=>{const q=s/v|0; s%=v; return `<div><b>${q}</b>${n}</div>`;}).join(""); };
  if(!opened()){ tick(); timer=setInterval(tick,1000); $("#fill").onclick=()=>login($("#who").value,rooms); }
  else { fireworks(); $("#see").onclick=e=>busy(e.target,()=>reveal($("#who").value,$("#code").value)); }
}

// ---------- MASUK ----------
function login(slot, rooms){
  clearInterval(timer);
  const isNew=!rooms[slot];
  app.innerHTML=`<div class="card">
    <h2>${esc(C.RUANG[slot])}</h2>
    <label for="code">Kode berdua</label><input id="code" type="password">
    <p class="muted">Disepakati berdua, misalnya lewat chat. Dipakai untuk membuka hadiah nanti.</p>
    <label for="pw">Sandi pribadi (${isNew?"buat baru, minimal 6 karakter":"yang dulu kamu buat"})</label><input id="pw" type="password">
    <p class="muted">RAHASIA, jangan beri tahu pasanganmu. Kalau lupa, tidak bisa dipulihkan.</p>
    <button id="go">Masuk</button><button class="ghost" id="back">Kembali</button></div>`;
  $("#back").onclick=home;
  $("#go").onclick=e=>busy(e.target,async()=>{
    const code=$("#code").value.trim(), pw=$("#pw").value;
    if(code.length<4||pw.length<6) return toast("Kode berdua minimal 4, sandi pribadi minimal 6 karakter.");
    if(code===pw) return toast("Sandi pribadi harus berbeda dari kode berdua.");
    const fresh=await S.getRooms(), ck=await coupleKey(code);
    await checkCode(ck,fresh);
    const me={slot,ck,vk:await X.deriveKey(pw,"vault:"+slot),token:await X.deriveToken(pw,"write:"+slot)};
    let data={photos:[{},{},{}],coupons:["","",""],quiz:{opts:["","",""],answer:0}}, capsule="";
    const room=fresh[slot];
    if(room){
      let v; try{ v=await X.openJSON(me.vk,room.payload.vault); }catch{ throw new Error("SANDI_SALAH"); }
      me.raw=X.unb64(v.k); me.lock=room.payload.lock; me.capsuleLock=room.payload.capsuleLock; me.capsuleRaw=v.c&&X.unb64(v.c); capsule=v.capsule||"";
      data=await X.openJSON(await X.aesKey(me.raw),room.payload.data);
    } else me.raw=X.rand(32);
    editor(me,data,capsule);
  });
}

// ---------- MENGISI ----------
const F = [ // [kunci, judul, contoh]
  ["letter","💌 Surat untuk sayang","Sayang, tahun ini aku…"],
  ["moment","✨ Momen favoritku bersamamu di 2026","Waktu kita…"],
  ["thanks","🤍 Hal yang aku syukuri dari kamu",""],
  ["sorry","🕊️ Hal yang ingin aku minta maafkan",""],
  ["wishes","🌠 Harapan dan bucket list kita di 2027","1. …"]
];
function editor(me,data,capsule){
  const files={};                       // media baru yang belum diunggah
  const media=(k,title,accept)=>`<label for="${k}">${title}</label><input type="file" id="${k}" accept="${accept}">
     <p class="muted" id="s-${k}"></p>`;
  app.innerHTML=`
  <div class="card"><h2>Ruang ${esc(C.RUANG[me.slot])}</h2>
    <div class="bar"><i id="prog"></i></div><p class="muted" id="progt"></p></div>
  <form id="form">
  <div class="card">${F.map(([k,t,p])=>`<label for="${k}">${t}</label><textarea id="${k}" placeholder="${p}">${esc(data[k])}</textarea>`).join("")}</div>
  <div class="card"><h2>📷 Tiga foto, tiga cerita</h2>
    ${[0,1,2].map(i=>media("photo"+i,"Foto "+(i+1),"image/*")+`<input id="cap${i}" placeholder="Cerita di balik foto ini" value="${esc(data.photos[i].caption)}">`).join("")}</div>
  <div class="card"><h2>🎵 Lagu dan suara</h2>
    <label for="song">Link lagu Spotify</label><input id="song" value="${esc(data.song)}" placeholder="https://open.spotify.com/track/…">
    <label for="why">Kenapa lagu ini?</label><input id="why" value="${esc(data.why)}">
    ${media("voice","🎙️ Pesan suara (unggah, atau rekam di bawah)","audio/*")}<button type="button" class="ghost" id="rec">Mulai rekam</button>
    ${media("video","🎬 Video pendek (maks 40 MB)","video/*")}</div>
  <div class="card"><h2>🎲 Tebak-tebakan</h2>
    <label for="q">Pertanyaan untuk pasanganmu</label><input id="q" value="${esc(data.quiz.q)}" placeholder="Apa yang pertama aku suka dari kamu?">
    ${[0,1,2].map(i=>`<input id="o${i}" placeholder="Pilihan ${i+1}" value="${esc(data.quiz.opts[i])}">`).join("")}
    <label for="ans">Jawaban yang benar</label><select id="ans">${[0,1,2].map(i=>`<option value="${i}" ${data.quiz.answer==i?"selected":""}>Pilihan ${i+1}</option>`).join("")}</select></div>
  <div class="card"><h2>🎟️ Kupon hadiah</h2>
    ${[0,1,2].map(i=>`<input id="c${i}" value="${esc(data.coupons[i])}" placeholder="${["1x ditraktir makan","1x video call sampai ketiduran","1x boleh ngambek"][i]}">`).join("")}</div>
  <div class="card"><h2>⏳ Kapsul waktu 2028</h2>
    <label for="capsule">Baru bisa dibaca pasanganmu di tahun baru 2028</label><textarea id="capsule">${esc(capsule)}</textarea></div>
  </form>
  <div class="card center">
    <button id="save">🔒 Kunci hadiah</button><button class="ghost" id="preview">Pratinjau</button><button class="ghost" id="back">Keluar</button>
    <p class="muted">Masih bisa diubah sampai jam 00.00 WIB. Simpan lagi setelah mengubah.</p></div>`;

  const mediaKeys=["photo0","photo1","photo2","voice","video"];
  const ref=k=>k.startsWith("photo")?data.photos[+k.slice(5)].file:data[k];
  const has=k=>files[k]||ref(k);
  function progress(){
    const vals=[...F.map(([k])=>$("#"+k).value),$("#song").value,$("#q").value,$("#c0").value,$("#capsule").value];
    const n=vals.filter(v=>v.trim()).length+mediaKeys.filter(has).length, total=vals.length+mediaKeys.length;
    $("#prog").style.width=n/total*100+"%"; $("#progt").textContent=`${n} dari ${total} kejutan terisi (boleh tidak semua)`;
    for(const k of mediaKeys) $("#s-"+k).textContent=files[k]?"Siap disimpan ✓":ref(k)?"Sudah tersimpan ✓ (pilih lagi untuk mengganti)":"";
  }
  $("#form").oninput=()=>{dirty=true;progress();};
  $("#form").onsubmit=e=>e.preventDefault();
  for(const k of mediaKeys) $("#"+k).onchange=async e=>{
    const f=e.target.files[0]; if(!f) return;
    try{
      const blob=k.startsWith("photo")?await shrink(f):f;
      if(blob.size>40e6){ e.target.value=""; return toast("File terlalu besar (maks 40 MB). Potong videonya dulu."); }
      files[k]=blob; dirty=true; progress();
    }catch{ e.target.value=""; toast("Foto ini tidak bisa dibaca. Coba format JPG atau PNG."); }
  };
  $("#rec").onclick=async e=>{
    if(rec){ rec.stop(); return; }
    try{
      const stream=await navigator.mediaDevices.getUserMedia({audio:true}), parts=[];
      rec=new MediaRecorder(stream); rec.ondataavailable=ev=>parts.push(ev.data);
      rec.onstop=()=>{ files.voice=new Blob(parts,{type:rec.mimeType}); stream.getTracks().forEach(t=>t.stop()); rec=null; e.target.textContent="Rekam ulang"; dirty=true; progress(); };
      rec.start(); e.target.textContent="⏹ Berhenti merekam";
    }catch{ toast("Mikrofon tidak bisa dipakai. Unggah file suara saja."); }
  };
  const collect=()=>{
    if(rec) throw new Error("Hentikan rekaman dulu.");
    for(const [k] of F) data[k]=$("#"+k).value.trim();
    data.song=$("#song").value.trim(); data.why=$("#why").value.trim();
    if(data.song && !spotify(data.song)) throw new Error("Link lagu harus dari open.spotify.com (menu Bagikan, lalu Salin link lagu).");
    data.quiz={q:$("#q").value.trim(),opts:[0,1,2].map(i=>$("#o"+i).value.trim()),answer:+$("#ans").value};
    if(data.quiz.q && !data.quiz.opts[data.quiz.answer]) throw new Error("Pilihan jawaban yang benar masih kosong.");
    data.coupons=[0,1,2].map(i=>$("#c"+i).value.trim());
    data.photos.forEach((p,i)=>p.caption=$("#cap"+i).value.trim());
    return $("#capsule").value.trim();
  };
  $("#preview").onclick=e=>busy(e.target,async()=>{
    const cap=collect(), urls={};
    for(const k of mediaKeys) if(has(k)) urls[k]=URL.createObjectURL(files[k]||await fetchMedia(me.raw,ref(k)));
    story(data,urls,{preview:true,capsule:cap});
  });
  $("#save").onclick=e=>busy(e.target,async()=>{
    if(opened()) throw new Error("SUDAH_DIBUKA");
    const cap=collect(), key=await X.aesKey(me.raw);
    await checkCode(me.ck, await S.getRooms());
    for(const k of mediaKeys) if(files[k]){
      const r={path:await S.upload(await X.seal(key,new Uint8Array(await files[k].arrayBuffer()))),type:files[k].type};
      if(k.startsWith("photo")) data.photos[+k.slice(5)].file=r; else data[k]=r;
      delete files[k]; $("#"+k).value="";
    }
    me.lock ||= await X.timeLock(await X.sealJSON(me.ck,X.b64(me.raw)), C.BUKA_PADA);
    let capsuleData="";
    if(cap){
      me.capsuleRaw ||= X.rand(32);
      me.capsuleLock ||= await X.timeLock(await X.sealJSON(me.ck,X.b64(me.capsuleRaw)), C.KAPSUL_PADA);
      capsuleData=await X.sealJSON(await X.aesKey(me.capsuleRaw),cap);
    }
    await S.saveRoom(me.slot, me.token, {
      check: await X.sealJSON(me.ck,"ok"),
      vault: await X.sealJSON(me.vk,{k:X.b64(me.raw),c:me.capsuleRaw&&X.b64(me.capsuleRaw),capsule:cap}),
      lock: me.lock, capsuleLock: cap?me.capsuleLock:null, capsule: capsuleData,
      data: await X.sealJSON(key,data)
    });
    dirty=false; progress(); fireworks(3000); toast("Tersimpan dan terkunci 🔒 Sampai jumpa di tahun baru!");
  });
  progress();
}
async function shrink(file){
  const img=await createImageBitmap(file), s=Math.min(1,1600/Math.max(img.width,img.height));
  const c=document.createElement("canvas"); c.width=img.width*s; c.height=img.height*s;
  c.getContext("2d").drawImage(img,0,0,c.width,c.height);
  return new Promise(r=>c.toBlob(r,"image/jpeg",.85));
}
async function fetchMedia(raw,ref){
  return new Blob([await X.open(await X.aesKey(raw), await S.download(ref.path))],{type:ref.type});
}
function spotify(u){
  const m=String(u).match(/^https:\/\/open\.spotify\.com\/(?:intl-[a-z-]+\/)?(track|album|playlist|episode)\/([A-Za-z0-9]+)/);
  return m?`https://open.spotify.com/embed/${m[1]}/${m[2]}`:null;
}

// ---------- MEMBUKA ----------
async function reveal(slot, code){
  const ck=await coupleKey(code), rooms=await S.getRooms();
  await checkCode(ck,rooms);
  const room=rooms[other(slot)];
  if(!room) return toast("Pasanganmu belum menyimpan apa pun. Peluk dia lewat chat dulu ya 🤍");
  const unlock=async lock=>{ let t; try{ t=await X.timeUnlock(lock); }catch(e){ console.error(e); throw new Error("kunci waktu belum bisa dibuka. Tunggu sekitar satu menit, cek internet, lalu coba lagi."); }
    return X.unb64(await X.openJSON(ck,t)); };
  const raw=await unlock(room.payload.lock), data=await X.openJSON(await X.aesKey(raw),room.payload.data);
  const urls={}, blobs={};
  const refs={photo0:data.photos[0].file,photo1:data.photos[1].file,photo2:data.photos[2].file,voice:data.voice,video:data.video};
  for(const [k,r] of Object.entries(refs)) if(r){ blobs[k]=await fetchMedia(raw,r); urls[k]=URL.createObjectURL(blobs[k]); }
  let capsule=null;
  if(room.payload.capsule && Date.now()>=new Date(C.KAPSUL_PADA))
    capsule=await X.openJSON(await X.aesKey(await unlock(room.payload.capsuleLock)),room.payload.capsule);
  story(data,urls,{slot,ck,blobs,capsule,hasCapsule:!!room.payload.capsule});
}

function story(d,urls,o){
  const slides=[];
  const add=(html,init)=>slides.push({html,init});
  add(`<h2>Ada kiriman untukmu, sayang</h2><button class="envelope" data-next aria-label="Buka amplop">💌</button><p class="muted">Ketuk amplopnya</p>`);
  if(d.letter) add(`<div class="letter pre">${esc(d.letter)}</div>`);
  d.photos.forEach((p,i)=>{ if(urls["photo"+i]) add(`<img src="${urls["photo"+i]}" alt="Foto ${i+1}"><p class="pre">${esc(p.caption)}</p>`); });
  if(spotify(d.song)) add(`<h2>Lagu untukmu</h2><p>${esc(d.why)}</p><iframe height="152" allow="encrypted-media" src="${spotify(d.song)}" title="Spotify"></iframe>`);
  if(urls.voice) add(`<h2>Dengarkan suaraku 🎙️</h2><audio controls src="${urls.voice}"></audio>`);
  if(urls.video) add(`<video controls playsinline src="${urls.video}"></video>`);
  for(const [k,t] of F.slice(1,4)) if(d[k]) add(`<h2>${t}</h2><p class="pre">${esc(d[k])}</p>`);
  if(d.quiz.q) add(`<h2>${esc(d.quiz.q)}</h2>${d.quiz.opts.map((x,i)=>x?`<button class="ghost" data-i="${i}">${esc(x)}</button><br>`:"").join("")}<p id="res" aria-live="polite"></p>`,
    el=>el.querySelectorAll("[data-i]").forEach(b=>b.onclick=()=>{ const ok=+b.dataset.i===d.quiz.answer; $("#res",el).textContent=ok?"Benar! Kamu memang paling tahu 🥰":"Hmm, coba lagi sayang 🤭"; if(ok) fireworks(2500); }));
  if(d.coupons.some(Boolean)) add(`<h2>Kupon untukmu</h2>${d.coupons.filter(Boolean).map(c=>`<button class="coupon">🎟️ ${esc(c)}</button>`).join("")}<p class="muted">Ketuk untuk klaim, lalu tunjukkan ke dia</p>`,
    el=>el.querySelectorAll(".coupon").forEach(b=>b.onclick=()=>b.classList.toggle("used")));
  if(d.wishes) add(`<h2>${F[4][1]}</h2><p class="pre">${esc(d.wishes)}</p>`);
  if(o.preview ? o.capsule : o.hasCapsule) add(o.capsule&&!o.preview?`<h2>⏳ Kapsul waktu</h2><p class="pre">${esc(o.capsule)}</p>`:`<h2>⏳ Kapsul waktu</h2><p>Masih ada satu pesan untukmu. Terbuka di tahun baru 2028.</p>`);
  if(o.preview) add(`<h2>Selesai</h2><p>Begini yang akan dilihat pasanganmu.</p><button data-close>Kembali mengisi</button>`);
  else add(`<h2>Selamat tahun baru, sayang 🎆</h2><div id="chat"></div><textarea id="msg" placeholder="Balas pesannya…"></textarea>
    <button id="send">Kirim balasan</button><button class="ghost" id="refresh">Muat ulang</button><button class="ghost" id="dl">⬇ Simpan kenangan</button>`,
    el=>{
      fireworks(9000);
      let list=[];
      const load=async()=>{ list=[]; for(const r of await S.getReplies()){ try{ list.push(await X.openJSON(o.ck,r.body)); }catch{} }
        $("#chat",el).innerHTML=list.map(m=>`<p class="pre"><b>${esc(C.RUANG[m.from])}</b><br>${esc(m.text)}</p>`).join(""); };
      load().catch(e=>toast(explain(e)));
      $("#refresh",el).onclick=e=>busy(e.target,load);
      $("#send",el).onclick=e=>busy(e.target,async()=>{ const text=$("#msg",el).value.trim(); if(!text) return;
        await S.addReply(await X.sealJSON(o.ck,{from:o.slot,text})); $("#msg",el).value=""; await load(); });
      $("#dl",el).onclick=e=>busy(e.target,async()=>{ await load(); await keepsake(d,o,list); });
    });

  const box=document.createElement("div"); box.className="story";
  box.innerHTML=`<div class="segs">${slides.map(()=>"<i></i>").join("")}</div><div class="slide"></div>
    <div class="nav"><button class="ghost" data-prev>‹ Sebelumnya</button><button class="ghost" data-close>Tutup</button><button data-next>Lanjut ›</button></div>`;
  document.body.append(box);
  // setiap slide dibuat sekali saja, supaya jawaban kuis & kupon tetap tersimpan
  const nodes=slides.map(s=>{ const n=document.createElement("div"); n.innerHTML=s.html; return n; });
  let i=0;
  const show=n=>{
    i=Math.max(0,Math.min(slides.length-1,n));
    box.querySelectorAll("audio,video").forEach(m=>m.pause());
    $(".slide",box).replaceChildren(nodes[i]);
    if(slides[i].init){ slides[i].init(nodes[i]); slides[i].init=null; }
    box.querySelectorAll(".segs i").forEach((s,j)=>s.classList.toggle("on",j<=i));
    if(i===1) fireworks(3000);
  };
  const keys=e=>{ if(/TEXTAREA|INPUT/.test(e.target.tagName)) return; if(e.key==="ArrowRight") show(i+1); if(e.key==="ArrowLeft") show(i-1); };
  addEventListener("keydown",keys);
  box.onclick=e=>{
    const b=e.target.closest("[data-next],[data-prev],[data-close]"); if(!b) return;
    if(b.hasAttribute("data-close")){ box.remove(); removeEventListener("keydown",keys); }
    else show(i+(b.hasAttribute("data-next")?1:-1));
  };
  show(0);
}

// ---------- UNDUH KENANGAN (satu file HTML, bisa dibuka tanpa internet) ----------
async function keepsake(d,o,replies){
  const uri=b=>new Promise(r=>{ const f=new FileReader(); f.onload=()=>r(f.result); f.readAsDataURL(b); });
  const p=t=>t?`<p style="white-space:pre-wrap">${esc(t)}</p>`:"";
  const h=(t,body)=>body?`<h2>${t}</h2>${body}`:"";
  let photos="";
  for(let i=0;i<3;i++) if(o.blobs["photo"+i]) photos+=`<img src="${esc(await uri(o.blobs["photo"+i]))}">${p(d.photos[i].caption)}`;
  const body=F.map(([k,t])=>h(t,p(d[k]))).join("")+h("Foto",photos)
    +h("Lagu",spotify(d.song)?`<p><a href="${esc(d.song)}">Buka di Spotify</a></p>${p(d.why)}`:"")
    +h("Pesan suara",o.blobs.voice?`<audio controls src="${esc(await uri(o.blobs.voice))}"></audio>`:"")
    +h("Video",o.blobs.video?`<video controls src="${esc(await uri(o.blobs.video))}"></video>`:"")
    +h("Kupon",d.coupons.filter(Boolean).map(p).join(""))+h("Kapsul waktu",p(o.capsule))
    +h("Balasan",replies.map(m=>p(C.RUANG[m.from]+": "+m.text)).join(""));
  const html=`<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Kenangan</title><body style="max-width:640px;margin:auto;padding:20px;background:#201640;color:#fff2f6;font:16px/1.6 Georgia,serif"><style>img,video,audio{max-width:100%;border-radius:12px}a,h2{color:#ff9ebb}</style><h1>${esc(C.JUDUL)} — Tahun Baru 2027</h1>${body}`;
  const a=document.createElement("a"); a.href=URL.createObjectURL(new Blob([html],{type:"text/html"})); a.download="kenangan-kita.html"; a.click();
}

home();
