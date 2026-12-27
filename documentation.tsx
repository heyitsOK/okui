import { lazy, memo, Suspense, useState } from "react";
import * as Tabs from "@radix-ui/react-tabs";
import { ArrowUpRight, FileCode2, Terminal, FolderOpen } from "lucide-react";
import { CopyAction, Picker } from "./ui";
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
  children: "Button content, including text and icons.",
  spotlightColor: "Light color as a six-digit hex value.",
  brightness: "Scales the intensity of the beam.",
  width: "Scales the beam and its soft edges together.",
  angle: "Resting angle in radians, adjusted for the canvas aspect ratio.",
  grain: "Strength of the surface texture.",
  vignette: "Darkens the edges of the surface.",
  particles: "Shows reflections as the beam moves.",
  responsiveness: "Higher values make the spring settle faster.",
  radius: "Horizontal glow radius in pixels.",
  intensity: "Maximum opacity of the glow, from 0 to 1.",
  fade: "Time in milliseconds for the glow to appear or fade.",
  rounding: "Corner radius in pixels.",
  size: "Sets the height, horizontal padding and font size.",
  className: "Additional classes on the outer element.",
};
function Props({ item }: { item: Item }) {
  const rows = [
    ...Object.entries(item.fields).map(([name, field]) => ({
      name,
      type:
        field.options?.map((value) => '"' + value + '"').join(" | ") ??
        (name === "children" ? "ReactNode" : typeof field.value),
      initial: name === "children" ? null : JSON.stringify(field.value),
      description:
        name === "tracking"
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
                  {name === "spotlightColor" && (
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
            <a href={sourceUrl} target="_blank" rel="noreferrer">
              GitHub
              <ArrowUpRight />
            </a>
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
