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
    radius: range("Glow radius (px)", 136, 10, 280),
    intensity: range("Intensity", 0.76, 0, 1, 0.01),
    responsiveness: response,
    fade: range("Fade (ms)", 180, 0, 800, 10),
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
          (key === "spotlightColor" && /^#[0-9a-f]{6}$/i.test(raw))
        )
          v = raw;
        if (key === "children") v = raw.slice(0, 60);
      }
      return [key, v];
    }),
  );
}
export function usage(item: Item, s: Settings) {
  const changes = Object.entries(s).filter(
    ([k, v]) => k !== "children" && v !== item.fields[k].value,
  );
  const isBackground = item.name === "graphite";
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
    ? '    <div className="relative h-96 overflow-hidden">\n' +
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
