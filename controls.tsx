import { items } from "./registry.json";
export type Value = string | number | boolean;
export type Settings = Record<string, Value>;
export type Field = {
  label: string;
  value: Value;
  min?: number;
  max?: number;
  step?: number;
  options?: string[];
  previewOnly?: boolean;
  palette?: { dark: string; light: string };
};
const range = (
  label: string,
  value: number,
  min: number,
  max: number,
  step = 1,
) => ({ label, value, min, max, step });
const color = { label: "Spotlight color", value: "#f12a5f" };
const response = range("Responsiveness", 15, 3, 40);
const fields: Record<string, Record<string, Field>> = {
  "marquee-truncate": {
    children: {
      label: "Text",
      value: "facebook/react/packages/react-dom/src/client",
    },
    link: { label: "Link", value: true, previewOnly: true },
    href: {
      label: "Link URL",
      value:
        "https://github.com/facebook/react/tree/main/packages/react-dom/src/client",
      previewOnly: true,
    },
    truncateFrom: {
      label: "Truncate from",
      value: "right",
      options: ["right", "left"],
    },
  },
  binary: {
    scene: {
      label: "Example",
      value: "helix",
      options: ["helix", "drift", "inward", "warning"],
    },
    accent: { label: "Accent", value: "" },
    surface: { label: "Surface", value: "dark", options: ["dark", "light"] },
    glyphs: { label: "Glyphs", value: "shaded", options: ["shaded", "digits"] },
    scale: range("Glyph scale", 1, 0.6, 2, 0.1),
    animate: { label: "Animate", value: true },
    surge: { label: "Surge", value: false },
    topFade: range("Top fade", 0, 0, 1, 0.01),
    contentWidth: range("Content width", 1760, 0, 2400, 10),
  },
  dither: {
    scene: {
      label: "Example",
      value: "peak",
      options: ["peak", "ridges", "wave", "helix"],
    },
    accent: { label: "Accent", value: "#2e34fe" },
    surface: { label: "Surface", value: "dark", options: ["dark", "light"] },
    cell: range("Pixel size", 4, 2, 7),
    animate: { label: "Animate", value: true },
    climber: { label: "Rope and climber", value: true },
    progress: range("Progress", 0.55, 0, 1, 0.01),
  },
  "iso-field": {
    pattern: {
      label: "Motion",
      value: "drift",
      options: ["drift", "ripple", "diagonal"],
    },
    grid: range("Grid size", 11, 3, 24),
    spacing: range("Cube spacing", 0.5, 0, 1, 0.05),
    lift: range("Wave height", 0.65, 0, 2, 0.05),
    frequency: range("Frequency", 1, 0.2, 2, 0.1),
    speed: range("Speed", 1, 0.1, 3, 0.1),
    accent: { label: "Top color", value: "#dedede" },
    leftColor: {
      label: "Left face",
      value: "",
      palette: { dark: "#101012", light: "#fafafa" },
    },
    rightColor: {
      label: "Right face",
      value: "",
      palette: { dark: "#101012", light: "#fafafa" },
    },
    borderColor: {
      label: "Border color",
      value: "",
      palette: { dark: "#939398", light: "#52525b" },
    },
    borderWidth: range("Border width (px)", 0.75, 0, 4, 0.25),
    surface: { label: "Surface", value: "dark", options: ["dark", "light"] },
    animate: { label: "Animate", value: true },
  },
  graphite: {
    spotlightColor: color,
    brightness: range("Brightness", 1, 0, 2, 0.05),
    width: range("Beam width", 1, 0.2, 3, 0.05),
    angle: range("Angle (rad)", 0.493, 0, 1.57, 0.001),
    grain: range("Grain", 1, 0, 3, 0.05),
    vignette: range("Vignette", 1, 0, 6, 0.1),
    particles: { label: "Reflective particles", value: true },
    tracking: { label: "Cursor tracking", value: true },
    responsiveness: response,
  },
  "spotlight-button": {
    children: { label: "Button text", value: "Get started" },
    spotlightColor: color,
    pulse: { label: "Pulse on hover", value: true },
    radius: range("Glow radius (px)", 136, 10, 280),
    intensity: range("Intensity", 0.76, 0, 1, 0.01),
    responsiveness: response,
    fade: range("Exit duration (ms)", 800, 0, 2000, 10),
    rounding: range("Corners (px)", 12, 0, 40),
    tracking: {
      label: "Tracking",
      value: "horizontal",
      options: ["horizontal", "both"],
    },
    size: {
      label: "Size",
      value: "medium",
      options: ["small", "medium", "large"],
    },
  },
};
export const catalog = items.map((item) => ({
  ...item,
  background: item.categories.some(
    (c) => c === "Graphics" || c === "Backgrounds",
  ),
  graphic: item.categories.includes("Graphics"),
  fields: fields[item.name],
  component: item.title.replaceAll(" ", ""),
  source: import.meta.glob("./registry/*.tsx", {
    query: "?raw",
    import: "default",
    eager: true,
  })["./" + item.files[0].path] as string,
}));
export type Item = (typeof catalog)[number];
export function readSettings(item: Item, params: URLSearchParams): Settings {
  return Object.fromEntries(
    Object.entries(item.fields).map(([key, f]) => {
      const raw = params.get(key);
      let v = f.value;
      if (raw !== null) {
        if (
          typeof v === "number" &&
          Number.isFinite(+raw) &&
          +raw >= f.min! &&
          +raw <= f.max!
        )
          v = +raw;
        if (typeof v === "boolean" && ["true", "false"].includes(raw))
          v = raw === "true";
        if (
          f.options?.includes(raw) ||
          ((f.palette || key === "spotlightColor" || key === "accent") &&
            /^#[0-9a-f]{6}$/i.test(raw))
        )
          v = raw;
        if (key === "href") v = raw;
        if (key === "children") v = raw.slice(0, 60);
      }
      return [key, v];
    }),
  );
}
export function previewUrl(value: Value) {
  if (
    typeof value !== "string" ||
    !/^https?:\/\//i.test(value.trim()) ||
    !URL.canParse(value)
  )
    return undefined;
  return new URL(value).href;
}

export function usage(item: Item, s: Settings) {
  const changes = Object.entries(s).filter(
    ([k, v]) => k !== "children" && v !== item.fields[k].value,
  );
  if (item.name === "marquee-truncate") {
    const href = s.link && previewUrl(s.href);
    const wrapper = href ? "a" : "div";
    const linkProps = href
      ? ` href={${JSON.stringify(href)}} target="_blank" rel="noreferrer"`
      : "";
    const side = s.truncateFrom === "left" ? ' truncateFrom="left"' : "";
    return `import { MarqueeTruncate } from "@/components/ui/marquee-truncate"

export function Example() {
  return (
    <${wrapper} className="block w-56 max-w-full"${linkProps}>
      <MarqueeTruncate${side}>
        {${JSON.stringify(s.children)}}
      </MarqueeTruncate>
    </${wrapper}>
  )
}`;
  }
  const isBackground = item.background;
  const surface = item.graphic
    ? s.surface === "light"
      ? " bg-white"
      : " bg-zinc-950"
    : "";
  const indent = isBackground ? "      " : "    ";
  const props = changes.map(
    ([k, v]) =>
      indent +
      "  " +
      k +
      "=" +
      (typeof v === "string" ? JSON.stringify(v) : "{" + v + "}"),
  );
  const opening =
    indent +
    "<" +
    item.component +
    (props.length ? "\n" + props.join("\n") + "\n" + indent : "");
  const jsx = isBackground
    ? '    <div className="relative h-96 overflow-hidden' +
      surface +
      '">\n' +
      opening +
      (props.length ? "" : " ") +
      "/>\n    </div>"
    : opening +
      ">\n      {" +
      JSON.stringify(s.children) +
      "}\n    </SpotlightButton>";
  return `import { ${item.component} } from "@/components/ui/${item.name}"

export function Example() {
  return (
${jsx}
  )
}`;
}
