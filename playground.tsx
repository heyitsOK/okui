import {
  useState,
  useRef,
  useId,
  useEffect,
  type CSSProperties,
  type ReactNode,
} from "react";
import { HexColorPicker, HexColorInput } from "react-colorful";
import * as Popover from "@radix-ui/react-popover";
import * as Tabs from "@radix-ui/react-tabs";
import * as Dialog from "@radix-ui/react-dialog";
import {
  ArrowLeft,
  Rocket,
  ChevronDown,
  CodeXml,
  Eye,
  GripVertical,
  Maximize2,
  Minimize2,
  Monitor,
  Moon,
  MousePointer2,
  RotateCcw,
  SlidersHorizontal,
  Smartphone,
  Sun,
  X,
} from "lucide-react";
import { IsoField } from "./registry/iso-field";
import { Binary } from "./registry/binary";
import { Dither } from "./registry/dither";
import { MarqueeTruncate } from "./registry/marquee-truncate";
import { Graphite } from "./registry/graphite";
import { SpotlightButton } from "./registry/spotlight-button";
import {
  type Field,
  type Item,
  type Value,
  type Settings,
  readSettings,
  previewUrl,
} from "./controls";
import { CopyAction, Picker, Tip } from "./ui";
import { Snippet } from "./documentation";

type Props = {
  item: Item;
  settings: Settings;
  change: (s: Settings) => void;
  example: string;
};
const names: Record<string, string> = {
  intensity: "Intensity",
  contentWidth: "Width",
  rounding: "Corners",
  radius: "Glow radius",
  fade: "Exit duration",
  angle: "Angle",
  particles: "Reflections",
  responsiveness: "Response",
  tracking: "Tracking",
};
const units: Record<string, string> = {
  contentWidth: "px",
  radius: "px",
  fade: "ms",
  rounding: "px",
  angle: "rad",
};
const presets = [
  { value: "default", label: "Original", color: "#f12a5f", speed: 15 },
  { value: "ice", label: "Ice", color: "#46aaff", speed: 9 },
  { value: "amber", label: "Amber", color: "#ff922e", speed: 22 },
];
function FieldRow({
  name,
  field,
  value,
  set,
}: {
  name: string;
  field: Field;
  value: Value;
  set: (v: Value) => void;
}) {
  const id = useId();
  const label = names[name] ?? field.label;
  let input: ReactNode;
  if (typeof value === "number") {
    const { min = 0, max = 1, step } = field;
    input = (
      <>
        <input
          id={id}
          type="range"
          aria-label={field.label}
          min={min}
          max={max}
          step={step}
          value={value}
          style={
            {
              "--fill": ((value - min) / (max - min)) * 100 + "%",
            } as CSSProperties
          }
          onChange={(e) => set(e.target.valueAsNumber)}
        />
        <output htmlFor={id}>
          {value}
          {units[name] && <span>{units[name]}</span>}
        </output>
      </>
    );
  } else if (typeof value === "boolean") {
    input = (
      <button
        id={id}
        role="switch"
        aria-label={field.label}
        aria-checked={value}
        className="ok-switch"
        onClick={() => set(!value)}
      >
        <span />
      </button>
    );
  } else if (field.options) {
    input = (
      <Picker
        label={field.label}
        value={value}
        options={field.options.map((v) => ({
          value: v,
          label:
            v === "both" ? "Both axes" : v.charAt(0).toUpperCase() + v.slice(1),
        }))}
        onChange={set}
      />
    );
  } else if (field.palette || name === "spotlightColor" || name === "accent") {
    input = (
      <Popover.Root>
        <Popover.Trigger
          id={id}
          className="ok-swatch"
          aria-label={label + " " + value.toUpperCase()}
        >
          <span className="ok-dot" style={{ backgroundColor: value }} />
          {value.toUpperCase()}
          <ChevronDown />
        </Popover.Trigger>
        <Popover.Portal>
          <Popover.Content
            align="end"
            sideOffset={6}
            collisionPadding={12}
            className="ok-color-popover"
            aria-label={label}
          >
            <HexColorPicker color={value} onChange={set} />
            <label>
              Hex{" "}
              <HexColorInput
                prefixed
                color={value}
                onChange={set}
                autoComplete="off"
                spellCheck={false}
              />
            </label>
          </Popover.Content>
        </Popover.Portal>
      </Popover.Root>
    );
  } else {
    input = (
      <input
        id={id}
        type="text"
        value={value}
        inputMode={name === "href" ? "url" : undefined}
        aria-invalid={name === "href" ? !previewUrl(value) : undefined}
        aria-describedby={
          name === "href" && !previewUrl(value) ? id + "-error" : undefined
        }
        maxLength={name === "href" ? undefined : 60}
        onChange={(e) => set(e.target.value)}
      />
    );
  }
  return (
    <div className="ok-field">
      {field.options ? (
        <span>{label}</span>
      ) : (
        <label htmlFor={id}>{label}</label>
      )}
      {input}
      {name === "href" && !previewUrl(value) && (
        <small id={id + "-error"}>Enter an HTTP or HTTPS URL.</small>
      )}
    </div>
  );
}

function Customize({
  item,
  settings,
  change,
  close,
  example,
}: Props & { close: () => void }) {
  const panel = useRef<HTMLDivElement>(null);
  const drag = useRef<{
    x: number;
    y: number;
    start: string;
    left: number;
    right: number;
    top: number;
    bottom: number;
  } | null>(null);
  function dock() {
    const el = panel.current;
    if (el) el.style.transform = "";
  }
  useEffect(() => {
    const observer = new ResizeObserver(dock);
    observer.observe(panel.current!.parentElement!);
    return () => observer.disconnect();
  }, []);
  const preset = presets.find(
    (p) =>
      p.color === settings.spotlightColor &&
      p.speed === settings.responsiveness,
  );
  function apply(value: string) {
    const preset = presets.find((p) => p.value === value);
    if (preset)
      change({
        ...settings,
        spotlightColor: preset.color,
        responsiveness: preset.speed,
      });
  }
  return (
    <div
      className="ok-panel"
      ref={panel}
      role="group"
      aria-label="Customization"
    >
      <header
        onPointerDown={(e) => {
          const p = panel.current!;
          if (
            drag.current ||
            !e.isPrimary ||
            e.button !== 0 ||
            p.parentElement!.clientWidth < 680 ||
            (e.target as Element).closest("button")
          )
            return;
          const r = p.getBoundingClientRect(),
            bounds = p.parentElement!.getBoundingClientRect();
          const tx = r.left - bounds.left - p.offsetLeft,
            ty = r.top - bounds.top - p.offsetTop;
          drag.current = {
            x: e.clientX - tx,
            y: e.clientY - ty,
            start: p.style.transform,
            left: 8 - p.offsetLeft,
            top: 8 - p.offsetTop,
            right: bounds.width - r.width - 8 - p.offsetLeft,
            bottom: bounds.height - r.height - 8 - p.offsetTop,
          };
          e.currentTarget.setPointerCapture(e.pointerId);
        }}
        onLostPointerCapture={() => (drag.current = null)}
        onDoubleClick={dock}
        onPointerCancel={() => {
          if (drag.current) panel.current!.style.transform = drag.current.start;
        }}
        onPointerMove={(e) => {
          const d = drag.current;
          if (!d || !e.currentTarget.hasPointerCapture(e.pointerId)) return;
          const x = Math.max(d.left, Math.min(d.right, e.clientX - d.x));
          const y = Math.max(d.top, Math.min(d.bottom, e.clientY - d.y));
          panel.current!.style.transform =
            "translate3d(" + x + "px," + y + "px,0)";
        }}
      >
        <GripVertical />
        Customize
        <Tip label="Reset settings">
          <button
            className="ok-icon"
            aria-label="Reset settings"
            onClick={() => change(readSettings(item, new URLSearchParams()))}
          >
            <RotateCcw />
          </button>
        </Tip>
        <Tip label="Collapse">
          <button className="ok-icon" aria-label="Collapse" onClick={close}>
            <X />
          </button>
        </Tip>
      </header>
      <div
        className="ok-fields"
        onScroll={(e) => {
          const { scrollHeight, scrollTop, clientHeight } = e.currentTarget;
          e.currentTarget.classList.toggle(
            "ok-end",
            scrollHeight - scrollTop - clientHeight < 3,
          );
        }}
      >
        {"spotlightColor" in item.fields && (
          <div className="ok-field">
            <span>Preset</span>
            <Picker
              label="Preset"
              options={presets}
              value={preset?.value ?? ""}
              onChange={apply}
            />
          </div>
        )}
        {Object.entries(item.fields)
          .filter(([name]) => {
            if (name === "href") return Boolean(settings.link);
            if (name === "surge")
              return settings.scene === "inward" && settings.animate;
            if (name === "topFade") return settings.scene === "drift";
            if (name === "contentWidth")
              return settings.scene === "drift" || settings.scene === "inward";
            if (name === "climber") return settings.scene === "peak";
            if (name === "progress")
              return settings.scene === "peak" && settings.climber;
            return true;
          })
          .map(([name, field]) => (
            <FieldRow
              key={name}
              name={name}
              value={
                field.palette && !settings[name]
                  ? field.palette[
                      settings.surface === "light" ? "light" : "dark"
                    ]
                  : name === "accent" && !settings.accent
                    ? settings.scene === "warning"
                      ? "#d2303a"
                      : "#2e34fe"
                    : settings[name]
              }
              field={field}
              set={(v) => change({ ...settings, [name]: v })}
            />
          ))}
      </div>
      <footer>
        <CopyAction inline label="Copy usage" value={example} />
      </footer>
    </div>
  );
}
// Keep interaction hints and their triggers together on cards and in the playground.
export function ComponentPreview({
  item,
  settings,
}: {
  item: Item;
  settings: Settings;
}) {
  if (item.name === "iso-field")
    return (
      <IsoField
        {...Object.fromEntries(
          Object.entries(settings).filter(([, value]) => value !== ""),
        )}
      />
    );
  if (item.name === "binary") return <Binary {...settings} />;
  if (item.name === "dither") return <Dither {...settings} />;
  if (item.name === "marquee-truncate")
    return <MarqueeExample settings={settings} />;
  if (item.background) return <Graphite {...settings} />;
  return <ButtonExample settings={settings} />;
}

function MarqueeExample({ settings }: { settings: Settings }) {
  const href = settings.link && previewUrl(settings.href);
  const text = (
    <MarqueeTruncate
      truncateFrom={settings.truncateFrom === "left" ? "left" : "right"}
    >
      {String(settings.children)}
    </MarqueeTruncate>
  );
  return (
    <div className="ok-marquee-example">
      {href ? (
        <a className="ok-marquee" href={href} target="_blank" rel="noreferrer">
          {text}
        </a>
      ) : (
        <div className="ok-marquee">{text}</div>
      )}

      <span className="ok-marquee-hint" aria-hidden="true">
        <span>
          <MousePointer2 size={14} /> Hover to preview
        </span>
        <span>
          <ArrowLeft size={14} /> Swipe left to preview
        </span>
      </span>
    </div>
  );
}

function ButtonExample({ settings }: { settings: Settings }) {
  return (
    <div className="ok-button-example">
      <SpotlightButton {...settings} className="ok-sample">
        <span className="ok-button-label">
          <Rocket size={17} aria-hidden />
          <span>{String(settings.children)}</span>
        </span>
        <span aria-hidden className="ok-button-badge">
          Free
        </span>
      </SpotlightButton>
      <span className="ok-marquee-hint" aria-hidden>
        <MousePointer2 size={14} /> Hover to preview
      </span>
    </div>
  );
}
function useWorkspace() {
  const [open, show] = useState(() => window.innerWidth >= 990);
  const [light, theme] = useState(false);
  const [mobile, resize] = useState(false);
  const [tab, select] = useState("preview");
  return { open, show, light, theme, mobile, resize, tab, select };
}
function Workspace({
  props,
  state,
  full,
  behind = false,
}: {
  props: Props;
  state: ReturnType<typeof useWorkspace>;
  full: boolean;
  behind?: boolean;
}) {
  const { open, show, light, theme, mobile, resize, tab, select } = state;
  const { item, settings, example } = props;
  const settingsButton = useRef<HTMLButtonElement>(null);
  const background = item.background;
  function action(
    label: string,
    icon: ReactNode,
    click: () => void,
    pressed?: boolean,
  ) {
    return (
      <Tip label={label}>
        <button
          className="ok-icon"
          aria-label={label}
          onClick={click}
          aria-pressed={pressed}
        >
          {icon}
        </button>
      </Tip>
    );
  }
  return (
    <Tabs.Root
      className="ok-box ok-workspace"
      value={tab}
      onValueChange={select}
    >
      <div className="ok-bar">
        <Tabs.List className="ok-tabs" aria-label="Component view">
          <Tabs.Trigger value="preview">
            <Eye />
            Preview
          </Tabs.Trigger>
          <Tabs.Trigger value="usage">
            <CodeXml />
            Usage
          </Tabs.Trigger>
        </Tabs.List>
        <div className="ok-tools">
          {tab === "preview" && (
            <>
              {!background &&
                action(
                  light ? "Dark background" : "Light background",
                  light ? <Moon /> : <Sun />,
                  () => theme(!light),
                  light,
                )}
              {action(
                mobile ? "Desktop preview" : "Mobile preview",
                mobile ? <Monitor /> : <Smartphone />,
                () => resize(!mobile),
                mobile,
              )}
              <Tip label="Customize">
                <button
                  className="ok-icon"
                  ref={settingsButton}
                  aria-label="Customize"
                  aria-expanded={open}
                  onClick={() => show(!open)}
                >
                  <SlidersHorizontal />
                </button>
              </Tip>
              <span className="ok-divider" />
            </>
          )}
          {full ? (
            <Tip label="Exit fullscreen">
              <Dialog.Close asChild>
                <button className="ok-icon" aria-label="Exit fullscreen">
                  <Minimize2 />
                </button>
              </Dialog.Close>
            </Tip>
          ) : (
            <Tip label="Fullscreen">
              <Dialog.Trigger asChild>
                <button className="ok-icon" aria-label="Fullscreen">
                  <Maximize2 />
                </button>
              </Dialog.Trigger>
            </Tip>
          )}
        </div>
      </div>
      <Tabs.Content
        value="preview"
        className="ok-stage"
        data-open={open}
        data-mobile={mobile}
      >
        <div
          className="ok-surface"
          data-graphic={item.graphic ? settings.surface : undefined}
        >
          <div
            className={
              "ok-scene " +
              (light ? "ok-light " : "") +
              (background ? "" : "ok-dots")
            }
          >
            {!behind && <ComponentPreview item={item} settings={settings} />}
          </div>
        </div>
        {open && !behind && (
          <Customize
            {...props}
            close={() => {
              show(false);
              settingsButton.current?.focus();
            }}
          />
        )}
      </Tabs.Content>
      <Tabs.Content value="usage" className="ok-usage">
        <Snippet code={example} file="example.tsx" />
      </Tabs.Content>
    </Tabs.Root>
  );
}
export function Playground(props: Props) {
  const [full, set] = useState(false);
  const state = useWorkspace();
  return (
    <Dialog.Root open={full} onOpenChange={set}>
      <Workspace state={state} props={props} full={false} behind={full} />
      <Dialog.Portal>
        <Dialog.Content
          aria-describedby={undefined}
          className="ok-fullscreen ok-ui"
        >
          <Dialog.Title className="ok-visually-hidden">
            {props.item.title} playground
          </Dialog.Title>
          <Workspace state={state} props={props} full />
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
