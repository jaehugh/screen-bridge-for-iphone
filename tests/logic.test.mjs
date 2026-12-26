// Tests for the plain logic inside index.html (the <script id="logic"> block).
import test from "node:test";
import assert from "node:assert/strict";
import { loadLogic } from "./load.mjs";

const IPB = loadLogic();

const NETSTAT = `
Active Connections

  Proto  Local Address          Foreign Address        State           PID
  TCP    0.0.0.0:7000           0.0.0.0:0              LISTENING       4242
  TCP    0.0.0.0:135            0.0.0.0:0              LISTENING       999
  TCP    [::]:7000              [::]:0                 LISTENING       4242
  TCP    127.0.0.1:50111        127.0.0.1:5354         ESTABLISHED     4242
  TCP    192.168.1.5:7000       192.168.1.23:51822     ESTABLISHED     4242
  TCP    192.168.1.5:7001       192.168.1.23:51823     ESTABLISHED     4242
  TCP    192.168.1.5:7000       192.168.1.77:51000     CLOSE_WAIT      4242
  TCP    192.168.1.5:443        8.8.8.8:443            ESTABLISHED     42
`;

test("netstat: finds the receiver's ports and the phone, ignores Bonjour and other programs", () => {
  assert.deepEqual(IPB.parseNetstat(NETSTAT, 4242), { ports: [7000], clients: ["192.168.1.23"] });
  assert.deepEqual(IPB.parseNetstat(NETSTAT, 1), { ports: [], clients: [] });
});

test("netstat: works where Windows translates the state names, and with IPv6 phones", () => {
  const de = `
  TCP    0.0.0.0:7000           0.0.0.0:0              ABHÖREN         4242
  TCP    [fe80::1%5]:7000       [fe80::abcd%5]:51000   HERGESTELLT     4242
  TCP    [::1]:7000             [::1]:51000            HERGESTELLT     4242`;
  assert.deepEqual(IPB.parseNetstat(de, 4242), { ports: [7000], clients: ["fe80::abcd%5"] });
});

test("the name to pick on the iPhone comes from the receiver's own settings", () => {
  assert.equal(IPB.receiverName("-n uxplay-windows -nh", "MYPC"), "uxplay-windows");
  assert.equal(IPB.receiverName("-n Studio", "MYPC"), "Studio@MYPC");
  assert.equal(IPB.receiverName("", "MYPC"), "UxPlay@MYPC");
  assert.equal(IPB.receiverName(null, "MYPC"), "uxplay-windows");
});

test("cast state covers every step from missing to connected", () => {
  const ok = { exe: "C:\\x\\uxplay-windows.exe", bonjour: "Running" };
  const none = { ports: [], clients: [] };
  const s = (probe, run, net, age = 0) => IPB.castState({ probe, running: run, net, ageMs: age }).key;
  assert.equal(s({ exe: null, bonjour: null }, false, none), "missing");
  assert.equal(s({ ...ok, bonjour: null }, false, none), "no-bonjour");
  assert.equal(s({ ...ok, bonjour: "Stopped" }, false, none), "bonjour-stopped");
  assert.equal(s(ok, false, none), "ready");
  assert.equal(s(ok, true, none, 1000), "starting");
  assert.equal(s(ok, true, none, 60000), "stuck");
  assert.equal(s(ok, true, { ports: [7000], clients: [] }), "waiting");
  assert.equal(s(ok, true, { ports: [7000], clients: ["1.2.3.4"] }), "linked");
  const live = IPB.castState({ probe: ok, running: true, live: true, net: none, ageMs: 9e5 });
  assert.equal(live.key, "connected");
  assert.match(live.text, /any screen recorder/i);
  assert.equal(IPB.castState({ probe: ok, running: true, outside: true, net: { ports: [7000], clients: [] }, ageMs: 0 }).key, "outside", "a receiver started elsewhere cannot show its picture here");
});

test("the right screen for each place the page can open", () => {
  assert.equal(IPB.screenFor({ hasFs: false, install: "available" }), "offer-install");
  assert.equal(IPB.screenFor({ hasFs: false, install: "installed" }), "offer-open");
  assert.equal(IPB.screenFor({ hasFs: false, install: "unavailable" }), "browser");
  assert.equal(IPB.screenFor({ hasFs: false, install: undefined }), "browser");
  assert.equal(IPB.screenFor({ hasFs: true, permission: "prompt" }), "ask");
  assert.equal(IPB.screenFor({ hasFs: true, permission: "denied" }), "denied");
  assert.equal(IPB.screenFor({ hasFs: true, permission: "unavailable" }), "own-copy");
  assert.equal(IPB.screenFor({ hasFs: true, permission: "granted" }), "app");
});

/* Live picture. Headers below were made by x264 and checked with ffmpeg's trace_headers. */
const bytes = (hex) => Uint8Array.from(hex.match(/../g), (x) => parseInt(x, 16));
const hex = (b) => [...b].map((x) => x.toString(16).padStart(2, "0")).join("");
const NAL = "00000001", SPS = "6764001facb20100113c44b80880000003008000001e078c1924", PPS = "68ebc3cb22c0", IDR = "65888400aa", P = "419a2400bb";

test("helper output is read line by line, however it is cut up", () => {
  const s = {};
  assert.deepEqual(IPB.lines(s, "IPB:ab"), []);
  assert.deepEqual(IPB.lines(s, "cd\r\nIPV:+\r\nIPV:AAA"), ["IPB:abcd", "IPV:+"]);
  assert.deepEqual(IPB.lines(s, "B\n"), ["IPV:AAAB"]);
});

test("a frame is a key frame only with its headers, and names its codec", () => {
  const s = {};
  const key = IPB.frame(s, bytes(NAL + SPS + NAL + PPS + NAL + IDR));
  assert.equal(key.key, true); assert.equal(key.codec, "avc1.64001f");
  assert.ok(hex(key.data).endsWith(PPS + NAL + IDR));
  const next = IPB.frame(s, bytes(NAL + P));
  assert.equal(next.key, false); assert.equal(hex(next.data), NAL + P);
});

test("headers that arrive on their own are held for the next frame", () => {
  const s = {};
  assert.equal(IPB.frame(s, bytes(NAL + SPS + NAL + PPS)), null);
  const key = IPB.frame(s, bytes(NAL + IDR));
  assert.equal(key.key, true); assert.equal(key.codec, "avc1.64001f");
  assert.ok(hex(key.data).endsWith(IDR));
});

test("nothing is shown before the first full picture, and junk is ignored", () => {
  assert.equal(IPB.frame({}, bytes(NAL + P)), null);
  assert.equal(IPB.frame({}, bytes("0102030405")), null);
  assert.equal(IPB.frame({}, new Uint8Array()), null);
});

test("a header without the no-delay mark gets it; one that has it, or is damaged, is left alone", () => {
  assert.equal(hex(IPB.noDelay(bytes(SPS))), SPS);
  assert.equal(hex(IPB.noDelay(bytes("6764"))), "6764");
  const bare = "6764001facb20100113c44b80880000003008000001e02", FIXED = "6764001facb20100113c44b80880000003008000001e06d0442324", fixed = IPB.noDelay(bytes(bare));
  assert.equal(hex(fixed), FIXED);
  assert.equal(hex(IPB.noDelay(fixed)), FIXED, "a second pass changes nothing");
  assert.equal(hex(IPB.noDelay(bytes("6764001facb20100113c44a8"))), "6764001facb20100113c44b00da0884648");
});
