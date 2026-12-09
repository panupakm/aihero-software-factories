// PROTOTYPE — throwaway. Shared in-memory inbox state so the layout's bell and
// the /notifications-prototype page see the same read flags. Lives in the app
// layout, so it survives client-side navigation and resets on full reload.
import { createContext, useContext, useState, type ReactNode } from "react";
import { fakeNotificationsFor, type FakeNotification } from "./data";

type InboxState = {
  items: FakeNotification[];
  unread: number;
  markRead: (id: number) => void;
  markAllRead: () => void;
  reset: () => void;
};

const Ctx = createContext<InboxState | null>(null);

export function InboxProvider({
  role,
  isTeamAdmin,
  children,
}: {
  role: string | null;
  isTeamAdmin: boolean;
  children: ReactNode;
}) {
  const [key, setKey] = useState(`${role}:${isTeamAdmin}`);
  const [items, setItems] = useState(() =>
    fakeNotificationsFor(role, isTeamAdmin)
  );

  // Switching user in the DevUI swaps the fake inbox.
  if (key !== `${role}:${isTeamAdmin}`) {
    setKey(`${role}:${isTeamAdmin}`);
    setItems(fakeNotificationsFor(role, isTeamAdmin));
  }

  const value: InboxState = {
    items,
    unread: items.filter((i) => !i.read).length,
    markRead: (id) =>
      setItems((xs) => xs.map((x) => (x.id === id ? { ...x, read: true } : x))),
    markAllRead: () => setItems((xs) => xs.map((x) => ({ ...x, read: true }))),
    reset: () => setItems(fakeNotificationsFor(role, isTeamAdmin)),
  };

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useInbox() {
  const v = useContext(Ctx);
  if (!v) throw new Error("useInbox outside InboxProvider");
  return v;
}
