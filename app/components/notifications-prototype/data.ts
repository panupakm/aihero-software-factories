// PROTOTYPE — throwaway. Answers "How the inbox looks and behaves" (wayfinder #11).
// In-memory fake Notifications built from the 10-event catalogue (#6), picked by
// the current person's role. No persistence: read state lives in React state.

export type NotificationKind =
  | "purchase-receipt"
  | "refund-request-received"
  | "refund-request-opened"
  | "refund-request-decided"
  | "refund-issued-or-failed"
  | "seat-claimed"
  | "new-enrollment"
  | "new-comment"
  | "reply"
  | "lesson-video";

export type FakeNotification = {
  id: number;
  kind: NotificationKind;
  title: string;
  body: string;
  href: string;
  minutesAgo: number;
  read: boolean;
  /** Mandatory = about money; always emailed, can't be switched off. */
  mandatory: boolean;
};

let nextId = 1;
function n(
  kind: NotificationKind,
  title: string,
  body: string,
  href: string,
  minutesAgo: number,
  read = false
): FakeNotification {
  const mandatory = [
    "purchase-receipt",
    "refund-request-received",
    "refund-request-decided",
    "refund-issued-or-failed",
  ].includes(kind);
  return { id: nextId++, kind, title, body, href, minutesAgo, read, mandatory };
}

export function fakeNotificationsFor(
  role: string | null,
  isTeamAdmin: boolean
): FakeNotification[] {
  nextId = 1;
  if (!role) return [];

  if (role === "admin") {
    return [
      n(
        "refund-request-opened",
        "New Refund Request",
        "Priya Shah asked for a refund on “TypeScript Deep Dive”: “The pace was too fast for me.”",
        "/admin/refunds",
        4
      ),
      n(
        "refund-request-opened",
        "New Refund Request",
        "Acme Corp's Team Licence (10 Seats, 3 claimed) for “React Patterns”.",
        "/admin/refunds",
        95
      ),
      n(
        "refund-request-opened",
        "New Refund Request",
        "Tom Okafor asked for a refund on “SQL for Humans”.",
        "/admin/refunds",
        60 * 26,
        true
      ),
    ];
  }

  if (role === "instructor") {
    return [
      n(
        "new-comment",
        "New Comment on “Generics 101”",
        "Lena Fischer: “Why does the constraint need `extends keyof T` here?”",
        "/instructor/questions",
        12
      ),
      n(
        "new-enrollment",
        "New Enrollment",
        "Marco Rossi enrolled on “TypeScript Deep Dive”.",
        "/instructor",
        48
      ),
      n(
        "new-comment",
        "New Comment on “Mapped Types”",
        "Ahmed Ali: “Great lesson, the diagram really helped.”",
        "/instructor/questions",
        60 * 5
      ),
      n(
        "new-enrollment",
        "New Enrollment",
        "3 Students enrolled on “React Patterns” through Acme Corp's Team Licence.",
        "/instructor",
        60 * 30,
        true
      ),
    ];
  }

  // Student (and Team Admin, who is a Student with a Team Licence)
  const list: FakeNotification[] = [
    n(
      "reply",
      "Reply to your Comment",
      "Sarah Chen (Instructor) replied on “Generics 101”: “Good question! `keyof T` restricts K to…”",
      "/courses",
      7
    ),
    n(
      "lesson-video",
      "New lesson: “Conditional Types”",
      "A new video is up on “TypeScript Deep Dive”.",
      "/courses",
      60 * 3
    ),
    n(
      "refund-request-decided",
      "Refund Request approved",
      "Your Refund Request for “SQL for Humans” was approved. Note from Cadence: “Sorry it wasn't a fit.”",
      "/settings",
      60 * 20
    ),
    n(
      "refund-request-received",
      "Refund Request received",
      "We've received your Refund Request for “SQL for Humans”. We'll email you when it's decided.",
      "/settings",
      60 * 50,
      true
    ),
    n(
      "purchase-receipt",
      "Receipt: TypeScript Deep Dive",
      "You paid $49.00. Your Enrollment is ready.",
      "/settings",
      60 * 24 * 6,
      true
    ),
  ];

  if (isTeamAdmin) {
    list.splice(
      1,
      0,
      n(
        "seat-claimed",
        "Seat claimed",
        "Jordan Lee claimed a Seat on “React Patterns”. 6 of 10 Seats are now claimed.",
        "/team",
        35
      )
    );
  }

  return list;
}

export function timeAgo(minutes: number): string {
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  return `${Math.floor(hours / 24)}d ago`;
}

export function isToday(minutes: number) {
  return minutes < 60 * 24;
}
