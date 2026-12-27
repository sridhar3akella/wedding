# Connecting the Our_Wedding sheet

The live sheet is **Our_Wedding** (id `1O6i5mAfpU-Z6aaVeEyV0FMGkX1xOXM8l0J9_u3_R84A`, the original link), with its contents replaced
via File → Import → Replace spreadsheet by the website-first rebuild (`backend/build_sheet.py`). Version history keeps the old planner.

1. In the new Our_Wedding: **Extensions → Apps Script**, replace `Code.gs` with `backend/Code.gs`, save.
2. Run **setup** once (it checks the tabs and asks for permissions).
3. **Project Settings → Script properties**: `ADMIN_KEY` = the creator passphrase.
4. **Deploy → New deployment → Web app**, Execute as **Me**, access **Anyone**. Send the `/exec` URL.

Code changes later: replace `Code.gs`, save, then **Deploy → Manage deployments → pencil → New version → Deploy** (same URL).
Optional (2026-12-27): running **setup** again adds "Sat Evening" on Manasa's tab, so her guests' Puja and Sangeet can be picked apart. Nothing else needs it.
