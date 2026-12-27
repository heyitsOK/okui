import {
  useRef,
  useState,
  useEffect,
  type ReactElement,
  type ReactNode,
} from "react";
import * as Dropdown from "@radix-ui/react-dropdown-menu";
import * as Select from "@radix-ui/react-select";
import * as Tooltip from "@radix-ui/react-tooltip";
import {
  ArrowUpRight,
  Check,
  ChevronDown,
  Copy,
  Link2,
  CircleAlert,
} from "lucide-react";

// The counter of the o and the bend of the U use matching curves.
export function GitHubLink({ href, label }: { href: string; label: string }) {
  return (
    <Tip label={label}>
      <a
        className="ok-icon"
        href={href}
        aria-label={label}
        target="_blank"
        rel="noreferrer"
      >
        <GitHubIcon />
      </a>
    </Tip>
  );
}

function GitHubIcon() {
  return (
    <svg aria-hidden="true" width="16" height="16" viewBox="0 0 16 16" fill="currentColor">
      <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82A7.65 7.65 0 0 1 8 3.86c.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0 0 16 8c0-4.42-3.58-8-8-8Z" />
    </svg>
  );
}

export function Wordmark() {
  return (
    <svg
      className="ok-mark"
      aria-hidden="true"
      viewBox="0 0 120 44"
      fill="currentColor"
    >
      <path
        fillRule="evenodd"
        d="M16.75 10.5a16.75 16.75 0 1 1 0 33.5 16.75 16.75 0 0 1 0-33.5Zm0 9a7.75 7.75 0 1 0 0 15.5 7.75 7.75 0 0 0 0-15.5Z"
      />
      <path d="M36 1h9.5v23L56 11.25h11.75L54.7 26.4 68.5 43H56.2L45.5 29.4V43H36z" />
      <path
        transform="translate(2)"
        d="M68.5 1H78v25.2c0 5.45 3.2 8.55 8.25 8.55s8.25-3.1 8.25-8.55V1h9.5v25.6C104 37.5 97.05 44 86.25 44S68.5 37.5 68.5 26.6ZM108.5 1h9.5v42h-9.5z"
      />
    </svg>
  );
}

export function Tip({
  label,
  children,
}: {
  label: string;
  children: ReactElement;
}) {
  return (
    <Tooltip.Root>
      <Tooltip.Trigger asChild>{children}</Tooltip.Trigger>
      <Tooltip.Portal>
        <Tooltip.Content
          className="ok-tip"
          sideOffset={7}
          collisionPadding={12}
        >
          {label}
        </Tooltip.Content>
      </Tooltip.Portal>
    </Tooltip.Root>
  );
}

// The menu lives in a portal. Keep its background out of the tab order
// while Radix hides that background from the accessibility tree.
function useMenuFocus() {
  const trigger = useRef<HTMLButtonElement>(null);
  const [open, onOpenChange] = useState(false);
  useEffect(() => {
    if (!open) return;
    const surface = trigger.current?.closest<HTMLElement>("body > *");
    if (!surface || surface.inert) return;
    surface.inert = true;
    return () => {
      surface.inert = false;
    };
  }, [open]);
  return { trigger, onOpenChange };
}

type Choice = { value: string; label: string; color?: string };
export function Picker({
  label,
  value,
  options,
  onChange,
  icon,
}: {
  label: string;
  value: string;
  options: Choice[];
  onChange: (value: string) => void;
  icon?: ReactNode;
}) {
  const menu = useMenuFocus();
  return (
    <Select.Root
      value={value}
      onValueChange={onChange}
      onOpenChange={menu.onOpenChange}
    >
      <Select.Trigger
        ref={menu.trigger}
        className="ok-picker select-trigger"
        aria-label={label}
      >
        {icon}
        <Select.Value placeholder="Custom" />
        <Select.Icon asChild>
          <ChevronDown className="ok-chevron" />
        </Select.Icon>
      </Select.Trigger>
      <Select.Portal>
        <Select.Content
          className="ok-menu"
          position="popper"
          sideOffset={6}
          collisionPadding={12}
          align="end"
        >
          <Select.Viewport>
            {options.map((o) => (
              <Select.Item className="ok-option" key={o.value} value={o.value}>
                <Select.ItemText>
                  {o.color && (
                    <span
                      className="ok-dot"
                      style={{ backgroundColor: o.color }}
                    />
                  )}
                  {o.label}
                </Select.ItemText>
                <Select.ItemIndicator>
                  <Check />
                </Select.ItemIndicator>
              </Select.Item>
            ))}
          </Select.Viewport>
        </Select.Content>
      </Select.Portal>
    </Select.Root>
  );
}

function useCopy() {
  const [result, report] = useState("");
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  async function copy(value: string, recipient?: string) {
    const tab = recipient ? window.open("about:blank", "_blank") : null;
    if (tab) tab.opener = null;
    try {
      await navigator.clipboard.writeText(value);
      if (tab && recipient) tab.location.replace(recipient);
      report(
        recipient && !tab ? "Copied. Allow pop-ups to open the app." : "Copied",
      );
    } catch {
      tab?.close();
      report("Copy failed. Check clipboard permissions.");
    }
    clearTimeout(timer.current);
    timer.current = window.setTimeout(() => report(""), 1800);
  }
  return { result, copy };
}
export function CopyAction({
  label,
  value,
  link = false,
  inline = false,
}: {
  label: string;
  value: string;
  link?: boolean;
  inline?: boolean;
}) {
  const { result, copy } = useCopy();
  const Icon = result
    ? result === "Copied"
      ? Check
      : CircleAlert
    : link
      ? Link2
      : Copy;
  return (
    <span className="ok-feedback">
      <Tip label={label}>
        <button
          className={inline ? "ok-action" : "ok-icon"}
          aria-label={label}
          data-copied={result === "Copied"}
          onClick={() => copy(value)}
        >
          <Icon />
          {inline && label}
        </button>
      </Tip>
      <span className="ok-result" role="status">
        {result}
      </span>
    </span>
  );
}
export function AgentActions({ prompt }: { prompt: string }) {
  const { result, copy } = useCopy();
  const menu = useMenuFocus();
  return (
    <div className="ok-agents ok-feedback">
      <button onClick={() => copy(prompt)}>
        {result === "Copied" ? <Check /> : <Copy />}Copy for AI
      </button>
      <Dropdown.Root onOpenChange={menu.onOpenChange}>
        <Dropdown.Trigger
          ref={menu.trigger}
          aria-label="Copy and open in an assistant"
        >
          <ChevronDown />
        </Dropdown.Trigger>
        <Dropdown.Portal>
          <Dropdown.Content
            align="end"
            sideOffset={6}
            collisionPadding={12}
            className="ok-menu"
          >
            {Object.entries({
              Codex: "https://chatgpt.com/codex",
              Claude: "https://claude.ai/new",
            }).map(([name, url]) => (
              <Dropdown.Item
                className="ok-option"
                key={name}
                onSelect={() => copy(prompt, url)}
              >
                Copy &amp; open {name}
                <ArrowUpRight />
              </Dropdown.Item>
            ))}
            <Dropdown.Label className="ok-hint">
              Paste the prompt into a new chat.
            </Dropdown.Label>
          </Dropdown.Content>
        </Dropdown.Portal>
      </Dropdown.Root>
      <span className="ok-result" role="status">
        {result}
      </span>
    </div>
  );
}
