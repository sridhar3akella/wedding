# Connecting the Our_Wedding sheet

The live sheet is **Our_Wedding** (id `1j0ExkeyM1cXk_oT2f-qBz72dZEQdw7_1Fi0FFAvmV0A`). Its guest tabs are already laid out for the website.
The old planner (id `1O6i5mAfpU-Z6aaVeEyV0FMGkX1xOXM8l0J9_u3_R84A`) was left untouched as the backup.

1. In the new Our_Wedding: **Extensions → Apps Script**, replace `Code.gs` with `backend/Code.gs`, save.
2. Run **setup** once (it checks the tabs and asks for permissions).
3. **Project Settings → Script properties**: `ADMIN_KEY` = the creator passphrase.
4. **Deploy → New deployment → Web app**, Execute as **Me**, access **Anyone**. Send the `/exec` URL.

Code changes later: **Deploy → Manage deployments → pencil → New version → Deploy** (same URL).
