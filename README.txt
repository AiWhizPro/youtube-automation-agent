NOIR TRACE — STORY-ONLY DASHBOARD + SERVER PATCH

This patch supersedes the earlier "noir-trace-story-only-server-fix.zip".
Apply THIS patch only; do not apply both ZIPs separately.

Files and destinations:
1) index.js -> D:\My Projects\youtube-automation-agent\index.js
2) dashboard\index.html -> D:\My Projects\youtube-automation-agent\dashboard\index.html

Changes:
- Server accepts Story only and rejects Tutorial, Explainer, List, and Review format requests.
- Generation forces Story regardless of legacy saved format defaults.
- Dashboard format dropdowns now show Story only in:
  * Create video
  * Autonomous operator default format
  * Channel setup default format
  * Add a content idea

Before applying:
- Stop the local app.
- Back up the two existing files.
- Extract the ZIP into the project root, preserving folder structure, and overwrite only these two files.
- Restart the app and hard-refresh the dashboard (Ctrl+F5).

No other project files are included or changed.
