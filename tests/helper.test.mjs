// Tests for the PowerShell helper inside index.html (the <script id="helper"> block).
// It runs for real, in a temporary folder, with small stand-in programs named uxplay-windows.exe.
import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdtempSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { block } from "./load.mjs";

const dir = mkdtempSync(join(tmpdir(), "ipb-test-"));
const helper = join(dir, "bridge.ps1");
before(() => writeFileSync(helper, "\ufeff" + block("helper")));
after(() => rmSync(dir, { recursive: true, force: true }));

function run(action, input = {}) {
  return new Promise((resolve, reject) => {
    const p = spawn("powershell.exe", ["-NoProfile", "-ExecutionPolicy", "Bypass", "-File", helper, "-Action", action]);
    let out = "", err = "";
    p.stdout.on("data", (d) => (out += d)); p.stderr.on("data", (d) => (err += d));
    p.on("close", () => {
      const m = out.match(/IPB:([A-Za-z0-9+/=]+)/);
      if (!m) return reject(new Error(`no answer. stdout=${out} stderr=${err}`));
      resolve(JSON.parse(Buffer.from(m[1], "base64").toString("utf8")));
    });
    p.stdin.end(Buffer.from(JSON.stringify(input)).toString("base64"));
  });
}

test("probe reports the receiver, Bonjour, network and winget without changing anything", async () => {
  const r = await run("probe", { customPath: "" });
  assert.equal(r.ok, true, r.error);
  for (const k of ["exe", "bonjour", "networks", "running", "winget", "host"]) assert.ok(k in r, `missing ${k}`);
  for (const k of ["exe", "bonjour", "args"]) assert.ok(r[k] === null || typeof r[k] === "string", `${k} should be text or null, got ${JSON.stringify(r[k])}`);
  assert.ok(Array.isArray(r.networks) && Array.isArray(r.running));
});

test("probe accepts a receiver kept in another folder, only if it is the right program", async () => {
  const right = join(dir, "uxplay-windows.exe"), wrong = join(dir, "other.exe");
  writeFileSync(right, ""); writeFileSync(wrong, "");
  const [a, b] = await Promise.all([run("probe", { customPath: right }), run("probe", { customPath: wrong })]);
  assert.equal(a.exe, right);
  assert.notEqual(b.exe, wrong);
});

test("the helper only checks the PC and casts: there is no email or password action", async () => {
  for (const action of ["account", "save-account", "forget-account", "send", "anything-else"]) {
    const r = await run(action, { subject: "x", host: "localhost", port: 1, user: "a", to: "b" });
    assert.equal(r.ok, false);
    assert.match(r.error, /^Unknown action/);
  }
});

// Opens one plain window off screen, the way a video window opens, and exits 10 if it is visible or 20 if Windows hid it.
const WINDOW_APP = `using System;using System.Runtime.InteropServices;class P{
[DllImport("user32",CharSet=CharSet.Unicode)]static extern IntPtr CreateWindowEx(int x,string c,string n,int s,int l,int t,int w,int h,IntPtr p,IntPtr m,IntPtr i,IntPtr o);
[DllImport("user32")]static extern bool ShowWindow(IntPtr h,int c);[DllImport("user32")]static extern bool IsWindowVisible(IntPtr h);
static int Main(){var h=CreateWindowEx(0,"Static","t",0xCF0000,-4000,-4000,50,50,IntPtr.Zero,IntPtr.Zero,IntPtr.Zero,IntPtr.Zero);ShowWindow(h,5);System.Threading.Thread.Sleep(300);return IsWindowVisible(h)?10:20;}}`;

test("cast starts the receiver with a visible window even when this app starts programs hidden, and passes on its exit code", async () => {
  const d3 = mkdtempSync(join(tmpdir(), "ipb-test3-"));
  try {
    const exe = join(d3, "uxplay-windows.exe");
    writeFileSync(join(d3, "w.cs"), WINDOW_APP);
    const wait = (p) => new Promise((r) => { let out = ""; p.stdout?.on("data", (d) => (out += d)); p.on("close", (code) => r({ code, out })); });
    const built = await wait(spawn("C:/Windows/Microsoft.NET/Framework64/v4.0.30319/csc.exe", ["/nologo", "/target:winexe", "/out:" + exe, join(d3, "w.cs")]));
    assert.equal(built.code, 0, built.out);
    assert.equal((await wait(spawn(exe, [], { windowsHide: true }))).code, 20, "a hidden start hides the first window, which is the risk");
    const cast = (path) => {
      const p = spawn("powershell.exe", ["-NoProfile", "-ExecutionPolicy", "Bypass", "-File", helper, "-Action", "cast"], { windowsHide: true });
      p.stdin.end(Buffer.from(JSON.stringify({ exe: path })).toString("base64"));
      return wait(p);
    };
    const r = await cast(exe);
    assert.equal(r.code, 10, r.out);
    const said = JSON.parse(Buffer.from(r.out.match(/IPB:(\S+)/)[1], "base64").toString());
    assert.ok(said.ok && said.pid > 0);
    const other = await cast("C:/Windows/System32/where.exe");
    assert.match(Buffer.from(other.out.match(/IPB:(\S+)/)[1], "base64").toString(), /not the receiver/i);
  } finally { rmSync(d3, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); }
});

// Acts like the receiver's video part: finds the pipe in the options file named by UXPLAYRC, and writes one message per frame.
const VIDEO_APP = `using System;using System.IO;using System.IO.Pipes;using System.Text.RegularExpressions;class P{
static void Send(string n,params byte[][] m){using(var p=new NamedPipeClientStream(".",n,PipeDirection.Out)){p.Connect(3000);foreach(var x in m)p.Write(x,0,x.Length);p.WaitForPipeDrain();}}
static int Main(){var f=Environment.GetEnvironmentVariable("UXPLAYRC");if(f==null)return 29;var rc=File.ReadAllText(f).Replace((char)34,'|');var n=Regex.Match(rc,"location=//./pipe/([a-z0-9-]+) ").Groups[1].Value;
if(!rc.StartsWith("vd |filesink ")||!rc.Contains(" appsrc|")||!rc.Contains("vs |fakesink "))return 30;
var big=new byte[2500000];for(int i=0;i<big.Length;i++)big[i]=(byte)(i%251);
Send(n,new byte[]{1,2,3},big);Send(n,new byte[]{4,5});return 11;}}`;

test("cast passes each video frame on whole, and is ready again at once when the phone reconnects", async () => {
  const d4 = mkdtempSync(join(tmpdir(), "ipb-test4-"));
  try {
    const exe = join(d4, "uxplay-windows.exe"), wait = (p) => new Promise((r) => { let out = ""; p.stdout?.on("data", (d) => (out += d)); p.on("close", (code) => r({ code, out })); });
    writeFileSync(join(d4, "v.cs"), VIDEO_APP);
    const built = await wait(spawn("C:/Windows/Microsoft.NET/Framework64/v4.0.30319/csc.exe", ["/nologo", "/target:winexe", "/r:System.Core.dll", "/out:" + exe, join(d4, "v.cs")]));
    assert.equal(built.code, 0, built.out);
    const p = spawn("powershell.exe", ["-NoProfile", "-ExecutionPolicy", "Bypass", "-File", helper, "-Action", "cast"], { windowsHide: true });
    p.stdin.end(Buffer.from(JSON.stringify({ exe })).toString("base64"));
    const r = await wait(p), seen = r.out.split(/\r?\n/).filter((l) => l.startsWith("IPV:")).map((l) => l.slice(4));
    assert.equal(r.code, 11, r.out.slice(0, 500));
    assert.deepEqual(seen.map((l) => (/^[+-]$/.test(l) ? l : Buffer.from(l, "base64").length)), ["+", 3, 2500000, "-", "+", 2, "-"]);
    const big = Buffer.from(seen[2], "base64"); assert.ok(big.every((x, i) => x === i % 251), "the bytes arrive unchanged");
  } finally { rmSync(d4, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); }
});
