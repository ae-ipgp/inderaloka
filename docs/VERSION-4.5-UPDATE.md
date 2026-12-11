# Inderaloka Digital State 4.5 — Update Guide

## Formal style audit
Open **Direktori → Daftar Individu Negara → Audit gaya rasmi**. The audit identifies likely inconsistencies; open an individual profile and select the correct formal style. The name display is generated from the profile's style, gender, recorded personal honourific and post-nominal.

Rules implemented:
- **Yang Berhormat** remains unchanged whether or not the person holds an honour. Without a personal honourific, the name is prefixed with **Tuan** or **Puan**.
- **Yang Berusaha** becomes **Yang Berbahagia** when the person has a qualifying honour, or **Yang Amat Berbahagia** for Tun/Tan Sri-level personal honours. Without an honour, use **Tuan/Puan**.
- **Yang Berbahagia** or **Yang Amat Berbahagia** without a qualifying honour is not displayed for ordinary non-royal individuals; the output falls back to Tuan/Puan.
- Royal and other office-specific styles such as **Duli Yang Teramat Mulia**, **Yang Amat Berhormat**, **Yang Amat Arif**, **Tuan Yang Terutama** and **Yang Dihormati** are retained.
- The Chief of Police display is **Yang Dihormati Inspektor Jeneral Dato’ [Nama]**. The office is **Ketua Polis Negara**.
- The defence chief office is **Panglima Angkatan Tentera**.

The formatter is a display rule, not a substitute for a verified instrument of conferment. Check the official award register before confirming a personal honour.

## Simulation date and time
Date and time are shown side by side. The clock uses Malay 12-hour wording, for example `1.00 tengah hari`, `2.30 petang`, `12.00 tengah malam` and `11.00 pagi`.

## Gazette and archive
Profile edits, simulation-time movement, configuration and system audit events are archived in **Arkib dan Kronologi**. They are excluded from **Warta Negara**. Gazette is reserved for government, royal, legislative and other official public instruments.

## Public administration and ministries
Directorate records are managed under **Pentadbiran Awam**. Select **Urus [kod kementerian]** to add multiple departments and their Director-General/department heads. Ministry profiles remain editable by an authorised administrator. The old `directorGeneralId` field remains for compatibility with previous saves.

## Economy and Treasury
The main navigation combines these subjects into **Ekonomi dan Perbendaharaan**. The page presents macroeconomic indicators alongside fiscal data, allocations and transactions.

## Deployment
Run `npm test`, then deploy as before:
```bash
npx vercel
npx vercel deploy --prod
```
The service-worker cache identifier has been advanced to 4.5.0 to prevent stale 4.4 assets from being reused.
