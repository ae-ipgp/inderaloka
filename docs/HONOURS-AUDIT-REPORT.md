# Laporan Audit Gelaran dan Darjah Kebesaran — Inderaloka Digital State 4.4

**Skop:** Pangkalan data permulaan yang dibekalkan bersama Version 4.4 (208 profil individu dan 37 rekod kurniaan legasi). Audit ini bukan pemeriksaan terus ke atas snapshot Supabase peribadi pengguna kerana akses projek/akaun itu tidak diberikan.

## Keputusan penyeragaman

Nama peribadi disimpan tanpa awalan gelaran. Gaya panggilan, gelaran kehormat peribadi dan post-nominal disimpan sebagai medan berasingan dan dirender daripada rekod profil serta rekod kurniaan yang dipautkan.

Peraturan paparan kanon kerja:

| Kod | Gelaran yang dipaparkan | Catatan |
|---|---|---|
| D.M.I. | Dato' Seri / Datin Seri | Bentuk gelaran yang betul bagi penerima D.M.I. |
| D.S.I. | Dato' / Datin | Mengikut jantina penerima dalam model data |
| S.M.I. | Tun | Mengikut peraturan darjah dalam kanon kerja |
| D.K.S. | Panglima | Gelaran khas yang dikaitkan dengan darjah ini |
| D.K.I. | Tiada gelaran automatik | Darjah kerabat; tidak menambah Dato'/Dato' Seri dengan sendiri |
| D.B.N. | Tiada gelaran automatik | Darjah bakti; post-nominal sahaja |

Peraturan ini ialah **kanon kerja untuk disahkan**, bukannya kenyataan bahawa semua sistem darjah kebesaran dunia sebenar menggunakan kaedah sama.

## Rekod yang diselaraskan

37 rekod legasi dipindahkan ke daftar penerima induk:

| Kod | Bilangan rekod |
|---|---:|
| D.K.I. | 3 |
| D.M.I. | 5 |
| D.S.I. | 11 |
| D.K.S. | 3 |
| D.B.N. | 10 |
| S.M.I. | 5 |
| **Jumlah** | **37** |

Lima penerima D.M.I. dalam data permulaan:

- Haji Abdul Rahman bin Ismail (`court_bendahara`)
- Mohd Faizal bin Mohd Noor (`court_keeper`)
- Amirul Hakim bin Mahmud (`pm`)
- Khairuddin bin Osman (`m_home`)
- Ahmad Syukri bin Latif (`speaker_rakyat`)

Kesemua lima rekod kini memaparkan Dato' Seri. Rekod bagi penerima wanita menggunakan Datin Seri.

## Awalan nama tanpa rekod anugerah

Tujuh awalan gelaran legasi yang tidak disokong oleh rekod anugerah dalam pangkalan data permulaan telah dikeluarkan daripada medan nama, tanpa mencipta rekod kurniaan:

- `amb_singapore` — Nor Syafiqah
- `amb_japan` — Amina
- `senator_01` — Abdul Wahid
- `senator_02` — Salmah
- `senator_08` — Noraini
- `senator_21` — Azmi
- `senator_25` — Hasnah

Dua rekod anugerah sedia ada yang tidak sepadan dengan gelaran pada profil diselaraskan:

- `court_protocol` — penerima D.S.I.; paparan menjadi Datin.
- `speaker_negara` — penerima S.M.I.; paparan menjadi Tun.

Jumlah 9 pembetulan migrasi ini direkodkan dalam **Arkib dan Kronologi / log audit sahaja**. Tiada entri “Profil individu dikemas kini” dimasukkan ke Warta Negara.

## Had bukti dan tindakan pemilik

Tarikh, nombor warta, nombor surat cara kurniaan dan petikan asal yang tidak wujud dalam data sumber tidak direka. Rekod sedemikian ditandakan “Perlu pengesahan sumber”. Audit automatik bagi data permulaan selepas normalisasi melaporkan **0 ketidakselarasan dalaman**; ini bermaksud medan profil sepadan dengan rekod dalam pangkalan data aplikasi, bukan bahawa bukti sejarah luaran telah disahkan.

Apabila aplikasi 4.4 disambungkan kepada akaun Supabase sebenar, snapshot akaun itu akan dinormalisasi semasa migrasi/kemas kini. Semak laporan audit pada peranti yang telah melog masuk dan buat sandaran sebelum memilih untuk menggantikan snapshot awan.
