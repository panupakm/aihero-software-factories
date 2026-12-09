// PROTOTYPE — throwaway. Three structurally different inboxes for wayfinder #11
// ("How the inbox looks and behaves"), switched by ?variant= on any app page.
//   A — Bell + popover in the sidebar header. Click an item = read + go.
//   B — "Notifications" sidebar item with a badge, opening a full page
//       (/notifications-prototype) with tabs and Today/Earlier groups.
//   C — Bell over the content, opening a right-hand slide-over grouped by
//       topic; everything shown is marked read when the panel closes.
import { useState, useEffect, useRef } from "react";
import { NavLink, useNavigate, useSearchParams, Link } from "react-router";
import {
  Bell,
  BellDot,
  CheckCheck,
  Mail,
  MessageSquare,
  Receipt,
  UserPlus,
  Video,
  Ticket,
  X,
  Inbox,
} from "lucide-react";
import { cn } from "~/lib/utils";
import { useInbox } from "./state";
import {
  timeAgo,
  isToday,
  type FakeNotification,
  type NotificationKind,
} from "./data";

export const VARIANTS = [
  { key: "A", name: "Bell + popover" },
  { key: "B", name: "Sidebar item + full page" },
  { key: "C", name: "Slide-over, read on close" },
] as const;

export type VariantKey = (typeof VARIANTS)[number]["key"];

export function useVariant(): VariantKey {
  const [params] = useSearchParams();
  const v = params.get("variant");
  return v === "B" || v === "C" ? v : "A";
}

/** Keep ?variant= on every link so the choice survives navigation. */
function useWithVariant() {
  const variant = useVariant();
  return (href: string) =>
    `${href}${href.includes("?") ? "&" : "?"}variant=${variant}`;
}

function KindIcon({ kind }: { kind: NotificationKind }) {
  const cls = "size-4";
  switch (kind) {
    case "reply":
    case "new-comment":
      return <MessageSquare className={cls} />;
    case "lesson-video":
      return <Video className={cls} />;
    case "seat-claimed":
      return <Ticket className={cls} />;
    case "new-enrollment":
      return <UserPlus className={cls} />;
    default:
      return <Receipt className={cls} />;
  }
}

function EmailedTag() {
  return (
    <span
      title="About money: always emailed too"
      className="inline-flex items-center gap-1 rounded bg-muted px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground"
    >
      <Mail className="size-3" /> Also emailed
    </span>
  );
}

function Row({
  item,
  onOpen,
  compact,
}: {
  item: FakeNotification;
  onOpen: (item: FakeNotification) => void;
  compact?: boolean;
}) {
  return (
    <button
      onClick={() => onOpen(item)}
      className={cn(
        "flex w-full gap-3 border-b px-4 text-left transition-colors last:border-b-0 hover:bg-accent",
        compact ? "py-2.5" : "py-3.5",
        !item.read && "bg-primary/5"
      )}
    >
      <div
        className={cn(
          "mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-full",
          item.mandatory
            ? "bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300"
            : "bg-muted text-muted-foreground"
        )}
      >
        <KindIcon kind={item.kind} />
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <span
            className={cn(
              "truncate text-sm",
              item.read ? "font-normal" : "font-semibold"
            )}
          >
            {item.title}
          </span>
          {!item.read && (
            <span className="size-2 shrink-0 rounded-full bg-primary" />
          )}
        </div>
        <p
          className={cn(
            "text-xs text-muted-foreground",
            compact ? "line-clamp-2" : ""
          )}
        >
          {item.body}
        </p>
        <div className="mt-1 flex items-center gap-2 text-[11px] text-muted-foreground">
          {timeAgo(item.minutesAgo)}
          {item.mandatory && <EmailedTag />}
        </div>
      </div>
    </button>
  );
}

function Empty({ text }: { text: string }) {
  return (
    <div className="flex flex-col items-center gap-2 px-6 py-10 text-center text-sm text-muted-foreground">
      <Inbox className="size-8 opacity-40" />
      {text}
    </div>
  );
}

function CountBadge({ n }: { n: number }) {
  if (n === 0) return null;
  return (
    <span className="ml-auto min-w-5 rounded-full bg-primary px-1.5 text-center text-[11px] font-semibold leading-5 text-primary-foreground">
      {n > 9 ? "9+" : n}
    </span>
  );
}

// ─── Variant A: bell + popover in the sidebar header ───

export function VariantASidebarSlot() {
  const { items, unread, markRead, markAllRead } = useInbox();
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();
  const withVariant = useWithVariant();
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node))
        setOpen(false);
    };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [open]);

  return (
    <div ref={ref} className="relative">
      <button
        onClick={() => setOpen((o) => !o)}
        title="Notifications"
        className="relative rounded-md p-1.5 text-sidebar-foreground/70 transition-colors hover:bg-sidebar-accent"
      >
        {unread > 0 ? (
          <BellDot className="size-5" />
        ) : (
          <Bell className="size-5" />
        )}
        {unread > 0 && (
          <span className="absolute -right-1 -top-1 min-w-4 rounded-full bg-primary px-1 text-center text-[10px] font-bold leading-4 text-primary-foreground">
            {unread}
          </span>
        )}
      </button>
      {open && (
        <div className="absolute left-0 top-10 z-40 w-96 overflow-hidden rounded-lg border bg-popover text-popover-foreground shadow-xl">
          <div className="flex items-center justify-between border-b px-4 py-2.5">
            <span className="text-sm font-semibold">Notifications</span>
            <button
              onClick={markAllRead}
              disabled={unread === 0}
              className="flex items-center gap-1 text-xs text-primary disabled:opacity-40"
            >
              <CheckCheck className="size-3.5" /> Mark all as read
            </button>
          </div>
          <div className="max-h-[28rem] overflow-y-auto">
            {items.length === 0 ? (
              <Empty text="You're all caught up. Notifications about your courses and purchases show up here." />
            ) : (
              items.map((item) => (
                <Row
                  key={item.id}
                  item={item}
                  compact
                  onOpen={(i) => {
                    markRead(i.id);
                    setOpen(false);
                    navigate(withVariant(i.href));
                  }}
                />
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}

// ─── Variant B: sidebar nav item + full page ───

export function VariantBNavItem() {
  const { unread } = useInbox();
  const withVariant = useWithVariant();
  return (
    <NavLink
      to={withVariant("/notifications-prototype")}
      className={({ isActive }) =>
        cn(
          "flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors",
          isActive
            ? "bg-sidebar-accent text-sidebar-accent-foreground"
            : "text-sidebar-foreground/70 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
        )
      }
    >
      <Bell className="size-4" />
      Notifications
      <CountBadge n={unread} />
    </NavLink>
  );
}

export function VariantBPage() {
  const { items, unread, markRead, markAllRead } = useInbox();
  const [tab, setTab] = useState<"all" | "unread">("all");
  const navigate = useNavigate();
  const withVariant = useWithVariant();
  const shown = tab === "unread" ? items.filter((i) => !i.read) : items;
  const today = shown.filter((i) => isToday(i.minutesAgo));
  const earlier = shown.filter((i) => !isToday(i.minutesAgo));

  const open = (i: FakeNotification) => {
    markRead(i.id);
    navigate(withVariant(i.href));
  };

  return (
    <div className="mx-auto max-w-2xl p-8">
      <div className="mb-6 flex items-end justify-between">
        <div>
          <h1 className="text-3xl font-bold">Notifications</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {unread} unread ·{" "}
            <Link
              to={withVariant("/settings")}
              className="underline underline-offset-2"
            >
              Choose what gets emailed or pushed
            </Link>
          </p>
        </div>
        <button
          onClick={markAllRead}
          disabled={unread === 0}
          className="flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-sm disabled:opacity-40"
        >
          <CheckCheck className="size-4" /> Mark all as read
        </button>
      </div>

      <div className="mb-4 flex gap-1 border-b">
        {(["all", "unread"] as const).map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={cn(
              "-mb-px border-b-2 px-3 py-2 text-sm capitalize",
              tab === t
                ? "border-primary font-semibold"
                : "border-transparent text-muted-foreground"
            )}
          >
            {t}
          </button>
        ))}
      </div>

      {shown.length === 0 ? (
        <Empty
          text={tab === "unread" ? "Nothing unread." : "No Notifications yet."}
        />
      ) : (
        [
          ["Today", today],
          ["Earlier", earlier],
        ].map(([label, group]) =>
          (group as FakeNotification[]).length === 0 ? null : (
            <section key={label as string} className="mb-6">
              <h2 className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                {label as string}
              </h2>
              <div className="overflow-hidden rounded-lg border">
                {(group as FakeNotification[]).map((item) => (
                  <Row key={item.id} item={item} onOpen={open} />
                ))}
              </div>
            </section>
          )
        )
      )}
    </div>
  );
}

// ─── Variant C: floating bell + right slide-over, read on close ───

const TOPICS: { label: string; kinds: NotificationKind[] }[] = [
  {
    label: "Money",
    kinds: [
      "purchase-receipt",
      "refund-request-received",
      "refund-request-decided",
      "refund-issued-or-failed",
      "refund-request-opened",
    ],
  },
  { label: "Discussion", kinds: ["reply", "new-comment"] },
  { label: "Courses", kinds: ["lesson-video", "new-enrollment"] },
  { label: "Team", kinds: ["seat-claimed"] },
];

export function VariantCOverlay() {
  const { items, unread, markAllRead } = useInbox();
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();
  const withVariant = useWithVariant();

  const close = () => {
    setOpen(false);
    markAllRead(); // seen = read
  };

  return (
    <>
      <button
        onClick={() => setOpen(true)}
        title="Notifications"
        className="fixed right-6 top-4 z-30 flex items-center gap-2 rounded-full border bg-background px-3 py-1.5 text-sm shadow-sm hover:bg-accent"
      >
        <Bell className="size-4" />
        {unread > 0 ? `${unread} new` : "Notifications"}
      </button>

      {open && (
        <div className="fixed inset-0 z-40 flex justify-end">
          <div className="absolute inset-0 bg-black/30" onClick={close} />
          <aside className="relative flex h-full w-[26rem] flex-col border-l bg-background shadow-2xl">
            <div className="flex items-center justify-between border-b px-5 py-4">
              <div>
                <div className="text-base font-semibold">Notifications</div>
                <div className="text-xs text-muted-foreground">
                  Everything here is marked read when you close this panel.
                </div>
              </div>
              <button
                onClick={close}
                className="rounded-md p-1 hover:bg-accent"
                title="Close"
              >
                <X className="size-5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto">
              {items.length === 0 ? (
                <Empty text="You're all caught up." />
              ) : (
                TOPICS.map((topic) => {
                  const group = items.filter((i) =>
                    topic.kinds.includes(i.kind)
                  );
                  if (group.length === 0) return null;
                  return (
                    <section key={topic.label}>
                      <h3 className="sticky top-0 bg-muted/80 px-5 py-1.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground backdrop-blur">
                        {topic.label}
                      </h3>
                      {group.map((item) => (
                        <Row
                          key={item.id}
                          item={item}
                          onOpen={(i) => {
                            close();
                            navigate(withVariant(i.href));
                          }}
                        />
                      ))}
                    </section>
                  );
                })
              )}
            </div>
          </aside>
        </div>
      )}
    </>
  );
}

// ─── Floating variant switcher (prototype chrome, not part of the design) ───

export function PrototypeSwitcher() {
  const variant = useVariant();
  const [params, setParams] = useSearchParams();
  const { items, unread, reset } = useInbox();
  const idx = VARIANTS.findIndex((v) => v.key === variant);

  const go = (delta: number) => {
    const next = VARIANTS[(idx + delta + VARIANTS.length) % VARIANTS.length];
    const p = new URLSearchParams(params);
    p.set("variant", next.key);
    setParams(p, { replace: true });
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (
        t.closest("input, textarea, [contenteditable]") ||
        (e.key !== "ArrowLeft" && e.key !== "ArrowRight")
      )
        return;
      go(e.key === "ArrowLeft" ? -1 : 1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  if (import.meta.env.PROD) return null;

  return (
    <div className="fixed bottom-4 left-1/2 z-[60] flex -translate-x-1/2 items-center gap-3 rounded-full bg-zinc-900 px-4 py-2 text-sm text-white shadow-2xl ring-2 ring-fuchsia-500">
      <button onClick={() => go(-1)} className="px-1 hover:text-fuchsia-300">
        ←
      </button>
      <span className="font-mono">
        {variant} ({VARIANTS[idx].name})
      </span>
      <button onClick={() => go(1)} className="px-1 hover:text-fuchsia-300">
        →
      </button>
      <span className="border-l border-zinc-600 pl-3 text-xs text-zinc-300">
        state: {unread}/{items.length} unread
      </span>
      <button
        onClick={reset}
        className="text-xs text-fuchsia-300 underline"
        title="Reset fake inbox"
      >
        reset
      </button>
    </div>
  );
}
