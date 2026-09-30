/**
 * @OnlyCurrentDoc  Limits this script to the one Sheet it's bound to (not all your Sheets).
 */

/**
 * Pinpoint test sessions → Google Sheet (spec §13.3, architecture §12.5).
 *
 * The app's /api/log forwards each session here at the end of each block and
 * at the end of the test (D12). Each POST carries the WHOLE session so far, so
 * rows are upserted by key and nothing is counted twice.
 *
 *   Sessions  one row per session (participant + startedAt), updated in place;
 *             the raw JSON is split across columns (a cell holds 50,000 chars)
 *   Attempts  one row per finished task attempt (from each task_end event)
 *
 * SETUP (about 10 minutes, in your own Google account):
 *  1. sheets.new → name it "Pinpoint sessions".
 *  2. Extensions → Apps Script. Delete what's there, paste this whole file, Save.
 *  3. Deploy → New deployment → gear icon → Web app.
 *       Description: pinpoint log · Execute as: Me · Who has access: Anyone
 *     → Deploy → Authorize access (choose your account → Advanced →
 *       "Go to … (unsafe)" → Allow; it's your own script).
 *  4. Copy the Web app URL (ends in /exec) and send it to Claude. It goes into
 *     Vercel as LOG_WEBHOOK_URL (Production). Nothing else is needed.
 *  To test: open the URL in a browser; it should say "Pinpoint log is live".
 *  If you edit this script later: Deploy → Manage deployments → Edit → New version
 *  (the URL stays the same).
 */

var CHUNK = 45000;

function doGet() {
  return ContentService.createTextOutput("Pinpoint log is live");
}

function doPost(e) {
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    var s = JSON.parse(e.postData.contents);
    var meta = s.meta, events = s.events || [];
    var key = meta.participant + "|" + meta.startedAt;
    var book = SpreadsheetApp.getActiveSpreadsheet();

    // Sessions: upsert by key.
    var sessions = sheet_(book, "Sessions", ["key", "participant", "group", "startedAt", "lastReason", "receivedAt", "events", "complete", "appVersion", "json1", "json2", "json3", "json4"]);
    var json = JSON.stringify(s);
    var chunks = [];
    for (var i = 0; i < 4; i++) chunks.push(json.slice(i * CHUNK, (i + 1) * CHUNK));
    var complete = events.some(function (ev) { return ev.type === "session_end"; });
    var row = [key, meta.participant, meta.group, meta.startedAt, s.reason || "", new Date().toISOString(), events.length, complete, meta.appVersion].concat(chunks);
    upsert_(sessions, key, row);

    // Attempts: one row per task_end, keyed by session + position in the log.
    var attempts = sheet_(book, "Attempts", ["key", "participant", "startedAt", "block", "taskId", "condition", "version", "outcome", "timeMs", "resultScreens", "firstTargetRank", "firstScreenSuccess", "rankWithin24", "wrongPicks", "msToFirstResults", "firstQuery"]);
    var block = null, firstQuery = null, seenResults = false;
    events.forEach(function (ev, n) {
      if (ev.type === "task_start" || ev.type === "task_restarted") { firstQuery = null; seenResults = false; }
      if (ev.type === "task_start") block = ev.data.block;
      if (ev.type === "results_shown" && !seenResults) { firstQuery = ev.data.query; seenResults = true; }
      if (ev.type !== "task_end") return;
      var d = ev.data;
      var k = key + "|" + n;
      var rank = d.firstTargetRank;
      upsert_(attempts, k, [k, meta.participant, meta.startedAt, block, d.taskId, d.condition, d.condition === "B" ? "Pinpoint" : "Today's search", d.outcome, d.timeMs, d.resultScreens, rank === null ? "" : rank, d.firstScreenSuccess, rank !== null && rank <= 24, d.wrongPicks, d.msToFirstResults === null ? "" : d.msToFirstResults, firstQuery || ""]);
    });
    return ContentService.createTextOutput("ok");
  } finally {
    lock.releaseLock();
  }
}

function sheet_(book, name, header) {
  var sh = book.getSheetByName(name);
  if (!sh) {
    sh = book.insertSheet(name);
    sh.appendRow(header);
    sh.setFrozenRows(1);
  }
  return sh;
}

function upsert_(sh, key, row) {
  var last = sh.getLastRow();
  if (last > 1) {
    var keys = sh.getRange(2, 1, last - 1, 1).getValues();
    for (var i = 0; i < keys.length; i++) {
      if (keys[i][0] === key) {
        sh.getRange(i + 2, 1, 1, row.length).setValues([row]);
        return;
      }
    }
  }
  sh.appendRow(row);
}
