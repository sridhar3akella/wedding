# Connecting the Google Sheet (one time, about 5 minutes)

Do this once for staging, and once more for the live Sheet when the site moves to its own domain.

1. Open the Sheet **Manasa & Sridhar · Guests & RSVPs (staging)** in Google Drive.
2. **Extensions → Apps Script.** A code editor opens.
3. Delete what's in `Code.gs`, then paste in everything from
   https://raw.githubusercontent.com/sridhar3akella/wedding/main/backend/Code.gs
   and press save (the disk icon, or Ctrl/Cmd + S).
4. In the function menu at the top choose **setup**, press **Run**, and allow the permissions Google asks for
   (Advanced → "Go to project" if it warns, since it's your own script). This creates the Guests and RSVPs tabs.
5. **Project Settings** (gear, left) → **Script properties** → **Add script property**:
   - Property: `ADMIN_KEY`
   - Value: the passphrase you and Manasa will use on the creator page. Make it a phrase, not a word.
   Save.
6. **Deploy → New deployment** → gear next to "Select type" → **Web app**:
   - Execute as: **Me**
   - Who has access: **Anyone** (guests can RSVP without a Google login; they can only ever reach their own invite)
   Press **Deploy**, then copy the **Web app URL** (it ends in `/exec`).
7. Send that URL to Claude. It goes into `js/config.js` as the staging backend.

To share RSVPs with Manasa, share the Sheet with her as an Editor.

If `Code.gs` ever changes: paste the new version, then **Deploy → Manage deployments → edit (pencil) → Version: New version → Deploy**.
The URL stays the same.
