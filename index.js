"use strict";
const electron = require("electron");
let curSym = "¤";
const cur = (s) => curSym === "¤" ? s : s.split("¤").join(curSym);
const withCur = (job) => {
  const j = job;
  return {
    ...j,
    ...typeof j.html === "string" ? { html: cur(j.html) } : {},
    ...Array.isArray(j.text) ? { text: j.text.map((l) => cur(String(l))) } : {},
    ...typeof j.title === "string" ? { title: cur(j.title) } : {}
  };
};
const listen = (channel, cb) => {
  const fn = (_e, payload) => cb(payload);
  electron.ipcRenderer.on(channel, fn);
  return () => electron.ipcRenderer.removeListener(channel, fn);
};
const nexa = {
  app: {
    info: () => electron.ipcRenderer.invoke("app:info"),
    setCurrency: (sym) => {
      curSym = String(sym ?? "").trim() || "¤";
    },
    /** After the window was reloaded from a crash, once: why and when. */
    recovered: () => electron.ipcRenderer.invoke("app:recovered")
  },
  /** Settings → «حدّث من ملف» (main/update): main picks the installer in its own dialog, then runs it. */
  update: {
    info: () => electron.ipcRenderer.invoke("update:info"),
    pick: () => electron.ipcRenderer.invoke("update:pick"),
    install: () => electron.ipcRenderer.invoke("update:install")
  },
  /** This PC's licence (main/licensing): where it stands, and a code pasted in. */
  licence: {
    status: () => electron.ipcRenderer.invoke("licence:status"),
    activate: (code) => electron.ipcRenderer.invoke("licence:activate", code),
    /** A passcode reset NEXA issues (main/pinReset), for when nobody can sign in: this PC's request code and six fresh
     *  digits to send, kept until `until` (epoch ms, seven days) — a new request voids the one before. */
    resetRequest: () => electron.ipcRenderer.invoke("licence:resetRequest"),
    /** The code NEXA sent back for it: ok once, and the request goes with it — set the passcode at once, never later.
     *  `used`: the codes the pharmacy's records say were taken (pinResets) — refused with the request kept. */
    resetCheck: (code, used = []) => electron.ipcRenderer.invoke("licence:resetCheck", code, used)
  },
  printer: {
    print: (job) => electron.ipcRenderer.invoke("printer:print", withCur(job)),
    /** A role's printer as it stands (the receipt printer when none is named). */
    status: (role) => electron.ipcRenderer.invoke("printer:status", role),
    /** The printers installed on this machine — USB or network. */
    list: () => electron.ipcRenderer.invoke("printer:list"),
    /** Settings → الأجهزة: which printer each role uses — checked and kept by main. */
    config: () => electron.ipcRenderer.invoke("printer:config"),
    configure: (cfg) => electron.ipcRenderer.invoke("printer:configure", cfg),
    /** A short test sheet on a role's printer. */
    test: (role) => electron.ipcRenderer.invoke("printer:test", role)
  },
  drawer: {
    /** Open the cash drawer. The till's kicks (no argument) follow this PC's
     *  choice in Settings → الأجهزة; 'test', the button there, opens it anyway. */
    kick: (why) => electron.ipcRenderer.invoke("drawer:kick", why)
  },
  pdf: {
    save: (job) => electron.ipcRenderer.invoke("pdf:save", withCur(job)),
    /** Keep a copy without asking — Documents/NEXA/Invoices/<name>.pdf (the
     *  demo's apart, in «Demo invoices»), never over another copy. */
    archive: (job) => electron.ipcRenderer.invoke("pdf:archive", withCur(job))
  },
  file: {
    /** CSV or Excel bytes, saved where the user picks. */
    save: (job) => electron.ipcRenderer.invoke("file:save", job)
  },
  /** Saving (Phase 4): what was saved, and what changed since — see main/saved.ts. */
  store: {
    /** `full`: the history before the cutoff too (renderer lib/history). */
    load: (o) => electron.ipcRenderer.invoke("store:load", o),
    /** Whether the load to come copies the file or changes its shape first — the opening screen says so before it;
     *  'check': it reads the file whole first, after a run that did not close it (main/openGate). */
    ahead: () => electron.ipcRenderer.invoke("store:ahead"),
    /** The opening screen's «تابع بما في الملف»: a file older than what this PC last wrote, or gone, taken as it stands. */
    accept: () => electron.ipcRenderer.invoke("store:accept"),
    /** The bytes free on the disk that holds the data, and what the file takes (shell/SaveStrip warns when it runs low). */
    space: () => electron.ipcRenderer.invoke("store:space"),
    /** The history left on disk (main/store): a period of a history field, rows by id, or what a fixed finder picks. */
    range: (field, from, to) => electron.ipcRenderer.invoke("store:range", field, from, to),
    ids: (field, ids) => electron.ipcRenderer.invoke("store:ids", field, ids),
    find: (finder, before, value) => electron.ipcRenderer.invoke("store:find", finder, before, value),
    write: (batch) => electron.ipcRenderer.invoke("store:write", batch),
    /** Answers once the disk has it — for a sale, a return, a payment, a day close. */
    writeSync: (batch) => electron.ipcRenderer.sendSync("store:writeSync", batch),
    /** Tamper evidence (main/chain): check the records against their chain — in a worker, the result kept in the file — and where the chain stands. */
    chainCheck: () => electron.ipcRenderer.invoke("store:chainCheck"),
    chainStatus: () => electron.ipcRenderer.invoke("store:chainStatus"),
    /** A write that landed on the pharmacy's main PC from another of its PCs (main/net): the batch as written, to lay over the store. */
    onChange: (cb) => listen("store:changed", cb)
  },
  /** Several PCs (main/net): what this PC is, making it a full PC, joining as one, leaving. */
  net: {
    status: () => electron.ipcRenderer.invoke("net:status"),
    /** Make this PC a full one, serving (on) — or no longer one of the network (off): `data` says what becomes of the data here (kept; this PC's own file from before it joined back; wiped). `port`: 48731 unless given. */
    serve: (on, port, data) => electron.ipcRenderer.invoke("net:serve", on, port, data),
    /** A fresh pairing code, «XXXXXX-XXXXXX» — six secret digits and six that check this PC's certificate (main/netCert) — good until `until` (epoch ms); a full PC only. */
    pairCode: () => electron.ipcRenderer.invoke("net:pairCode"),
    /** Join the pharmacy as a full PC: another full PC's address and the code its card shows (as typed: twelve digits, Arabic ones, spaces and dashes forgiven) — the data comes whole, the page reloads after. */
    joinFull: (o) => electron.ipcRenderer.invoke("net:joinFull", o),
    /** Take another full PC off the list (stolen, gone for good): every full PC drops it as the list lands. */
    removePeer: (pc) => electron.ipcRenderer.invoke("net:removePeer", pc),
    /** The rows other full PCs' writes gave way on here, the last 50 — for the audit log. */
    conflicts: () => electron.ipcRenderer.invoke("net:conflicts"),
    /** Pull the other full PCs' writes now. */
    syncNow: () => electron.ipcRenderer.invoke("net:syncNow"),
    /** The full PCs that answer on the network (main/discover) — the join dialog offers them instead of an address typed. */
    discover: () => electron.ipcRenderer.invoke("net:discover"),
    /** Windows's firewall and this PC (main/firewall): where NEXA stands; `fresh` asks Windows again. */
    firewall: (fresh) => electron.ipcRenderer.invoke("net:firewall", fresh),
    /** Let NEXA in through Windows's firewall — asks for the right once (UAC), then reads where it stands again. */
    allowFirewall: () => electron.ipcRenderer.invoke("net:allowFirewall"),
    /** The phones linked to the pharmacy (main/net): each one's number and name, when it last came to this PC, whether it said it
     *  holds writes this PC has not been handed yet, and — for one taken off the list — when and how. */
    phones: () => electron.ipcRenderer.invoke("net:phones"),
    /** Take a phone off the list — `lost`: at once, its unsent sales given up; else it hands them over when it next comes, then lets go of the data. */
    removePhone: (pc, lost) => electron.ipcRenderer.invoke("net:removePhone", pc, lost),
    /** The phone app this build carries for the linked phones to update from over the shop's Wi-Fi (main/phoneApp): its version, or null — none in this build. */
    phoneApp: () => electron.ipcRenderer.invoke("net:phoneApp"),
    /** Another full PC's link as it changes: reached or not, when its writes were last taken, why not. */
    onPeer: (cb) => listen("net:peer", cb),
    /** Rows another full PC's write gave way on here, as they are found. */
    onConflicts: (cb) => listen("net:conflicts", cb)
  },
  /** Attached files, kept in the database's own table: put one, by its data: URL; read one back to show it. */
  files: {
    put: (url) => electron.ipcRenderer.invoke("files:put", url),
    get: (ref) => electron.ipcRenderer.invoke("files:get", ref)
  },
  backup: {
    /** `cfg`: Settings → النسخ والتدقيق — the destinations and how many copies each keeps. */
    run: (cfg) => electron.ipcRenderer.invoke("backup:run", cfg),
    list: () => electron.ipcRenderer.invoke("backup:list"),
    verify: (name) => electron.ipcRenderer.invoke("backup:verify", name),
    /** Put a copy in the database's place — the database as it stands is copied first.
     *  `code`: an encrypted copy's recovery code, when this PC's key does not open it (`locked` in the answer asks for it). */
    restore: (name, code) => electron.ipcRenderer.invoke("backup:restore", name, code),
    /** A copy kept elsewhere — a USB drive, a share — picked and brought into the backups folder, where the list shows it;
     *  its name there. A pick given up answers no, with no note. `from`: a path, for the tests. */
    /** «تنزيل»: a copy put in a folder the pharmacist picks (its dialog). A pick given up answers no, with no note. `to`: a folder, for the tests. */
    download: (name, to) => electron.ipcRenderer.invoke("backup:export", name, to),
    bring: (from) => electron.ipcRenderer.invoke("backup:import", from)
  },
  /** The database's encryption (main/crypto): the switch, the recovery code, a locked file opened with it. */
  crypto: {
    /** `wrap`: how this PC keeps the recovery code — by the OS, in plain form, or ('none') in memory for this run only. */
    status: () => electron.ipcRenderer.invoke("crypto:status"),
    /** A new recovery code, to show before the switch. */
    newCode: () => electron.ipcRenderer.invoke("crypto:newCode"),
    /** Encrypt the file under this code — saving stopped first; the page reloads after. */
    on: (code) => electron.ipcRenderer.invoke("crypto:on", code),
    off: () => electron.ipcRenderer.invoke("crypto:off"),
    /** A locked file's code, from the load-failed screen; kept here once it opens the file. */
    unlock: (code) => electron.ipcRenderer.invoke("crypto:unlock", code),
    reveal: () => electron.ipcRenderer.invoke("crypto:reveal"),
    pickKeyFile: () => electron.ipcRenderer.invoke("crypto:pickKeyFile"),
    saveKeyFile: (o) => electron.ipcRenderer.invoke("crypto:saveKeyFile", o),
    /** The copies not yet encrypted, where Settings sends them; and their deletion. */
    plainCopies: (cfg) => electron.ipcRenderer.invoke("crypto:plainCopies", cfg),
    deletePlainCopies: (cfg) => electron.ipcRenderer.invoke("crypto:deletePlainCopies", cfg)
  }
};
electron.contextBridge.exposeInMainWorld("nexa", nexa);
