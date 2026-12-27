/* Online saves for the website version.
   Everyone is backed up as a guest with no login. An optional email login carries the same game to other phones.
   The save in the browser always comes first, and the game never waits for any of this. */
import config from "./firebase-config.js";

const EVERY = config.emulators?.every || 30000;                  // look for new progress this often
const { Emma } = window, S = Emma.S, SYNC = "emma_sync_v1", SAID = "emma_said";
const $ = id => document.getElementById(id);
/* what counts as progress: a level that has just been opened doesn't, and neither does the sound switch */
const started = s => s.run && s.run.n === s.level && s.run.out?.length ? s.run : null;
const mark = s => JSON.stringify([s.level, s.coins, s.b, started(s)]);
const played = s => s.level > 1 || !!started(s);
const about = s => `Level ${s.level}, ${s.coins.toLocaleString()} coins`;
const WHY = {
  "auth/email-already-in-use": "That email already has a login. Tap Log in instead.",
  "auth/credential-already-in-use": "That email already has a login. Tap Log in instead.",
  "auth/invalid-credential": "That email and password don't match. Check them and try again.",
  "auth/wrong-password": "That email and password don't match. Check them and try again.",
  "auth/user-not-found": "That email and password don't match. Check them and try again.",
  "auth/invalid-email": "That doesn't look like an email address.",
  "auth/missing-email": "Type your email first.",
  "auth/missing-password": "Type a password too.",
  "auth/weak-password": "Use a password with at least 6 characters.",
  "auth/password-does-not-meet-requirements": "Use a longer password.",
  "auth/too-many-requests": "Too many tries. Wait a few minutes and try again.",
  "auth/network-request-failed": "No connection. Check your internet and try again.",
  "auth/operation-not-allowed": "Logins aren't turned on for this game yet.",
  "auth/configuration-not-found": "Logins aren't turned on for this game yet.",
  "auth/admin-restricted-operation": "Logins aren't turned on for this game yet.",
  "not-found": "Online saves aren't set up for this game yet.",
  "permission-denied": "Online saves aren't set up for this game yet.",
  unavailable: "Online saves can't be reached right now. Try again in a minute.",
};
const why = e => WHY[e.code] || `Something went wrong (${e.code || e.message}). Try again in a minute.`;

let cloud, me = null, fresh = Emma.fresh, last = null, lastLevel = S.level, lastTry = 0, fails = 0, wait = 0, queue = Promise.resolve(), working = false;
const base = () => { try { const b = JSON.parse(localStorage.getItem(SYNC)); return b?.uid === me?.uid ? b.mark : null; } catch { return null; } };
const synced = m => { last = m; try { localStorage.setItem(SYNC, JSON.stringify({ uid: me.uid, mark: m })); } catch { /* storage is blocked */ } };

/* swaps the whole game and restarts it. Saving is switched off first so the old game can't be written over the new one */
function swap(s, said) {
  Emma.freeze();
  if (s) localStorage.setItem(Emma.key, JSON.stringify(s)); else localStorage.removeItem(Emma.key);
  try { sessionStorage.setItem(SAID, said); } catch { /* no message then */ }
  location.reload(); return new Promise(() => {});                // nothing after this matters
}
async function push() { const m = mark(S); await cloud.saveGame(me.uid, JSON.stringify(S)); synced(m); }

/* compares this device with the online copy, and only asks when both have moved on */
async function check() {
  if (!me) { if (!played(S)) return; me = await cloud.guest(); }   // nobody gets an ID just for looking
  const raw = await cloud.loadGame(me.uid), far = raw && Emma.clean(JSON.parse(raw)), here = mark(S), was = fresh ? null : base();
  if (!far) await push();
  else {
    const there = mark(far);
    if (there === here) synced(here);
    else if (was === there) await push();
    else if (was === here || (was === null && !played(S))) { synced(there); await swap(far, "Your saved game is here!"); }
    else if (await ask(far) === "far") { synced(there); await swap(far, "Your saved game is here!"); }
    else await push();
  }
  fresh = false;
}
const sync = strict => queue = queue.catch(() => {}).then(async () => {
  if (!strict && Date.now() < wait) return; lastTry = Date.now();
  try { await check(); fails = wait = 0; }
  catch (e) {
    wait = Date.now() + Math.min(10 * 60000, EVERY * 2 ** ++fails); console.warn("Online saving will try again later:", e.code || e.message);
    if (strict) throw e;
  }
  finally { draw(); }
});

/* ---- screens ---- */
document.head.insertAdjacentHTML("beforeend", `<style>
.cloud #play{bottom:calc(var(--sb) + 62px)}
#acHome{position:absolute;left:50%;bottom:calc(var(--sb) + 10px);transform:translateX(-50%);max-width:92vw;min-height:44px;padding:4px 16px 0;border-radius:22px;background:#14181cd9;color:#fff;font-size:16px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
@media (max-height:620px){.cloud #play{bottom:calc(var(--sb) + 54px)}#acHome{bottom:calc(var(--sb) + 5px)}}
@media (min-aspect-ratio:1/1){.cloud #play{bottom:auto}#acHome{left:4vw;transform:none;bottom:auto;top:calc(16vh + min(37vw,460px)*.66 + 90px);max-width:min(37vw,460px)}}
dialog.sign{border:0;margin:auto;max-height:calc(100dvh - 24px);overflow:auto;color:#fff;text-align:left;touch-action:pan-y}dialog.sign::backdrop{background:#0e141ab8}
dialog.sign [hidden]{display:none!important}dialog.sign h2{font-size:29px;margin-bottom:8px}dialog.sign p{margin:0 0 12px;font-size:16px}
#dlgAccount form{display:grid;gap:11px}#dlgAccount label{display:grid;gap:4px;font-size:15px}
#dlgAccount input{font:700 17px/1.2 Overpass,Arial,sans-serif;color:var(--ink);min-height:48px;width:100%;padding:3px 13px 0;border:0;border-radius:10px;background:#fff;-webkit-user-select:text;user-select:text;touch-action:manipulation}
#dlgAccount input:focus-visible{outline:3px solid var(--warn);outline-offset:2px}
#dlgAccount .btn{margin-top:0;font-size:18px;min-height:50px}#acOutRow{margin-top:14px}#acSure{margin-top:14px}
#acMsg,#acMsg2{font-size:16px;line-height:1.3}#acMsg:empty,#acMsg2:empty{display:none}#acMsg2{margin-top:12px}.bad{background:#fff;color:#a8181f;border-radius:9px;padding:9px 12px 6px}
#acForgot,#acClose{min-height:44px;width:100%;color:#fff;text-decoration:underline;font-size:16px}#dlgAccount small{display:block;margin-top:8px;font-size:13px;line-height:1.35;font-weight:700}#acWho{overflow-wrap:anywhere}
#dlgKeep .btn{flex-direction:column;gap:0;font-size:20px;min-height:66px}#dlgKeep .btn span{font-size:16px;font-weight:700}
</style>`);
document.body.insertAdjacentHTML("beforeend", `
<dialog id="dlgAccount" class="sign card" aria-labelledby="acH"><h2 id="acH">Log in</h2>
  <form id="acForm" novalidate>
    <p id="acLead" style="margin:0">Keep your trucks on any phone. It's optional: without a login, your game still saves on this device.</p>
    <label>Email<input id="acEmail" type="email" name="email" autocomplete="username" inputmode="email" autocapitalize="none" spellcheck="false"></label>
    <label>Password<input id="acPass" type="password" name="password" autocomplete="current-password"></label>
    <div id="acMsg" role="status"></div>
    <div class="row"><button class="btn go" id="acLogin">Log in</button><button class="btn" type="button" id="acNew">Sign up</button></div>
    <button type="button" id="acForgot">I forgot my password</button>
  </form>
  <div id="acIn" hidden><p>Logged in as <b id="acWho"></b>. Log in with the same email on another phone and your game will be there.</p><p id="acState"></p>
    <div class="row" id="acOutRow"><button class="btn" id="acOut">Log out</button><button class="btn" id="acDel">Delete login</button></div>
    <form id="acSure" hidden><p id="acSureText" style="margin:0"></p><label id="acSureL">Your password<input id="acPass2" type="password" autocomplete="current-password"></label><div class="row"><button class="btn" type="button" id="acNo">Go back</button><button class="btn go" id="acYes"></button></div></form>
    <div id="acMsg2" role="status"></div></div>
  <button type="button" id="acClose">Close</button>
  <small>Your email and save are kept with Google Firebase, only so you can log in. Deleting your login removes both.</small>
</dialog>
<dialog id="dlgKeep" class="sign card" aria-labelledby="keepH"><h2 id="keepH">Which game do you want to keep?</h2><p>This device and your online save are different. The one you don't pick will be replaced.</p>
  <button class="btn" id="keepHere">This device<span></span></button><button class="btn" id="keepFar">Online save<span></span></button></dialog>`);

const label = () => me?.email ? "Your login" : "Log in to save on any phone";
function draw() {
  const who = me?.email || ""; if ($("acHome")) $("acHome").textContent = who ? `Logged in as ${who}` : label();
  $("acH").textContent = who ? "Your login" : "Log in"; $("acForm").hidden = !!who; $("acIn").hidden = !who; $("acWho").textContent = who;
  $("acState").textContent = fails ? "Online saving is having trouble and will try again soon. Your game is still saved on this device." : "Your game is saved online.";
}
const tell = (t, bad) => { for (const id of ["acMsg", "acMsg2"]) { $(id).textContent = t; $(id).className = bad ? "bad" : ""; } };
async function run(text, job) {                                    // one thing at a time, with its result shown
  if (working) return; working = true; tell(text);
  try { await job(); } catch (e) { tell(why(e), true); }
  working = false; draw();
}
function ask(far) {
  $("keepHere").lastElementChild.textContent = about(S); $("keepFar").lastElementChild.textContent = about(far);
  const go = Emma.hold(); $("dlgKeep").showModal();
  return new Promise(done => { const pick = v => () => { $("dlgKeep").close(); go(); done(v); }; $("keepHere").onclick = pick("here"); $("keepFar").onclick = pick("far"); });
}
$("dlgKeep").addEventListener("cancel", e => e.preventDefault());
const closeSure = () => { $("acSure").hidden = true; $("acOutRow").hidden = false; $("acPass2").value = ""; };
const open = () => { tell(""); closeSure(); draw(); $("dlgAccount").showModal(); };
$("acClose").onclick = () => $("dlgAccount").close();
$("dlgAccount").addEventListener("close", () => { $("acPass").value = ""; closeSure(); });

const typed = () => [$("acEmail").value.trim(), $("acPass").value];
async function enter(how, done) {
  const [email, pass] = typed();
  if (!email) throw { code: "auth/missing-email" }; if (!pass) throw { code: "auth/missing-password" };
  await queue.catch(() => {});                                     // let a save in progress finish as the old player
  me = await cloud[how](email, pass); $("acPass").value = ""; draw();
  try { await sync(true); tell(done); } catch (e) { tell(`You're logged in, but ${why(e).replace(/^./, c => c.toLowerCase())}`, true); }
}
$("acForm").onsubmit = e => { e.preventDefault(); run("Logging in…", () => enter("logIn", "You're logged in.")); };
$("acNew").onclick = () => run("Making your login…", () => enter("signUp", "All set. Your game is saved to this login."));
$("acForgot").onclick = () => run("Sending…", async () => { const [email] = typed(); if (!email) throw { code: "auth/missing-email" }; await cloud.resetPassword(email); tell("If that email has a login, a reset link is on its way. Check your spam folder too."); });

let sure = "";
const confirmThis = (kind, text, yes) => () => { sure = kind; tell(""); $("acSureText").textContent = text; $("acSureL").hidden = kind !== "del"; $("acYes").textContent = yes; $("acSure").hidden = false; $("acOutRow").hidden = true; };
$("acOut").onclick = confirmThis("out", "Your game gets saved online first. Then this device starts a new game until you log in again.", "Log out");
$("acDel").onclick = confirmThis("del", "This erases your login and online save for good. The game on this device stays.", "Delete");
$("acNo").onclick = () => { tell(""); closeSure(); };
$("acSure").onsubmit = e => {
  e.preventDefault();
  if (sure === "out") run("Saving first…", async () => { await sync(true); await cloud.logOut(); localStorage.removeItem(SYNC); await swap(null, "Logged out. Log in any time to get your game back."); });
  else run("Deleting…", async () => {
    const pass = $("acPass2").value; if (!pass) throw { code: "auth/missing-password" };
    await queue.catch(() => {}); await cloud.deleteAccount(pass); me = null; localStorage.removeItem(SYNC); last = null; closeSure(); tell("Your login and online save are gone. This device keeps its game.");
  });
};

async function start() {
  try { const t = sessionStorage.getItem(SAID); if (t) { sessionStorage.removeItem(SAID); Emma.say(t, 3200); } } catch { /* fine */ }
  cloud = await import("./firebase.bundle.js?v=1"); me = await cloud.ready();
  const b = document.createElement("button"); b.id = "acHome"; b.onclick = open; $("title").append(b); document.body.classList.add("cloud"); draw(); Emma.layout();
  Emma.account = open; Emma.accountLabel = label; sync();
  setInterval(() => { if (working || mark(S) === last) return; const up = S.level !== lastLevel; if (up || Date.now() - lastTry >= EVERY) { lastLevel = S.level; sync(); } }, Math.min(EVERY, 3000));
  document.addEventListener("visibilitychange", () => { if (!working && (!document.hidden || mark(S) !== last)) sync(); });   // coming back looks for play on another phone
}
if (config.apiKey && config.projectId && config.appId) start().catch(e => console.warn("Online saving is off:", e.code || e.message));
