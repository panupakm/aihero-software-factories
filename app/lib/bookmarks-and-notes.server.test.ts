import { beforeEach, describe, expect, it } from "vitest";
import { createTestDb, seedBaseData } from "~/test/setup";
import * as schema from "~/db/schema";
import { UserRole } from "~/db/schema";
import {
  getNote,
  isBookmarked,
  listBookmarks,
  listNotes,
  saveNote,
  toggleBookmark,
} from "./bookmarks-and-notes.server";
import { fakeNotifications } from "./notifications.fake.server";
import { approveRefundRequest, raiseRefundRequest } from "./refunds.server";

const MONDAY = new Date("2026-10-05T12:00:00.000Z");
const TUESDAY = new Date("2026-10-06T12:00:00.000Z");
const WEDNESDAY = new Date("2026-10-07T12:00:00.000Z");

let db: ReturnType<typeof createTestDb>;
let base: ReturnType<typeof seedBaseData>;
let studentId: number;
let otherStudentId: number;
let first: number;
let second: number;

beforeEach(() => {
  db = createTestDb();
  base = seedBaseData(db);
  studentId = base.user.id;
  otherStudentId = addUser("Other", UserRole.Student);

  const module = db
    .insert(schema.modules)
    .values({ courseId: base.course.id, title: "Basics", position: 1 })
    .returning()
    .get();
  [first, second] = ["First", "Second"].map(
    (title, index) =>
      db
        .insert(schema.lessons)
        .values({ moduleId: module.id, title, position: index + 1 })
        .returning()
        .get().id
  );
});

function addUser(name: string, role: UserRole) {
  return db
    .insert(schema.users)
    .values({ name, email: `${name.toLowerCase()}@example.com`, role })
    .returning()
    .get().id;
}

describe("toggling a Bookmark", () => {
  it("adds it, then removes it", () => {
    expect(toggleBookmark(db, studentId, first, MONDAY)).toBe(true);
    expect(isBookmarked(db, studentId, first)).toBe(true);

    expect(toggleBookmark(db, studentId, first, TUESDAY)).toBe(false);
    expect(isBookmarked(db, studentId, first)).toBe(false);
  });

  it("leaves other Students and other Lessons alone", () => {
    toggleBookmark(db, studentId, first, MONDAY);
    toggleBookmark(db, studentId, second, MONDAY);
    toggleBookmark(db, otherStudentId, first, MONDAY);

    toggleBookmark(db, studentId, first, TUESDAY);

    expect(isBookmarked(db, studentId, second)).toBe(true);
    expect(isBookmarked(db, otherStudentId, first)).toBe(true);
  });

  it("is refused a duplicate by the database", () => {
    toggleBookmark(db, studentId, first, MONDAY);

    expect(() =>
      db
        .insert(schema.bookmarks)
        .values({ userId: studentId, lessonId: first })
        .run()
    ).toThrow(/UNIQUE/);
  });
});

describe("saving a Note", () => {
  it("creates it with the body trimmed", () => {
    expect(saveNote(db, studentId, first, "  # my *note*\n", MONDAY)).toEqual({
      ok: true,
    });

    expect(getNote(db, studentId, first)).toMatchObject({
      body: "# my *note*",
      createdAt: MONDAY.toISOString(),
      updatedAt: MONDAY.toISOString(),
    });
  });

  it("replaces the body and moves only the last edited time on", () => {
    saveNote(db, studentId, first, "Draft", MONDAY);
    saveNote(db, studentId, first, "Final", TUESDAY);

    expect(getNote(db, studentId, first)).toMatchObject({
      body: "Final",
      createdAt: MONDAY.toISOString(),
      updatedAt: TUESDAY.toISOString(),
    });
    expect(listNotes(db, studentId)).toHaveLength(1);
  });

  it("is refused a duplicate by the database", () => {
    saveNote(db, studentId, first, "Mine", MONDAY);

    expect(() =>
      db
        .insert(schema.notes)
        .values({ userId: studentId, lessonId: first, body: "Again" })
        .run()
    ).toThrow(/UNIQUE/);
  });

  it("accepts exactly 2,000 characters", () => {
    expect(saveNote(db, studentId, first, "a".repeat(2000), MONDAY).ok).toBe(
      true
    );
    expect(getNote(db, studentId, first)?.body).toHaveLength(2000);
  });

  it("refuses more than 2,000 characters and keeps the existing Note", () => {
    saveNote(db, studentId, first, "Short", MONDAY);

    expect(saveNote(db, studentId, first, "a".repeat(2001), TUESDAY)).toEqual({
      ok: false,
      error: "Note must be 2,000 characters or fewer",
    });
    expect(getNote(db, studentId, first)?.body).toBe("Short");
  });

  it("deletes only the Student's own Note when the body is blank", () => {
    saveNote(db, studentId, first, "Mine", MONDAY);
    saveNote(db, otherStudentId, first, "Theirs", MONDAY);

    expect(saveNote(db, studentId, first, "  \n ", TUESDAY).ok).toBe(true);

    expect(getNote(db, studentId, first)).toBeUndefined();
    expect(getNote(db, otherStudentId, first)?.body).toBe("Theirs");
  });
});

describe("the Saved lists", () => {
  it("list only the Student's own Bookmarks, newest first", () => {
    toggleBookmark(db, studentId, second, MONDAY);
    toggleBookmark(db, studentId, first, TUESDAY);
    toggleBookmark(db, otherStudentId, second, WEDNESDAY);

    const rows = listBookmarks(db, studentId);

    expect(rows.map((row) => row.lessonTitle)).toEqual(["First", "Second"]);
    expect(rows[0]).toMatchObject({
      lessonId: first,
      courseTitle: "Test Course",
      courseSlug: "test-course",
    });
  });

  it("list only the Student's own Notes, last edited first", () => {
    saveNote(db, studentId, first, "One", MONDAY);
    saveNote(db, studentId, second, "Two", TUESDAY);
    saveNote(db, studentId, first, "One, edited", WEDNESDAY);
    saveNote(db, otherStudentId, first, "Private", WEDNESDAY);

    const rows = listNotes(db, studentId);

    expect(rows.map((row) => row.body)).toEqual(["One, edited", "Two"]);
    expect(rows[0]).toMatchObject({
      lessonId: first,
      lessonTitle: "First",
      courseTitle: "Test Course",
      courseSlug: "test-course",
    });
  });
});

describe("approving a Refund Request", () => {
  it("keeps the Student's Bookmarks and Notes", async () => {
    const adminId = addUser("Admin", UserRole.Admin);
    const purchase = db
      .insert(schema.purchases)
      .values({
        userId: studentId,
        courseId: base.course.id,
        amountPaid: 7900,
        createdAt: MONDAY.toISOString(),
      })
      .returning()
      .get();
    db.insert(schema.enrollments)
      .values({ userId: studentId, courseId: base.course.id })
      .run();
    toggleBookmark(db, studentId, first, MONDAY);
    saveNote(db, studentId, first, "Keep me", MONDAY);

    const raised = await raiseRefundRequest(
      db,
      purchase.id,
      studentId,
      "It was not what I expected.",
      TUESDAY,
      fakeNotifications()
    );
    if (!raised.ok) throw new Error(raised.error);
    const approved = await approveRefundRequest(
      db,
      raised.refundRequestId,
      adminId,
      null,
      TUESDAY,
      fakeNotifications()
    );

    expect(approved.ok).toBe(true);
    expect(db.select().from(schema.enrollments).all()).toHaveLength(0);
    expect(isBookmarked(db, studentId, first)).toBe(true);
    expect(getNote(db, studentId, first)?.body).toBe("Keep me");
  });
});
