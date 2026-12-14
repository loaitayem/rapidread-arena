"use strict";

// A small browser stand-in for the dependency-free Node checks. It builds the elements from the real
// index.html (so a renamed id or a missing control fails the checks), gives game.js a controllable clock,
// and lets a check dispatch keyboard, pointer, visibility and timer events without a real browser.
// It supports only the selectors game.js uses and throws on anything else.

const fs = require("node:fs");
const path = require("node:path");

const FRAME_MS = 16;
const START_TIME = 1000;

function camel(name) { return name.replace(/-([a-z])/g, (_, c) => c.toUpperCase()); }

class FakeElement {
  constructor(document, tag, attrs) {
    this.document = document;
    this.tagName = tag.toUpperCase();
    this.attrs = attrs;
    this.id = attrs.id || "";
    this.hidden = Object.hasOwn(attrs, "hidden");
    this.disabled = Object.hasOwn(attrs, "disabled");
    this.checked = Object.hasOwn(attrs, "checked");
    this.value = attrs.value || "";
    this.name = attrs.name || "";
    this.dataset = {};
    for (const [key, value] of Object.entries(attrs)) if (key.startsWith("data-")) this.dataset[camel(key.slice(5))] = value;
    this.textContent = "";
    this.listeners = {};
    const classes = new Set((attrs.class || "").split(/\s+/).filter(Boolean));
    this.classList = {
      add: (name) => classes.add(name),
      remove: (name) => classes.delete(name),
      contains: (name) => classes.has(name)
    };
  }
  addEventListener(type, listener) { (this.listeners[type] ||= []).push(listener); }
  dispatch(type, init = {}) {
    const event = { type, target: this, repeat: false, altKey: false, ctrlKey: false, metaKey: false, shiftKey: false, defaultPrevented: false, preventDefault() { this.defaultPrevented = true; }, ...init };
    for (const listener of this.listeners[type] || []) listener.call(this, event);
    return event;
  }
  canFocus() {
    const focusable = this.tagName === "BUTTON" || this.tagName === "INPUT" || Object.hasOwn(this.attrs, "tabindex");
    return focusable && !this.disabled && !this.hidden;
  }
  focus() { if (this.canFocus()) this.document.activeElement = this; }
  click() { if (!this.disabled) this.dispatch("click", { detail: 1 }); }
}

function parseElements(document, html) {
  const elements = [];
  const tag = /<([a-zA-Z][\w-]*)\b([^>]*)>/g;
  for (let match = tag.exec(html); match; match = tag.exec(html)) {
    const attrs = {};
    const attribute = /([\w-]+)(?:="([^"]*)")?/g;
    for (let a = attribute.exec(match[2]); a; a = attribute.exec(match[2])) attrs[a[1]] = a[2] === undefined ? "" : a[2];
    if (attrs.id || attrs["data-gate"] !== undefined || attrs.name === "pace") elements.push(new FakeElement(document, match[1], attrs));
  }
  return elements;
}

function createDocument(html) {
  const document = {
    hidden: false,
    activeElement: null,
    listeners: {},
    addEventListener(type, listener) { (this.listeners[type] ||= []).push(listener); },
    dispatch(type, init = {}) {
      const event = { type, repeat: false, altKey: false, ctrlKey: false, metaKey: false, shiftKey: false, defaultPrevented: false, preventDefault() { this.defaultPrevented = true; }, ...init };
      for (const listener of this.listeners[type] || []) listener.call(this, event);
      return event;
    }
  };
  document.elements = parseElements(document, html);
  const byId = (id) => document.elements.find((element) => element.id === id) || null;
  const gates = () => document.elements.filter((element) => element.dataset.gate !== undefined);
  const radios = () => document.elements.filter((element) => element.tagName === "INPUT" && element.name === "pace");
  document.getById = byId;
  document.querySelector = (selector) => {
    if (selector.startsWith("#")) return byId(selector.slice(1));
    if (selector === 'input[name="pace"]:checked') return radios().find((radio) => radio.checked) || null;
    if (selector === "[data-gate]") return gates()[0] || null;
    throw new Error(`fake browser does not support querySelector(${selector})`);
  };
  document.querySelectorAll = (selector) => {
    if (selector === "[data-gate]") return gates();
    if (selector === 'input[name="pace"]') return radios();
    throw new Error(`fake browser does not support querySelectorAll(${selector})`);
  };
  return document;
}

function createClock() {
  let now = START_TIME;
  let sequence = 0;
  const timers = new Map();
  let frames = new Map();
  let nextFrameAt = START_TIME + FRAME_MS;
  const clock = {
    now: () => now,
    setTimeout(fn, ms = 0) { const id = ++sequence; timers.set(id, { at: now + Math.max(0, ms), fn }); return id; },
    clearTimeout(id) { timers.delete(id); },
    requestAnimationFrame(fn) {
      const id = ++sequence;
      if (frames.size === 0 && nextFrameAt <= now) nextFrameAt = now + FRAME_MS;
      frames.set(id, fn);
      return id;
    },
    cancelAnimationFrame(id) { frames.delete(id); },
    pending: () => timers.size,
    advance(ms) {
      if (!Number.isFinite(ms) || ms < 0) throw new RangeError(`cannot advance the clock by ${ms}`);
      const target = now + ms;
      for (;;) {
        let next = target;
        for (const timer of timers.values()) next = Math.min(next, timer.at);
        if (frames.size > 0) next = Math.min(next, nextFrameAt);
        now = Math.max(now, next);
        const due = [...timers.entries()].filter(([, timer]) => timer.at <= now).sort((a, b) => a[1].at - b[1].at || a[0] - b[0]);
        for (const [id, timer] of due) { if (timers.has(id)) { timers.delete(id); timer.fn(); } }
        if (frames.size > 0 && now >= nextFrameAt) {
          const run = [...frames.entries()];
          frames = new Map();
          nextFrameAt = now + FRAME_MS;
          for (const [, fn] of run) fn(now);
        }
        if (now >= target && !(frames.size > 0 && nextFrameAt <= now) && ![...timers.values()].some((timer) => timer.at <= now)) break;
      }
    }
  };
  return clock;
}

function createStorage(options = {}) {
  const items = new Map();
  return {
    items,
    getItem(key) { if (options.throws) throw new Error("storage blocked"); return items.has(key) ? items.get(key) : null; },
    setItem(key, value) { if (options.throws) throw new Error("storage blocked"); items.set(key, String(value)); },
    removeItem(key) { if (options.throws) throw new Error("storage blocked"); items.delete(key); }
  };
}

// Loads a fresh copy of game.js against the real index.html. Call dispose() when done.
function loadGame({ root, protocol = "http:", storage = createStorage(), blockedStorageAccess = false, random = () => 0 }) {
  const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
  const document = createDocument(html);
  const clock = createClock();
  const window = {
    location: { protocol },
    setTimeout: clock.setTimeout,
    clearTimeout: clock.clearTimeout,
    requestAnimationFrame: clock.requestAnimationFrame,
    cancelAnimationFrame: clock.cancelAnimationFrame
  };
  if (blockedStorageAccess) Object.defineProperty(window, "localStorage", { get() { throw new Error("storage blocked"); } });
  else window.localStorage = storage;

  const saved = { document: globalThis.document, window: globalThis.window, performance: Object.getOwnPropertyDescriptor(globalThis, "performance"), random: Math.random };
  globalThis.document = document;
  globalThis.window = window;
  Object.defineProperty(globalThis, "performance", { value: { now: clock.now }, configurable: true, writable: true });
  Math.random = random;
  const gamePath = path.join(root, "game.js");
  delete require.cache[require.resolve(gamePath)];
  try { require(gamePath); }
  catch (error) { restore(); throw error; }

  function restore() {
    if (saved.document === undefined) delete globalThis.document; else globalThis.document = saved.document;
    if (saved.window === undefined) delete globalThis.window; else globalThis.window = saved.window;
    if (saved.performance) Object.defineProperty(globalThis, "performance", saved.performance);
    Math.random = saved.random;
    delete require.cache[require.resolve(gamePath)];
  }

  const $ = (id) => document.getById(id);
  const gateButton = (number) => document.elements.find((element) => element.dataset.gate === String(number));
  const env = {
    document, clock, storage, $, gateButton,
    dispose: restore,
    text: (id) => $(id).textContent,
    phase: () => $("phase-label").textContent,
    score: () => $("score-label").textContent,
    round: () => $("round-label").textContent,
    lit: () => { const gate = document.elements.find((element) => element.dataset.gate !== undefined && element.classList.contains("is-lit")); return gate ? Number(gate.dataset.gate) : 0; },
    start() { $("start-button").click(); },
    choosePace(value) { for (const radio of document.querySelectorAll('input[name="pace"]')) radio.checked = radio.value === value; },
    press(key, init = {}) { return document.dispatch("keydown", { key, ...init }); },
    clickGate(number) { gateButton(number).click(); },
    // Advance in small steps until the phase label reads the wanted text; returns the cues seen on the way.
    waitForPhase(label, limitMs = 20000) {
      const cues = [];
      let last = env.lit();
      if (last) cues.push(last);
      for (let spent = 0; env.phase() !== label; spent += 5) {
        if (spent > limitMs) throw new Error(`phase never became ${label}; it is ${env.phase()}`);
        clock.advance(5);
        const gate = env.lit();
        if (gate && gate !== last) cues.push(gate);
        last = gate;
      }
      return cues;
    }
  };
  return env;
}

module.exports = { loadGame, createStorage, FRAME_MS, START_TIME };
