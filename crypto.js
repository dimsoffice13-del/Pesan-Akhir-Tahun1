const te = new TextEncoder(), td = new TextDecoder();
export const b64 = u => { let s=""; u=new Uint8Array(u); for(let i=0;i<u.length;i+=32768) s+=String.fromCharCode(...u.subarray(i,i+32768)); return btoa(s); };
export const unb64 = s => Uint8Array.from(atob(s), c=>c.charCodeAt(0));
export const rand = n => crypto.getRandomValues(new Uint8Array(n));

async function bits(secret, salt){
  const k = await crypto.subtle.importKey("raw", te.encode(secret), "PBKDF2", false, ["deriveBits"]);
  return new Uint8Array(await crypto.subtle.deriveBits({name:"PBKDF2",hash:"SHA-256",salt:te.encode("langit-kita:"+salt),iterations:310000},k,256));
}
export const aesKey = raw => crypto.subtle.importKey("raw", raw, "AES-GCM", false, ["encrypt","decrypt"]);
export const deriveKey = async (secret,salt) => aesKey(await bits(secret,salt));
export const deriveToken = async (secret,salt) => b64(await bits(secret,salt));

export async function seal(key, bytes){           // hasil: iv(12) + ciphertext
  const iv = rand(12), ct = new Uint8Array(await crypto.subtle.encrypt({name:"AES-GCM",iv},key,bytes));
  const out = new Uint8Array(12+ct.length); out.set(iv); out.set(ct,12); return out;
}
export const open = async (key, data) => new Uint8Array(await crypto.subtle.decrypt({name:"AES-GCM",iv:data.slice(0,12)},key,data.slice(12)));
export const sealJSON = async (key,obj) => b64(await seal(key, te.encode(JSON.stringify(obj))));
export const openJSON = async (key,s) => JSON.parse(td.decode(await open(key, unb64(s))));

// ---- Kunci waktu (drand): tidak ada yang bisa membuka sebelum waktunya ----
let lib;
async function tl(){
  if(!lib){
    const [t,b] = await Promise.all([import("https://esm.sh/tlock-js@0.9.0?bundle"), import("https://esm.sh/buffer@6.0.3")]);
    lib = { t, Buffer: b.Buffer };
  }
  return lib;
}
export async function timeLock(text, when){
  const {t,Buffer} = await tl(), client = t.mainnetClient();
  const info = await client.chain().info();
  const round = Math.ceil((new Date(when).getTime()/1000 - info.genesis_time)/info.period) + 1;
  return t.timelockEncrypt(round, Buffer.from(text,"utf8"), client);
}
export async function timeUnlock(cipher){
  const {t} = await tl();
  return (await t.timelockDecrypt(cipher, t.mainnetClient())).toString("utf8");
}
