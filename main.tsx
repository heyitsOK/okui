import { useState } from "react";
import { createRoot } from "react-dom/client";
import * as Tooltip from "@radix-ui/react-tooltip";
import {
  ArrowUp,
  ChevronRight,
  ListFilter,
  X,
  Search,
  Layers,
  MousePointer2,
  Type,
} from "lucide-react";
import { catalog, readSettings, usage, type Item } from "./controls";
import { AgentActions, CopyAction, GitHubLink, Picker, Wordmark } from "./ui";
import { ComponentPreview, Playground } from "./playground";
import { Documentation } from "./documentation";
import "./style.css";

const root = document.getElementById("root")!;
const standalone = !root.hasAttribute("data-toolkit");
if (standalone) {
  document.addEventListener(
    "pointerdown",
    () => document.body.classList.add("pointer"),
    true,
  );
  document.addEventListener(
    "keydown",
    () => document.body.classList.remove("pointer"),
    true,
  );
}
const params = new URLSearchParams(location.search);
const selected = catalog.find(
  (i) => i.name === location.pathname.split("/")[2],
);
const repository =
  import.meta.env.VITE_OKUI_REPOSITORY || "https://github.com/heyitsOK/okui";
const categories = [
  "All categories",
  ...new Set(catalog.flatMap((i) => i.categories)),
];

function GalleryCard({ item }: { item: Item }) {
  const href = "/okui/" + item.name;
  const background = item.background;
  return (
    <article className="card ok-card">
      <div
        onClick={() => location.assign(href)}
        data-graphic={item.graphic ? "dark" : undefined}
        className={"cover ok-cover " + (background ? "" : "ok-dots")}
      >
        <ComponentPreview
          item={item}
          settings={
            item.fields.children ? { children: item.fields.children.value } : {}
          }
        />
      </div>
      <div className="content">
        <div className="category">
          {background ? (
            <Layers />
          ) : item.name === "marquee-truncate" ? (
            <Type />
          ) : (
            <MousePointer2 />
          )}
          {item.categories[0]}
        </div>
        <h2>
          <a href={href}>
            {item.title}
            <ChevronRight />
          </a>
        </h2>
      </div>
    </article>
  );
}

function Gallery() {
  const [query, search] = useState(params.get("q") || "");
  const [category, filter] = useState(
    categories.find((c) => c === params.get("category")) || categories[0],
  );
  function update(next: string, q = query) {
    const url = new URL(location.href);
    if (next === categories[0]) url.searchParams.delete("category");
    else url.searchParams.set("category", next);
    if (q) url.searchParams.set("q", q);
    else url.searchParams.delete("q");
    history.replaceState(null, "", url);
    search(q);
    filter(next);
  }
  const visible = catalog.filter(
    (i) =>
      (category === categories[0] || i.categories.includes(category)) &&
      [i.title, i.description, "okUI", ...i.categories]
        .join(" ")
        .toLowerCase()
        .includes(query.trim().toLowerCase()),
  );
  return (
    <>
      <header className="head ok-head">
        <div>
          <h1 id="heading" aria-label="okUI">
            <span className="ok-lockup">
              <Wordmark />
              <Wordmark />
            </span>
          </h1>
          <p>Open-source components for React, TypeScript and Tailwind CSS.</p>
        </div>
        <div className="ok-actions">
          <Picker
            label="Component category"
            icon={<ListFilter />}
            value={category}
            options={categories.map((value) => ({ value, label: value }))}
            onChange={(c) => update(c)}
          />
        </div>
      </header>
      {standalone ? (
        <label className="ok-standalone-search">
          <Search />
          <input
            type="search"
            aria-label="Search components"
            placeholder="Search components"
            value={query}
            onChange={(e) => update(category, e.target.value)}
          />
        </label>
      ) : (
        query && (
          <button
            className="ok-action ok-filter"
            onClick={() => update(category, "")}
          >
            <Search />
            <span>{query}</span>
            <X />
          </button>
        )
      )}
      <section aria-label="Components" className="grid ok-grid">
        {visible.map((i) => (
          <GalleryCard key={i.name} item={i} />
        ))}
      </section>
      {!visible.length && (
        <div className="ok-empty">
          <h2>No matching components</h2>
          <button
            className="ok-action"
            onClick={() => update(categories[0], "")}
          >
            Clear filters
          </button>
        </div>
      )}
    </>
  );
}
function ComponentPage({ item }: { item: Item }) {
  const [settings, change] = useState(() => readSettings(item, params));
  const url = new URL("/okui/" + item.name, location.origin);
  for (const [key, value] of Object.entries(settings))
    if (value !== item.fields[key].value)
      url.searchParams.set(key, String(value));
  const registryUrl = location.origin + "/r/" + item.name + ".json";
  const example = usage(item, settings);
  const prompt = [
    "Integrate okUI " +
      item.title +
      " in this React, TypeScript and Tailwind project. " +
      item.description,
    "Check existing files before installing. Adapt import aliases and layout to this project. Preserve motion preferences and verify the result.",
    ...(item.name === "binary"
      ? [
          `Use the ${settings.scene} example as a starting point. Keep the transparent character grid, ${settings.glyphs} glyphs and light and dark palettes. Adapt the drawing to the requested subject and remove unused scenes.`,
        ]
      : []),
    ...(item.name === "dither"
      ? [
          `Use the ${settings.scene} example as a starting point. Adapt its drawing function to the requested subject. Keep the 8×8 Bayer thresholds, transparent grid and pixelated edges. Remove unused scenes when you finish.`,
        ]
      : []),
    "Preview: " + url,
    "Install in a configured shadcn project: npx shadcn@latest add " +
      registryUrl,
    "Configured usage:",
    example,
    "Manual alternative — components/ui/" +
      item.name +
      ".tsx (MIT, Omar Khan):",
    item.source,
  ].join("\n\n");
  return (
    <>
      <header className="head ok-head ok-detail">
        <div>
          <nav className="ok-crumb" aria-label="Breadcrumb">
            <a href="/okui" aria-label="okUI">
              <Wordmark />
            </a>
            <ChevronRight />
            <a
              href={"/okui?category=" + encodeURIComponent(item.categories[0])}
            >
              {item.categories[0]}
            </a>
          </nav>
          <h1 id="heading">
            <span data-shine={item.title}>{item.title}</span>
          </h1>
          <p>{item.description}</p>
          {item.name === "iso-field" && (
            <p className="ok-credit">
              Original graphic by{" "}
              <a
                href="https://bookofshapes.com/patterns/iso_test_noise_field_2/#H4sIABLSNWsAA6tWylOyio420DE0jNWJNtQxNABSRjqGRkDKWMcIxDPRMdUDcU11jPSMzYEMMx2D2FgdpRKgxthaAOBbrqFBAAAA"
                target="_blank"
                rel="noopener noreferrer"
              >
                Book of Shapes
              </a>
              . Animation by Omar Khan.
            </p>
          )}
        </div>
        <div className="ok-actions">
          <CopyAction label="Copy share link" link value={url.href} />
          <AgentActions prompt={prompt} />
        </div>
      </header>
      <Playground
        item={item}
        settings={settings}
        change={change}
        example={example}
      />
      <Documentation
        item={item}
        registryUrl={registryUrl}
        sourceUrl={repository + "/blob/main/" + item.files[0].path}
      />
    </>
  );
}

function Footer() {
  return (
    <footer className="ok-footer">
      <div className="ok-footer-brand">
        <a href="/okui" aria-label="okUI component gallery">
          <Wordmark />
        </a>
        <span>By Omar Khan · MIT License</span>
      </div>
      <nav aria-label="Footer">
        <a href="#top">
          Back to top <ArrowUp aria-hidden="true" />
        </a>
        <GitHubLink href={repository} label="View okUI on GitHub" />
      </nav>
    </footer>
  );
}

document.title =
  (selected ? selected.title + " · " : "") + "okUI · Developer Toolkit";
createRoot(root).render(
  <Tooltip.Provider delayDuration={400}>
    <div className="ok-ui">
      {selected ? <ComponentPage item={selected} /> : <Gallery />}
      <Footer />
    </div>
  </Tooltip.Provider>,
);
