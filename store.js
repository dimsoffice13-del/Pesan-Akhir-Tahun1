const C = window.CONFIG;
export const DEMO = !C.SUPABASE_URL || !C.SUPABASE_KEY;
// buang spasi dan apa pun setelah ".supabase.co" (mis. /rest/v1/)
const base = DEMO ? "" : new URL(C.SUPABASE_URL.trim()).origin;
const head = extra => ({apikey:C.SUPABASE_KEY, ...(C.SUPABASE_KEY.startsWith("eyJ")?{Authorization:"Bearer "+C.SUPABASE_KEY}:{}), ...extra});
async function req(path, opt={}){
  const r = await fetch(base+path, {...opt, headers:head(opt.headers)});
  if(!r.ok) throw new Error(await r.text() || r.status);
  return r;
}
const json = body => ({method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)});

// Mode coba-coba: semua disimpan di browser ini saja
function idb(mode, fn){
  return new Promise((ok,no)=>{
    const o = indexedDB.open("langit-kita",1);
    o.onupgradeneeded = ()=>o.result.createObjectStore("kv");
    o.onerror = ()=>no(o.error);
    o.onsuccess = ()=>{ const t=o.result.transaction("kv",mode), r=fn(t.objectStore("kv"));
      t.oncomplete=()=>ok(r.result); t.onerror=()=>no(t.error); };
  });
}
const get = k => idb("readonly", s=>s.get(k)), put = (k,v)=>idb("readwrite", s=>s.put(v,k));

export async function getRooms(){
  const rows = DEMO ? [await get("room-a"), await get("room-b")].filter(Boolean)
                    : await (await req("/rest/v1/rpc/get_rooms", json({}))).json();
  return Object.fromEntries(rows.map(r=>[r.slot,r]));
}
export async function saveRoom(slot, token, payload){
  if(!DEMO) return req("/rest/v1/rpc/save_room", json({p_slot:slot,p_token:token,p_payload:payload}));
  const old = await get("room-"+slot);
  if(old && old.token!==token) throw new Error("SANDI_SALAH");
  await put("room-"+slot, {slot,token,payload,updated_at:new Date().toISOString()});
}
export async function upload(bytes){
  const path = crypto.randomUUID();
  if(DEMO) await put("file-"+path, bytes);
  else await req("/storage/v1/object/media/"+path, {method:"POST",headers:{"Content-Type":"application/octet-stream"},body:bytes});
  return path;
}
export async function download(path){
  if(DEMO) return get("file-"+path);
  return new Uint8Array(await (await req("/storage/v1/object/public/media/"+encodeURIComponent(path))).arrayBuffer());
}
export async function getReplies(){
  if(DEMO) return (await get("replies"))||[];
  return (await req("/rest/v1/replies?select=body,created_at&order=id.asc")).json();
}
export async function addReply(body){
  if(DEMO) return put("replies",[...await getReplies(),{body,created_at:new Date().toISOString()}]);
  return req("/rest/v1/replies", json({body}));
}
