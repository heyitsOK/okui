import { useState, useRef, useEffect } from "react";
import { createRoot } from "react-dom/client";
import {
  ArrowUpRight,
  ArrowLeft,
  Copy,
  Check,
  Search,
  Maximize,
  Minimize,
  SlidersHorizontal,
  RotateCcw,
  GripHorizontal,
  Link2,
  Minus,
  Sparkles,
  CodeXml,
  ChevronRight,
  Sun,
  Moon,
  Smartphone,
  Monitor,
} from "lucide-react";
import { Highlight, themes } from "prism-react-renderer";
import { Graphite } from "./registry/graphite";
import { SpotlightButton } from "./registry/spotlight-button";
import {
  catalog,
  readSettings,
  usage,
  type Settings,
  type Item,
} from "./controls";
import "./style.css";

const home = "/okui";
const slug = location.pathname.split("/")[2];
const selected = catalog.find((i) => i.name === slug);
const github = import.meta.env.VITE_OKUI_REPOSITORY;
function AgentMenu({ prompt }: { prompt: string }) {
  const [notice, message] = useState(
    "Paste the copied prompt into a new chat.",
  );
  return (
    <details
      className="agents"
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget))
          e.currentTarget.open = false;
      }}
    >
      <summary
        aria-label="Copy and open in an assistant"
        title="Copy and open in an assistant"
      >
        ⌄
      </summary>
      <div>
        <small role="status">{notice}</small>
        {Object.entries({
          Codex: "https://chatgpt.com/codex",
          Claude: "https://claude.ai/new",
        }).map(([name, url]) => (
          <button
            key={name}
            onClick={async () => {
              const tab = window.open("about:blank", "_blank");
              if (tab) tab.opener = null;
              try {
                await navigator.clipboard.writeText(prompt);
                if (tab) tab.location.replace(url);
                else message("Copied. Allow pop-ups to open " + name + ".");
              } catch {
                tab?.close();
                message("Copy failed. Allow clipboard access and try again.");
              }
            }}
          >
            Copy &amp; open {name} <ArrowUpRight />
          </button>
        ))}
      </div>
    </details>
  );
}
function Clipboard({ value, label }: { value: string; label: string }) {
  const [status, set] = useState("");
  return (
    <button
      className="tool"
      title={label}
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(value);
          set("Copied");
        } catch {
          set("Copy failed");
        }
        setTimeout(() => set(""), 1800);
      }}
    >
      {status === "Copied" ? (
        <Check />
      ) : label === "Share" ? (
        <Link2 />
      ) : label === "Copy for AI" ? (
        <Sparkles />
      ) : (
        <Copy />
      )}
      <span aria-live="polite">{status || label}</span>
    </button>
  );
}
function Snippet({ code }: { code: string }) {
  return (
    <div className="snippet">
      <Clipboard label="Copy" value={code} />
      <Highlight theme={themes.vsDark} code={code.trimEnd()} language="tsx">
        {({ tokens, getLineProps, getTokenProps }) => (
          <pre>
            <code>
              {tokens.map((line, i) => (
                <div key={i} {...getLineProps({ line })}>
                  {line.map((token, j) => (
                    <span key={j} {...getTokenProps({ token })} />
                  ))}
                </div>
              ))}
            </code>
          </pre>
        )}
      </Highlight>
    </div>
  );
}
function Gallery() {
  const [query, search] = useState(""),
    [category, filter] = useState("All");
  const visible = catalog.filter(
    (i) =>
      (category === "All" || i.categories.includes(category)) &&
      [i.title, i.description, ...i.categories]
        .join(" ")
        .toLowerCase()
        .includes(query.toLowerCase()),
  );
  return (
    <>
      <h1>Components</h1>
      <p>
        Open-source React components built with TypeScript and Tailwind CSS.
      </p>
      <div className="filters">
        <label>
          <Search />
          <input
            type="search"
            placeholder="Search components"
            aria-label="Search components"
            value={query}
            onChange={(e) => search(e.target.value)}
          />
        </label>
        <select
          aria-label="Category"
          value={category}
          onChange={(e) => filter(e.target.value)}
        >
          {["All", ...new Set(catalog.flatMap((i) => i.categories))].map(
            (c) => (
              <option key={c} value={c}>
                {c === "All" ? "All categories" : c}
              </option>
            ),
          )}
        </select>
      </div>
      <div className="collection">
        {visible.map((item) => (
          <article key={item.name}>
            <div
              className="sample"
              onClick={() => location.assign(home + "/" + item.name)}
            >
              {item.name === "graphite" ? (
                <>
                  <Graphite />
                  <strong>Graphite</strong>
                </>
              ) : (
                <SpotlightButton>Get started</SpotlightButton>
              )}
            </div>
            <a className="caption" href={home + "/" + item.name}>
              <div>
                <small>{item.categories[0]}</small>
                <h2>{item.title}</h2>
              </div>
              <ArrowUpRight />
            </a>
          </article>
        ))}
      </div>
      {!visible.length && <p>No matching components.</p>}
    </>
  );
}
function Playground({
  item,
  s,
  set,
}: {
  item: Item;
  s: Settings;
  set: (v: Settings) => void;
}) {
  const [open, toggle] = useState(true),
    [light, theme] = useState(false),
    [mobile, resize] = useState(false),
    [full, expand] = useState(false);
  const panel = useRef<HTMLDivElement>(null);
  const drag = useRef<{ x: number; y: number } | null>(null);
  function resetPosition() {
    panel.current?.removeAttribute("style");
  }
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        expand(false);
        resetPosition();
      }
    };
    window.addEventListener("keydown", key);
    window.addEventListener("resize", resetPosition);
    return () => {
      window.removeEventListener("keydown", key);
      window.removeEventListener("resize", resetPosition);
    };
  }, []);
  const defaults = readSettings(item, new URLSearchParams());
  const preset = (name: string) =>
    set({
      ...defaults,
      ...(name === "Ice"
        ? { spotlightColor: "#46aaff", responsiveness: 9 }
        : name === "Amber"
          ? { spotlightColor: "#ff922e", responsiveness: 22 }
          : {}),
    });
  return (
    <section className={"stage " + (full ? "full" : "")}>
      <div className="tools">
        <button title="Toggle theme" onClick={() => theme(!light)}>
          {light ? <Moon /> : <Sun />}
        </button>
        <button title="Toggle mobile preview" onClick={() => resize(!mobile)}>
          {mobile ? <Monitor /> : <Smartphone />}
        </button>
        <button
          title="Fullscreen"
          onClick={() => {
            resetPosition();
            expand(!full);
          }}
        >
          {full ? <Minimize /> : <Maximize />}
        </button>
        <button
          title="Customize"
          aria-expanded={open}
          onClick={() => toggle(!open)}
        >
          <SlidersHorizontal />
        </button>
      </div>
      <div
        className={"scene " + (mobile ? "phone " : "") + (light ? "light" : "")}
      >
        {item.name === "graphite" ? (
          <Graphite {...s} />
        ) : (
          <SpotlightButton {...s}>{String(s.children)}</SpotlightButton>
        )}
      </div>
      <div className="panel" hidden={!open} ref={panel}>
        <header
          onPointerDown={(e) => {
            if (innerWidth <= 650 || (e.target as Element).closest("button"))
              return;
            const r = panel.current!.getBoundingClientRect();
            drag.current = { x: e.clientX - r.left, y: e.clientY - r.top };
            e.currentTarget.setPointerCapture(e.pointerId);
          }}
          onLostPointerCapture={() => (drag.current = null)}
          onPointerMove={(e) => {
            const p = panel.current!,
              d = drag.current;
            if (!d) return;
            const b = p.parentElement!.getBoundingClientRect();
            p.style.left =
              Math.max(
                0,
                Math.min(b.width - p.offsetWidth, e.clientX - b.left - d.x),
              ) + "px";
            p.style.top =
              Math.max(
                48,
                Math.min(b.height - p.offsetHeight, e.clientY - b.top - d.y),
              ) + "px";
          }}
        >
          <GripHorizontal /> Customize{" "}
          <button title="Reset" onClick={() => preset("Default")}>
            <RotateCcw />
          </button>
          <button title="Collapse" onClick={() => toggle(false)}>
            <Minus />
          </button>
        </header>
        <div className="fields">
          <div className="row">
            {["Default", "Ice", "Amber"].map((n) => (
              <button key={n} onClick={() => preset(n)}>
                {n}
              </button>
            ))}
          </div>
          {Object.entries(item.fields).map(([key, f]) => {
            const v = s[key],
              change = (value: string | number | boolean) =>
                set({ ...s, [key]: value });
            return (
              <label key={key}>
                {f.label}
                {typeof v === "number" ? (
                  <>
                    <input
                      type="range"
                      min={f.min}
                      max={f.max}
                      step={f.step}
                      value={v}
                      onChange={(e) => change(+e.target.value)}
                    />
                    <output>{v}</output>
                  </>
                ) : typeof v === "boolean" ? (
                  <input
                    type="checkbox"
                    checked={v}
                    onChange={(e) => change(e.target.checked)}
                  />
                ) : f.options ? (
                  <select value={v} onChange={(e) => change(e.target.value)}>
                    {f.options.map((o) => (
                      <option key={o}>{o}</option>
                    ))}
                  </select>
                ) : (
                  <input
                    type={key === "children" ? "text" : "color"}
                    maxLength={60}
                    value={v}
                    onChange={(e) => change(e.target.value)}
                  />
                )}
              </label>
            );
          })}
        </div>
        <Clipboard label="Copy code" value={usage(item, s)} />
      </div>
    </section>
  );
}
function Detail({ item }: { item: Item }) {
  const [s, set] = useState(() =>
    readSettings(item, new URLSearchParams(location.search)),
  );
  const [tab, select] = useState("Preview");
  const [manual, mode] = useState(false);
  const url = new URL(home + "/" + item.name, location.origin);
  for (const [k, v] of Object.entries(s))
    if (v !== item.fields[k].value) url.searchParams.set(k, String(v));
  const command =
    "npx shadcn@latest add " + location.origin + "/r/" + item.name + ".json";
  const example = usage(item, s);
  const prompt = [
    "Integrate okUI " +
      item.title +
      " in this React, TypeScript and Tailwind project. " +
      item.description,
    "Check existing files before installing. Adapt import aliases and layout to this project. Preserve motion preferences and verify the result.",
    "Preview: " + url,
    "Install in a configured shadcn project: " + command,
    "Configured usage:",
    example,
    "Manual alternative — components/ui/" +
      item.name +
      ".tsx (MIT, Omar Khan):",
    item.source,
  ].join("\n\n");
  return (
    <>
      <a className="back" href={home}>
        <ArrowLeft /> Components
      </a>
      <h1>{item.title}</h1>
      <p>{item.description}</p>
      <div className="bar">
        <div className="row">
          {["Preview", "Code"].map((t) => (
            <button key={t} aria-pressed={tab === t} onClick={() => select(t)}>
              {t}
            </button>
          ))}
        </div>
        <div className="row">
          <Clipboard label="Share" value={url.href} />
          <Clipboard label="Copy for AI" value={prompt} />
          <AgentMenu prompt={prompt} />
        </div>
      </div>
      {tab === "Preview" ? (
        <Playground item={item} s={s} set={set} />
      ) : (
        <Snippet code={item.source} />
      )}
      <h2>Usage</h2>
      <Snippet code={example} />
      <h2>Installation</h2>
      <div className="row">
        <button aria-pressed={!manual} onClick={() => mode(false)}>
          CLI
        </button>
        <button aria-pressed={manual} onClick={() => mode(true)}>
          Manual
        </button>
        {github && (
          <a href={github + "/blob/main/" + item.files[0].path}>
            GitHub <ArrowUpRight />
          </a>
        )}
      </div>
      {manual ? (
        <>
          <p>
            Save as components/ui/{item.name}.tsx in a React project with
            TypeScript and Tailwind CSS. No extra runtime dependencies are
            required.
          </p>
          <Snippet code={item.source} />
        </>
      ) : (
        <>
          <p>Run in a project configured for shadcn.</p>
          <Snippet code={command} />
        </>
      )}
      <h2>Props</h2>
      <table>
        <thead>
          <tr>
            <th>Prop</th>
            <th>Type</th>
            <th>Default</th>
          </tr>
        </thead>
        <tbody>
          {Object.entries(item.fields).map(([k, f]) => (
            <tr key={k}>
              <td title={f.label}>{k}</td>
              <td>
                {f.options?.join(" | ") ||
                  (k === "children" ? "ReactNode" : typeof f.value)}
              </td>
              <td>{k === "children" ? "—" : String(f.value)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}
document.title = (selected ? selected.title : "Components") + " · okUI";
createRoot(document.getElementById("root")!).render(
  <main>
    <nav>
      <a href="/">Developer Toolkit</a>
      <ChevronRight />
      <a className="mark" href={home}>
        ok<b>UI</b>
      </a>
      <a href={github || "/r/registry.json"}>
        <CodeXml /> {github ? "GitHub" : "Registry"} <ArrowUpRight />
      </a>
    </nav>
    {selected ? <Detail item={selected} /> : <Gallery />}
  </main>,
);
