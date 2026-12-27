import { and, count, eq, inArray, isNull, ne, sql } from "drizzle-orm";
import type { SQL } from "drizzle-orm";
import { NextResponse } from "next/server";
import { getDb } from "@mailflare/plugin-sdk/host/db";
import { messageAttachments, messages } from "@mailflare/plugin-sdk/host/db/schema";
import { appGate } from "@mailflare/plugin-sdk/host/lib/apps/gate";
import { getCurrentUser } from "@mailflare/plugin-sdk/host/lib/auth/cookies";
import { getEnv } from "@mailflare/plugin-sdk/host/lib/cloudflare";
import { getDriveStorageLimit } from "@mailflare/plugin-sdk/host/lib/drive/storage";
import { draftsVisibleTo } from "@mailflare/plugin-sdk/host/lib/email/draft-access";
import { getMailboxAccessLevel, listAccessibleMailboxIds } from "@mailflare/plugin-sdk/host/lib/mailboxes/access";

/** Returns storage usage for the selected mailbox or all accessible mailboxes combined. */
async function getHandler(request: Request) {
	const env = getEnv();
	const user = await getCurrentUser(env, request);
	if (!user) {
		return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
	}

	const url = new URL(request.url);
	const mailboxId = url.searchParams.get("mailboxId")?.trim() || null;
	const db = getDb(env);
	const conditions: SQL[] = [];

	if (mailboxId) {
		const access = await getMailboxAccessLevel(db, user, mailboxId);
		if (!access?.canRead) {
			return NextResponse.json({ error: "Mailbox not found" }, { status: 404 });
		}
		conditions.push(eq(messages.mailboxId, mailboxId));
	} else {
		const accessibleIds = await listAccessibleMailboxIds(db, user);
		if (accessibleIds.length > 0) {
			conditions.push(inArray(messages.mailboxId, accessibleIds));
		} else {
			conditions.push(eq(messages.userId, user.id));
		}
	}

	conditions.push(draftsVisibleTo(user.id));
	conditions.push(ne(messages.status, "template"));
	const scope = and(...conditions);

	const [[messageStats], [attachmentStats], limitBytes] = await Promise.all([
		db
			.select({
				messageCount: count(),
				messagesBytes: sql<number>`coalesce(sum(coalesce(length(${messages.textBody}), 0) + coalesce(length(${messages.htmlBody}), 0)), 0)`,
			})
			.from(messages)
			.where(scope),
		db
			.select({
				attachmentsBytes: sql<number>`coalesce(sum(${messageAttachments.size}), 0)`,
			})
			.from(messageAttachments)
			.innerJoin(messages, eq(messageAttachments.messageId, messages.id))
			.where(and(scope, isNull(messageAttachments.trashedAt))),
		getDriveStorageLimit(env),
	]);

	const messagesBytes = Number(messageStats?.messagesBytes ?? 0);
	const attachmentsBytes = Number(attachmentStats?.attachmentsBytes ?? 0);
	const response = NextResponse.json({
		usedBytes: messagesBytes + attachmentsBytes,
		messagesBytes,
		attachmentsBytes,
		messageCount: Number(messageStats?.messageCount ?? 0),
		limitBytes,
	});
	response.headers.set("Cache-Control", "private, max-age=30");
	return response;
}

export const GET = appGate("app-email", getHandler);
