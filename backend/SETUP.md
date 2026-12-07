# Connecting the planner sheet (one time, about 5 minutes)

The site uses the **Our_Wedding** planner sheet directly. Guests stay in **Guests - Sridhar** and **Guests - Manasa**.

What setup does (once; running it again is harmless):
- Saves a hidden backup of each guest tab first ("Backup · Guests - Sridhar / Manasa").
- Removes the planner-only columns: Side (the tab decides it), Relation, City, Adults, Kids (folded into Total Pax), Invite Mode,
  Diet, Stay Needed, Pickup Needed, Gift / Shagun. Their old values stay in the backups.
- Website-first order: Name · Name in Telugu / Hindi · & Family · Invite Language · Group · Phone · Total Pax ·
  Engagement (hidden) · Home Functions · Wedding Day 1 · Wedding Day 2 · Invite Sent · Opened · RSVP · Replied · Coming (pax) ·
  Haldi · Puja · Sangeet · Wedding · Wants to Help · Message To · Message · Maybe Because · Invite Link · (Invite Code, Added By hidden) · Notes.
- Group, Total Pax, the four event columns, Invite Sent and RSVP keep their names, so Home, Events and both Dashboards keep working.
- Moves the guest tabs and a new "Website RSVPs" log up next to the dashboards.

Events map like this: Home Functions → Haldi; Wedding Day 1 → Puja + Sangeet; Wedding Day 2 → Wedding.

1. In Our_Wedding: **File → Version history → Name current version** → "Before website". This gives you a one-click way back.
2. **Extensions → Apps Script**, replace `Code.gs` with `backend/Code.gs`, then save.
3. Choose **setup** in the function menu, press **Run**, and allow the permissions.
4. **Project Settings → Script properties → Add**: `ADMIN_KEY` = the creator passphrase (case-sensitive).
5. **Deploy → New deployment → Web app**. Set Execute as: **Me**, Who has access: **Anyone**. Copy the `/exec` URL.

If `Code.gs` changes later, go to **Deploy → Manage deployments → pencil → Version: New version → Deploy**. The URL stays the same.
