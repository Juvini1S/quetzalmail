import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
	buildMailSearchQuery,
	countActiveMailSearchFilters,
	EMPTY_MAIL_SEARCH_FILTERS,
	parseMailSearchFilters,
} from "../packages/plugin-app-email/src/system/components/mail-search/mail-search-filter-utils.ts";

describe("mail-search-filter-utils", () => {
	it("parses Gmail-style operators, phrases, negations, dates, and preserves extra operators", () => {
		const parsed = parseMailSearchFilters(
			'from:maya to:"sam okoro" subject:"monthly invoice" report "q4 summary" -spam -"flash sale" has:attachment is:unread is:starred after:2026-09-01 before:2026/9/30 label:orders category:promotions',
		);

		assert.deepEqual(parsed, {
			from: "maya",
			to: "sam okoro",
			subject: "monthly invoice",
			includes: 'report "q4 summary"',
			excludes: 'spam "flash sale"',
			hasAttachment: true,
			starred: true,
			read: "unread",
			after: "2026-09-01",
			before: "2026-09-30",
			extra: "label:orders category:promotions",
		});
	});

	it("supports legacy title:, :unread, :read, newer:, and older: aliases", () => {
		const unread = parseMailSearchFilters("title:receipt :unread newer:2026-01-05 older:2026-01-20");
		assert.equal(unread.subject, "receipt");
		assert.equal(unread.read, "unread");
		assert.equal(unread.after, "2026-01-05");
		assert.equal(unread.before, "2026-01-20");

		const read = parseMailSearchFilters("from:billing@example.com :read");
		assert.equal(read.from, "billing@example.com");
		assert.equal(read.read, "read");
	});

	it("serializes structured filters into native QuetzalMail search syntax", () => {
		const query = buildMailSearchQuery({
			...EMPTY_MAIL_SEARCH_FILTERS,
			from: "Alice Smith",
			to: "support@quetzalmail.com",
			subject: "Payment issue",
			includes: "invoice 2026",
			excludes: 'promo "flash sale" -alreadynegated',
			hasAttachment: true,
			read: "unread",
			starred: true,
			after: "2026-10-01",
			before: "2026-12-31",
			extra: "label:billing",
		});

		assert.equal(
			query,
			'from:"Alice Smith" to:support@quetzalmail.com subject:"Payment issue" invoice 2026 -promo -"flash sale" -alreadynegated has:attachment is:unread is:starred after:2026-10-01 before:2026-12-31 label:billing',
		);
	});

	it("round-trips cleanly through parse -> build -> parse", () => {
		const initial = 'from:support@quetzalmail.com subject:"Order 42" urgent -newsletter has:attachment is:starred after:2026-05-01 label:vip';
		const parsed1 = parseMailSearchFilters(initial);
		const rebuilt = buildMailSearchQuery(parsed1);
		const parsed2 = parseMailSearchFilters(rebuilt);
		assert.deepEqual(parsed2, parsed1);
	});

	it("counts only structured filters, ignoring plain text searches", () => {
		assert.equal(countActiveMailSearchFilters(""), 0);
		assert.equal(countActiveMailSearchFilters("invoice quarterly"), 0);
		assert.equal(countActiveMailSearchFilters("from:maya invoice"), 1);
		assert.equal(countActiveMailSearchFilters("from:maya has:attachment is:unread -promo after:2026-01-01"), 5);
	});
});
