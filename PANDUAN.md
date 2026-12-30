# Cara memasang Langit Kita (sekitar 20 menit, gratis)

## 1. Siapkan penyimpanan (Supabase)
1. Buka supabase.com, daftar (bisa pakai akun GitHub), lalu **New project**. Tunggu sampai jadi.
2. Menu **SQL Editor** > New query > tempel seluruh isi `supabase.sql` > **Run**.
3. Menu **Project Settings**: salin **Project URL** dan **anon / publishable key**.
   Jangan pernah memakai `service_role` atau `secret` key.

## 2. Isi config.js
Buka `config.js` dengan Notepad, tempel dua nilai tadi di antara tanda kutip, simpan.

## 3. Online-kan (GitHub Pages)
1. Di GitHub: **New repository**, pilih **Public**, buat.
2. **uploading an existing file** > seret semua file ini > **Commit changes**.
3. **Settings > Pages** > Source: *Deploy from a branch* > `main`, `/ (root)` > **Save**.
4. Tunggu 1-2 menit, alamat webmu muncul di halaman itu.

## 4. Cek dulu, baru bagikan
1. Buka `alamat-webmu/cek.html` > **Mulai cek**. Semua harus ✅.
2. Kirim ke pasangan: alamat web, **kode berdua**, dan ruang mana miliknya.
3. Masing-masing membuat **sandi pribadi** sendiri, mengisi, lalu menekan **Kunci hadiah**.

## Perlu diketahui
- Isi dienkripsi di perangkatmu. Database hanya menyimpan data acak.
- Sebelum 00.00 WIB, isinya tidak bisa dibuka siapa pun, termasuk pembuat web.
  Ini berlaku selama kode web tidak diubah-ubah, jadi jangan ganti file setelah pasanganmu mulai mengisi.
- Setelah 00.00, siapa pun yang tahu kode berdua bisa membuka. Pakai kode yang sulit ditebak.
- Kunci waktu memakai jaringan publik drand, jadi butuh internet saat menyimpan dan membuka.
- Lupa sandi pribadi (sebelum 00.00): hapus baris ruangmu di Supabase > Table Editor > `rooms`, lalu isi ulang.
