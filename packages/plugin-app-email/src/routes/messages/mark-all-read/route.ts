import { and, count, eq, gt, inArray, isNull, lte, ne, notInArray, or } from "drizzle-orm";
import type { SQL } from "drizzle-orm";
import { NextResponse } from "next/server";
import { getDb } from "@mailflare/plugin-sdk/host/db";
import { messages } from "@mailflare/plugin-sdk/host/db/schema";
import { appGate } from "@mailflare/plugin-sdk/host/lib/apps/gate";
import { getCurrentUser } from "@mailflare/plugin-sdk/host/lib/auth/cookies";
import { getEnv } from "@mailflare/plugin-sdk/host/lib/cloudflare";
import { draftsVisibleTo } from "@mailflare/plugin-sdk/host/lib/email/draft-access";
import { hasLabelId } from "@mailflare/plugin-sdk/host/lib/labels/conditions";
import { getMailboxAccessLevel, listAccessibleMailboxIds } from "@mailflare/plugin-sdk/host/lib/mailboxes/access";
import { categoryScopeCondition } from "@mailflare/plugin-sdk/host/lib/promotions/settings";

const MARKABLE_FOLDERS = new Set([
	"inbox",
	"promotions",
	"starred",
	"snoozed",
	"archived",
	"spam",
	"trash",
]);

type MarkAllReadPayload = {
	folder?: unknown;
	mailboxId?: unknown;
	folderId?: unknown;
	labelId?: unknown;
};

/** Marks every unread message in the requested folder (single mailbox or all accessible mailboxes) as read. */
async function postHandler(request: Request) {
	const env = getEnv();
	const user = await getCurrentUser(env, request);
	if (!user) {
		return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
	}

	const payload = (await request.json().catch(() => ({}))) as MarkAllReadPayload;
	const folder = typeof payload.folder === "string" ? payload.folder : "";
	const mailboxId = typeof payload.mailboxId === "string" && payload.mailboxId.trim() ? payload.mailboxId.trim() : null;
	const folderId = typeof payload.folderId === "string" && payload.folderId.trim() ? payload.folderId.trim() : null;
	const labelId = typeof payload.labelId === "string" && payload.labelId.trim() ? payload.labelId.trim() : null;

	if (!MARKABLE_FOLDERS.has(folder) && !folderId && !labelId) {
		return NextResponse.json({ error: "A valid folder is required" }, { status: 400 });
	}

	const db = getDb(env);
	const conditions: SQL[] = [];
	let scopeIds: string[] = [];

	if (mailboxId) {
		const access = await getMailboxAccessLevel(db, user, mailboxId);
		if (!access?.canRead) {
			return NextResponse.json({ error: "Mailbox not found" }, { status: 404 });
		}
		conditions.push(eq(messages.mailboxId, mailboxId));
		scopeIds = [mailboxId];
	} else {
		const accessibleIds = await listAccessibleMailboxIds(db, user);
		scopeIds = accessibleIds;
		if (accessibleIds.length > 0) {
			conditions.push(inArray(messages.mailboxId, accessibleIds));
		} else {
			conditions.push(eq(messages.userId, user.id));
		}
	}

	conditions.push(draftsVisibleTo(user.id));
	conditions.push(ne(messages.status, "template"));
	conditions.push(eq(messages.read, false));

	if (folderId) {
		conditions.push(eq(messages.folderId, folderId));
	} else if (labelId) {
		conditions.push(hasLabelId(labelId));
		conditions.push(notInArray(messages.status, ["trash", "spam", "draft"]));
	} else if (folder === "inbox" || folder === "promotions") {
		conditions.push(eq(messages.direction, "inbound"));
		conditions.push(eq(messages.status, "received"));
		conditions.push(isNull(messages.folderId));
		conditions.push(or(isNull(messages.snoozedUntil), lte(messages.snoozedUntil, new Date()))!);
		const hidden = await categoryScopeCondition(db, scopeIds, folder === "promotions" ? "promotions" : "inbox");
		if (hidden) conditions.push(hidden);
	} else if (folder === "starred") {
		conditions.push(eq(messages.starred, true));
		conditions.push(notInArray(messages.status, ["trash", "spam"]));
	} else if (folder === "snoozed") {
		conditions.push(eq(messages.status, "received"));
		conditions.push(isNull(messages.folderId));
		conditions.push(gt(messages.snoozedUntil, new Date()));
	} else if (folder === "archived" || folder === "spam" || folder === "trash") {
		conditions.push(eq(messages.status, folder));
	}

	const where = and(...conditions);
	const [before] = await db.select({ n: count() }).from(messages).where(where);
	const updated = before?.n ?? 0;
	if (updated > 0) {
		await db.update(messages).set({ read: true }).where(where);
	}

	return NextResponse.json({ ok: true, updated });
}

export const POST = appGate("app-email", postHandler);
