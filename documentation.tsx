import { lazy, memo, Suspense, useState } from "react";
import * as Tabs from "@radix-ui/react-tabs";
import { FileCode2, Terminal, FolderOpen } from "lucide-react";
import { CopyAction, GitHubLink, Picker } from "./ui";
import type { Item } from "./controls";

// Keep the line numbers and scroll position stable while the highlighter loads.
function PlainCode({ code }: { code: string }) {
  return (
    <>
      {code.split("\n").map((line, i) => (
        <span key={i} className="token-line">
          {line || " "}
        </span>
      ))}
    </>
  );
}

const HighlightedCode = lazy(async () => {
  try {
    const { Highlight, themes } = await import("prism-react-renderer");
    return {
      default: function HighlightedCode({ code }: { code: string }) {
        return (
          <Highlight theme={themes.vsDark} code={code} language="tsx">
            {({ tokens, getLineProps, getTokenProps }) => (
              <>
                {tokens.map((line, i) => (
                  <span key={i} {...getLineProps({ line })}>
                    {line.map((token, j) => (
                      <span
                        key={j}
                        {...getTokenProps({ token, className: "ok-token" })}
                      />
                    ))}
                  </span>
                ))}
              </>
            )}
          </Highlight>
        );
      },
    };
  } catch {
    return { default: PlainCode };
  }
});

export function Snippet({ code, file }: { code: string; file: string }) {
  return (
    <div className="ok-snippet">
      <div className="ok-file">
        <FileCode2 />
        {file}
        <CopyAction label={"Copy " + file} value={code} />
      </div>
      <pre tabIndex={0} aria-label={file}>
        <code>
          <Suspense fallback={<PlainCode code={code.trimEnd()} />}>
            <HighlightedCode code={code.trimEnd()} />
          </Suspense>
        </code>
      </pre>
    </div>
  );
}

const runners = { npm: "npx", pnpm: "pnpm dlx", yarn: "yarn dlx", bun: "bunx" };
function Command({ registryUrl }: { registryUrl: string }) {
  const [manager, set] = useState<keyof typeof runners>("npm");
  const runner = runners[manager];
  const command = runner + " shadcn@latest add " + registryUrl;
  return (
    <div className="ok-command">
      <Picker
        label="Package manager"
        value={manager}
        onChange={(v) => set(v as keyof typeof runners)}
        options={Object.keys(runners).map((value) => ({ value, label: value }))}
      />
      <code>
        <span>{runner}</span> shadcn@latest add {registryUrl}
      </code>
      <CopyAction label="Copy install command" value={command} />
    </div>
  );
}
const descriptions: Record<string, string> = {
  leftColor: "Fill color for the left face of each cube.",
  rightColor: "Fill color for the right face of each cube.",
  borderColor: "Color of the cube outline and interior edges.",
  borderWidth: "Edge width in CSS pixels. Set to zero to hide all borders.",
  pattern:
    "Drift blends waves, ripple spreads outward from the center, and diagonal sweeps from upper left to lower right.",
  grid: "Number of cubes along each edge.",
  spacing: "Gap between cubes as a fraction of their edge length.",
  lift: "Maximum vertical displacement in cube heights.",
  frequency: "Higher values make the waves narrower.",
  speed: "Playback speed multiplier.",
  scene: "Choose a drawing to edit in the installed file.",
  accent: "Base ink color as a six-digit hex value.",
  surface:
    "Match the ink contrast to the background behind the transparent canvas.",
  cell: "Approximate width and height of each pixel in CSS pixels.",
  animate: "Enable ambient motion unless reduced motion is preferred.",
  glyphs:
    "Shaded mixes digits with symbols for contrast. Digits uses only 0 and 1.",
  scale: "Multiplier for character size and grid spacing.",
  surge: "Ease into faster inward motion while enabled.",
  topFade: "Fraction of the drift canvas that fades in from the top.",
  contentWidth:
    "Width in pixels of the centered content. Both wave examples fade beyond a 220px margin on each side.",
  climber: "Show the rope and robot in the peak example.",
  progress: "Climber position from the foot (0) to the summit (1).",
  truncateFrom:
    "Place the ellipsis on the right or left when the text overflows.",
  children: "Button content, including text and icons.",
  spotlightColor: "Light color as a six-digit hex value.",
  brightness: "Scales the intensity of the beam.",
  width: "Scales the beam and its soft edges together.",
  angle: "Resting angle in radians, adjusted for the canvas aspect ratio.",
  grain: "Strength of the surface texture.",
  vignette: "Darkens the edges of the surface.",
  particles: "Shows reflections as the beam moves.",
  responsiveness: "Higher values make the spring settle faster.",
  pulse: "Expand the glow radius by 25% and back while hovering.",
  radius: "Horizontal glow radius in pixels.",
  intensity: "Maximum opacity of the glow, from 0 to 1.",
  fade: "Fade duration in milliseconds. The glow settles at its minimum pulse radius as it fades.",
  rounding: "Corner radius in pixels.",
  size: "Sets the height, horizontal padding and font size.",
  className: "Additional classes on the outer element.",
};
function Props({ item }: { item: Item }) {
  const rows = [
    ...Object.entries(item.fields)
      .filter(([, field]) => !field.previewOnly)
      .map(([name, field]) => ({
        name,
        type:
          field.options?.map((value) => '"' + value + '"').join(" | ") ??
          (name === "children" && item.name !== "marquee-truncate"
            ? "ReactNode"
            : typeof field.value),
        initial:
          name === "children"
            ? null
            : field.palette
              ? "Surface palette"
              : name === "accent" && !field.value
                ? "Scene palette"
                : JSON.stringify(field.value),
        description:
          item.name === "marquee-truncate" && name === "children"
            ? "Text to display. Wrap the component in a link to preserve navigation and keyboard focus."
            : name === "tracking"
              ? item.name === "graphite"
                ? "Aim the beam toward the pointer."
                : "Follow the pointer horizontally or on both axes."
              : descriptions[name],
      })),
    {
      name: "className",
      type: "string",
      initial: '""',
      description: descriptions.className,
    },
  ];
  return (
    <section className="ok-doc">
      <h2>Props</h2>
      <div className="ok-table">
        <table aria-label={item.title + " props"}>
          <thead>
            <tr>
              {["Prop", "Type", "Default", "Description"].map((label) => (
                <th key={label} scope="col">
                  {label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map(({ name, type, initial, description }) => (
              <tr key={name}>
                <th scope="row">
                  <code>{name}</code>
                </th>
                <td data-label="Type">
                  <code>{type}</code>
                </td>
                <td data-label="Default">
                  {(name === "spotlightColor" || name === "accent") &&
                    item.fields[name].value && (
                      <span
                        className="ok-dot"
                        style={{
                          backgroundColor: String(item.fields[name].value),
                        }}
                      />
                    )}
                  <code>{initial ?? "—"}</code>
                </td>
                <td>{description}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
export const Documentation = memo(function Documentation({
  item,
  registryUrl,
  sourceUrl,
}: {
  item: Item;
  registryUrl: string;
  sourceUrl: string;
}) {
  return (
    <>
      <section className="ok-doc">
        {item.name === "binary" && (
          <>
            <h2>Make it your own</h2>
            <p>
              Each example draws on a transparent grid. Dense symbols trace the
              brightest edges and lighter marks soften the gaps. Choose Digits
              for zeros and ones only. Edit the drawing in the installed file,
              or use Copy for AI with a request like “Bend the helix into a ring
              and leave the center clear for a logo.”
            </p>
          </>
        )}
        {item.name === "dither" && (
          <>
            <h2>Make it your own</h2>
            <p>
              Each example uses the same 8×8 Bayer grid. Brighter areas reveal
              more pixels. Install the file to edit the shapes, or choose an
              example and use Copy for AI with a request like “Turn the wave
              into a canopy of clouds. Keep the lower half clear for text.”
            </p>
          </>
        )}
        <h2>Installation</h2>
        <Tabs.Root defaultValue="cli" className="ok-box">
          <div className="ok-bar">
            <Tabs.List className="ok-tabs" aria-label="Installation method">
              <Tabs.Trigger value="cli">
                <Terminal />
                CLI
              </Tabs.Trigger>
              <Tabs.Trigger value="manual">
                <FolderOpen />
                Manual
              </Tabs.Trigger>
            </Tabs.List>
            <GitHubLink href={sourceUrl} label="View source on GitHub" />
          </div>
          <Tabs.Content value="cli">
            <Command registryUrl={registryUrl} />
          </Tabs.Content>
          <Tabs.Content value="manual">
            <p className="ok-instructions">
              Save this file in <code>components/ui</code> in your React project
              with TypeScript and Tailwind CSS. No extra packages are required.
            </p>
            <Snippet code={item.source} file={item.name + ".tsx"} />
          </Tabs.Content>
        </Tabs.Root>
      </section>
      <Props item={item} />
    </>
  );
});
