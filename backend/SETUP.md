# Connecting the planner sheet (one time, about 5 minutes)

The site uses the **Our_Wedding** planner sheet directly. Guests stay in **Guests - Sridhar** and **Guests - Manasa**.

What the script touches:
- It adds website columns to the right of **Notes** on both guest tabs: Invite Code, Invite Link, Name in Telugu / Hindi,
  Invite Language, & Family, Opened, Replied, Haldi, Puja, Sangeet, Wedding, Coming (pax), Maybe Because, Message To, Message,
  Wants to Help, Added By.
- It fills **RSVP**, **Invite Sent** and **Invite Mode** when guests reply or you mark an invite sent.
- When you edit a guest on the creator page, it updates **Adults** and the **Home Functions / Wedding Day 1 / Wedding Day 2** cells.
- It adds a **Website RSVPs** tab that logs every reply, including replies from the main link.
- It never deletes your columns or planner rows. Every other tab is left alone.

Events map like this: Home Functions → Haldi; Wedding Day 1 → Puja + Sangeet; Wedding Day 2 → Wedding.

1. In Our_Wedding: **File → Version history → Name current version** → "Before website". This gives you a one-click way back.
2. **Extensions → Apps Script**, replace `Code.gs` with `backend/Code.gs`, then save.
3. Choose **setup** in the function menu, press **Run**, and allow the permissions.
4. **Project Settings → Script properties → Add**: `ADMIN_KEY` = the creator passphrase (case-sensitive).
5. **Deploy → New deployment → Web app**. Set Execute as: **Me**, Who has access: **Anyone**. Copy the `/exec` URL.

If `Code.gs` changes later, go to **Deploy → Manage deployments → pencil → Version: New version → Deploy**. The URL stays the same.
