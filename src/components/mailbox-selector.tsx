"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Check, ChevronDown, ExternalLink, Inbox, LogOut, Settings, ShieldCheck, UserPlus, UserRound, UsersRound } from "@/components/icons";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { alertDialog, confirmDestructive, Skeleton, Tooltip, zLayer } from "@/design-system";
import { useDismissible } from "@/components/use-dismissible";
import { AppsMenu } from "@/components/apps-menu";
import { useLanguage } from "@/components/language-provider";
import { useSelectedMailbox } from "@/components/mailbox-provider";
import { ProgressiveAvatarImage } from "@/components/progressive-avatar-image";
import { isIdentityMailbox } from "@/components/mailbox-provider-utils";
import { getSettingsHref } from "@/components/settings/settings-modal-utils";
import { useMessageCounts } from "@/hooks/use-message-counts";
import { clearCurrentUserCache, fetchCurrentUser } from "@/hooks/use-current-user";
import { getAvatarColorStyle } from "@/lib/avatar-colors";
import { AUTH_SESSION_CHANGED_EVENT } from "@/lib/auth/client";
import { parseAccountIndexFromPath, stripAccountPrefix, withAccountPrefix } from "@/lib/auth/account-path";
import { logoutClientSession } from "@/lib/auth/logout";
import { fetchBrowserAccounts, signOutBrowserAccount, type BrowserAccount } from "@/lib/auth/accounts-client";
import {
	PROFILE_AVATAR_CHANGED_EVENT,
	getProfileAvatarUrl,
} from "@/lib/profile/avatar-client";
import { PROFILE_NAME_CHANGED_EVENT } from "@/lib/profile/name-client";
import type { ProfileAvatarChangedDetail, ProfileNameChangedDetail } from "@/lib/profile/types";
import { MAILBOX_AVATAR_CHANGED_EVENT } from "@/lib/mailboxes/avatar-client";
import type { MailboxAvatarChangedDetail } from "@/lib/mailboxes/avatar-client-types";
import { cn } from "@/lib/utils";
import type {
	AccountAvatarProps,
	MailboxAccountRowProps,
	MailboxSelectorUser,
	MailboxSelectorProps,
} from "./mailbox-selector-types";
import {
	getAccountInitial,
	getMailboxAddress,
	getMailboxName,
	isAdminPath,
} from "./mailbox-selector-utils";

// A server-rendered trigger has no click handler until hydration. Keep it a
// real link for that window so the first click is never lost.
const subscribeNothing = () => () => {};
const hydratedOnClient = () => true;
const hydratedOnServer = () => false;

function AccountAvatar({
	name,
	colorSeed = name,
	hasAvatar = false,
	avatarUrl = "/api/profile/avatar",
	size = "small",
	placeholder = false,
	onAvatarError,
}: AccountAvatarProps) {
	const { t } = useLanguage();
	const sizeClass = size === "large" ? "h-16 w-16 text-xl" : "h-8 w-8 text-sm";
	const iconClass = size === "large" ? "h-7 w-7" : "h-5 w-5";
	const [imageFailed, setImageFailed] = useState(false);
	const [prevImage, setPrevImage] = useState({ avatarUrl, hasAvatar });
	if (avatarUrl !== prevImage.avatarUrl || hasAvatar !== prevImage.hasAvatar) {
		setPrevImage({ avatarUrl, hasAvatar });
		setImageFailed(false);
	}

	if (hasAvatar && !imageFailed) {
		return (
			<ProgressiveAvatarImage
				src={avatarUrl}
				alt={t("account.profilePicture", { name })}
				className={`${sizeClass} shrink-0 rounded-full border border-line object-cover`}
				skipPreview={size === "small"}
				onError={() => {
					setImageFailed(true);
					onAvatarError?.();
				}}
			/>
		);
	}

	// The account name is not the mailbox identity; showing its initial first
	// makes the chip flip (D -> S). Until the mailbox loads, use a neutral icon.
	if (placeholder) {
		return (
			<div
				className={`${sizeClass} flex shrink-0 items-center justify-center rounded-full bg-surface-strong text-fg-muted`}
				aria-hidden="true"
			>
				<UserRound className={iconClass} />
			</div>
		);
	}

	return (
		<div
			className={`${sizeClass} flex shrink-0 items-center justify-center rounded-full bg-primary font-semibold text-on-fill`}
			style={getAvatarColorStyle(colorSeed)}
			aria-hidden="true"
		>
			{getAccountInitial(name)}
		</div>
	);
}

function MailboxAccountRow({ mailbox, unread, avatarUrl, onSelect }: MailboxAccountRowProps) {
	const { t } = useLanguage();
	const name = getMailboxName(mailbox);

	return (
		<button
			type="button"
			onClick={onSelect}
			className="flex w-full items-center gap-3 rounded-xl px-2.5 py-2 text-left transition-colors duration-200 hover:bg-accent-surface active:bg-accent-surface"
		>
			<AccountAvatar
				name={name}
				colorSeed={getMailboxAddress(mailbox)}
				hasAvatar={!!mailbox.hasAvatar || !!avatarUrl}
				avatarUrl={avatarUrl ?? `/api/mailboxes/${mailbox.id}/avatar`}
			/>
			<div className="min-w-0 flex-1">
				<div className="flex items-center gap-1.5">
					<p className="truncate text-sm font-semibold text-fg">{name}</p>
					{mailbox.type === "shared" && (
						<Tooltip label={t("account.sharedInbox")}>
							<span title={t("account.sharedInbox")} aria-label={t("account.sharedInbox")} className="shrink-0 text-accent">
								<UsersRound className="h-3.5 w-3.5" />
							</span>
						</Tooltip>
					)}
				</div>
				<p className="truncate text-xs text-fg-muted">{getMailboxAddress(mailbox)}</p>
			</div>
			{unread > 0 && (
				<span className="rounded-full bg-accent-selected px-2 py-0.5 text-xs font-semibold tabular-nums text-accent-strong">
					{unread > 99 ? "99+" : unread}
				</span>
			)}
		</button>
	);
}

export function MailboxSelector({ initialUser, hideApps }: MailboxSelectorProps = {}) {
	const { t } = useLanguage();
	const { selectedMailbox, setSelectedMailbox, allMailboxes = false, setAllMailboxes, mailboxes, isLoading } = useSelectedMailbox();
	const pathname = usePathname();
	const accountIndex = parseAccountIndexFromPath(pathname);
	const basePathname = stripAccountPrefix(pathname);
	const router = useRouter();
	const [open, setOpen] = useState(false);
	const [user, setUser] = useState<MailboxSelectorUser | null>(initialUser ?? null);
	const [hasAvatar, setHasAvatar] = useState(!!initialUser?.hasAvatar);
	const [prevInitialUser, setPrevInitialUser] = useState(initialUser);
	if (initialUser && initialUser !== prevInitialUser) {
		setPrevInitialUser(initialUser);
		setUser(initialUser);
		setHasAvatar(!!initialUser.hasAvatar);
	}
	const [avatarUrl, setAvatarUrl] = useState("/api/profile/avatar");
	const [mailboxAvatarUrls, setMailboxAvatarUrls] = useState<Record<string, string>>({});
	const [inboxesOpen, setInboxesOpen] = useState(false);
	const [browserAccounts, setBrowserAccounts] = useState<BrowserAccount[]>([]);
	const hydrated = useSyncExternalStore(subscribeNothing, hydratedOnClient, hydratedOnServer);

	useEffect(() => {
		if (!open) return;
		let active = true;
		void fetchBrowserAccounts().then((accounts) => {
			if (active) setBrowserAccounts(accounts);
		});
		return () => {
			active = false;
		};
	}, [open, accountIndex, user?.id]);

	useEffect(() => {
		function onSessionChanged() {
			clearCurrentUserCache();
			void fetchCurrentUser()
				.then((nextUser) => {
					setUser(nextUser);
					setHasAvatar(!!nextUser?.hasAvatar);
				})
				.catch(() => setUser(null));
			void fetchBrowserAccounts().then((accounts) => setBrowserAccounts(accounts));
		}
		window.addEventListener(AUTH_SESSION_CHANGED_EVENT, onSessionChanged);
		return () => window.removeEventListener(AUTH_SESSION_CHANGED_EVENT, onSessionChanged);
	}, []);

	const activeAccount = browserAccounts.find((account) => account.active);
	const activeUserId = activeAccount?.userId ?? user?.id;
	const otherAccounts = browserAccounts.filter(
		(account) => !account.active && account.userId !== activeUserId,
	);
	const ref = useRef<HTMLDivElement>(null);
	const { counts } = useMessageCounts(null, open);

	useDismissible(open, () => setOpen(false), ref);

	useEffect(() => {
		// The landing page passes the account the server already resolved; fetching
		// it again here would duplicate the same /api/auth/me request.
		if (initialUser) return;
		let active = true;
		void fetchCurrentUser()
			.then((user) => {
				if (!active) return;
				setUser(user);
				setHasAvatar(!!user?.hasAvatar);
			})
			.catch(() => { if (active) setUser(null); });
		return () => { active = false; };
	}, [initialUser]);

	useEffect(() => {
		function onAvatarChanged(event: Event) {
			clearCurrentUserCache();
			const detail = (event as CustomEvent<ProfileAvatarChangedDetail>).detail;
			setAvatarUrl(detail?.url ?? getProfileAvatarUrl());
			setHasAvatar(true);
			setMailboxAvatarUrls((current) => {
				const next = { ...current };
				const version = Date.now();
				for (const mailbox of mailboxes) {
					if (isIdentityMailbox(mailbox)) {
						next[mailbox.id] = `/api/mailboxes/${mailbox.id}/avatar?v=${version}`;
					}
				}
				return next;
			});
		}

		window.addEventListener(PROFILE_AVATAR_CHANGED_EVENT, onAvatarChanged);
		return () => window.removeEventListener(PROFILE_AVATAR_CHANGED_EVENT, onAvatarChanged);
	}, [mailboxes]);

	useEffect(() => {
		function onNameChanged(event: Event) {
			clearCurrentUserCache();
			const { name } = (event as CustomEvent<ProfileNameChangedDetail>).detail;
			setUser((current) => current ? { ...current, name } : current);
		}

		window.addEventListener(PROFILE_NAME_CHANGED_EVENT, onNameChanged);
		return () => window.removeEventListener(PROFILE_NAME_CHANGED_EVENT, onNameChanged);
	}, []);

	useEffect(() => {
		function onMailboxAvatarChanged(event: Event) {
			const detail = (event as CustomEvent<MailboxAvatarChangedDetail>).detail;
			if (!detail?.mailboxId || !detail.url) return;
			setMailboxAvatarUrls((current) => ({
				...current,
				[detail.mailboxId]: detail.url,
			}));
		}

		window.addEventListener(MAILBOX_AVATAR_CHANGED_EVENT, onMailboxAvatarChanged);
		return () => window.removeEventListener(MAILBOX_AVATAR_CHANGED_EVENT, onMailboxAvatarChanged);
	}, []);

	if (isLoading && !initialUser) {
		return <Skeleton className="h-10 w-10 rounded-full" />;
	}

	const selectedName = allMailboxes
		? t("account.allInboxes")
		: selectedMailbox
			? getMailboxName(selectedMailbox)
			: user?.name ?? t("account.fallbackName");
	const selectedEmail = allMailboxes
		? user?.email ?? (selectedMailbox ? getMailboxAddress(selectedMailbox) : "")
		: selectedMailbox
			? getMailboxAddress(selectedMailbox)
			: user?.email ?? "";
	const selectedMailboxAvatarUrl = !allMailboxes && selectedMailbox
		? mailboxAvatarUrls[selectedMailbox.id]
		: undefined;
	const selectedHasAvatar = !allMailboxes && selectedMailbox
		? !!selectedMailbox.hasAvatar || !!selectedMailboxAvatarUrl
		: hasAvatar;
	const selectedAvatarUrl = !allMailboxes && selectedMailbox
		? selectedMailboxAvatarUrl ?? `/api/mailboxes/${selectedMailbox.id}/avatar`
		: avatarUrl;
	const identityPending = isLoading && !selectedMailbox;
	const otherMailboxes = allMailboxes ? mailboxes : mailboxes.filter((mailbox) => mailbox.id !== selectedMailbox?.id);
	const totalAllMailboxesUnread = mailboxes.reduce(
		(total, mailbox) => total + (counts.mailboxes.find((entry) => entry.mailboxId === mailbox.id)?.unread ?? 0),
		0,
	);
	const otherMailboxesUnread = otherMailboxes.reduce(
		(total, mailbox) => total + (counts.mailboxes.find((entry) => entry.mailboxId === mailbox.id)?.unread ?? 0),
		0,
	);
	const showMailboxDrawer = mailboxes.length > 1;
	const adminActive = isAdminPath(basePathname);
	const inboxHref = withAccountPrefix("/inbox", accountIndex);
	const adminHref = withAccountPrefix("/admin", accountIndex);

	function openAccountSettings() {
		setOpen(false);
		if (basePathname === "/") {
			router.push(withAccountPrefix("/settings/account", accountIndex));
			return;
		}
		const search = typeof window !== "undefined" ? window.location.search : "";
		router.push(getSettingsHref(pathname, search, "account"), { scroll: false });
	}

	async function logout() {
		const switched = await logoutClientSession();
		setOpen(false);
		router.replace(switched ? "/u/0/inbox" : "/login");
		router.refresh();
	}

	async function signOutAccount(account: BrowserAccount) {
		if (!await confirmDestructive(t("account.signOutAccountConfirm", { name: account.name, email: account.email }))) return;
		const error = await signOutBrowserAccount(account.userId);
		if (error) {
			void alertDialog(error);
			return;
		}
		setBrowserAccounts((accounts) => accounts.filter((item) => item.userId !== account.userId));
	}

	const triggerAvatar = (
		<AccountAvatar
			name={selectedName}
			colorSeed={selectedEmail || selectedName}
			hasAvatar={selectedHasAvatar}
			avatarUrl={selectedAvatarUrl}
			placeholder={identityPending}
			onAvatarError={() => {
				if (!selectedMailbox) setHasAvatar(false);
			}}
		/>
	);

	return (
		<div className="flex items-center gap-1">
		{!hideApps && <AppsMenu user={user} />}
		<div ref={ref} className="relative">
			{hydrated ? (
				<button
					type="button"
					onClick={() => setOpen((value) => !value)}
					className="rounded-full p-1 transition-colors hover:bg-surface-strong"
					aria-label={t("account.openMenu")}
					aria-expanded={open}
				>
					{triggerAvatar}
				</button>
			) : (
				<Link
					href={inboxHref}
					className="inline-flex rounded-full p-1 transition-colors hover:bg-surface-strong"
					aria-label={t("navigation.inbox")}
				>
					{triggerAvatar}
				</Link>
			)}

			{open && (
				<div className={cn(zLayer.menuRaised, "absolute right-0 top-14 max-h-[82vh] w-[356px] max-w-[calc(100vw-1rem)] overflow-y-auto overscroll-contain rounded-3xl border border-line bg-surface-muted p-3 shadow-2xl")}>
					{/* Centered identity hero card */}
					<div className="relative rounded-2xl border border-line-subtle bg-surface px-4 pb-3 pt-5 text-center">
						{user?.role === "admin" && (
							<span className="absolute right-3 top-3 inline-flex items-center gap-1.5 rounded-full bg-accent-surface px-2.5 py-0.5 text-xs font-medium text-accent-strong">
								<span className="h-1.5 w-1.5 rounded-full bg-primary" aria-hidden="true" />
								{t("account.admin")}
							</span>
						)}

						<Link
							href={inboxHref}
							onClick={() => setOpen(false)}
							className="group mx-auto flex flex-col items-center rounded-2xl px-2 py-1 transition-colors duration-200 hover:bg-surface-subtle"
						>
							<div className="relative">
								<div className="rounded-full ring-2 ring-accent ring-offset-2 ring-offset-surface">
									<AccountAvatar
										name={selectedName}
										colorSeed={selectedEmail || selectedName}
										hasAvatar={selectedHasAvatar}
										avatarUrl={selectedAvatarUrl}
										size="large"
										placeholder={identityPending}
										onAvatarError={() => {
											if (!selectedMailbox) setHasAvatar(false);
										}}
									/>
								</div>
								<span
									className="absolute -bottom-0.5 -right-0.5 flex h-5 w-5 items-center justify-center rounded-full border-2 border-surface bg-primary text-on-fill"
									aria-hidden="true"
								>
									<Check className="h-3 w-3" />
								</span>
							</div>

							<div className="mt-3 flex max-w-full items-center justify-center gap-1.5">
								<p className="truncate text-lg font-semibold leading-tight text-fg">{selectedName}</p>
								{selectedMailbox?.type === "shared" && (
									<Tooltip label={t("account.sharedInbox")}>
										<span title={t("account.sharedInbox")} aria-label={t("account.sharedInbox")} className="shrink-0 text-accent">
											<UsersRound className="h-4 w-4" />
										</span>
									</Tooltip>
								)}
							</div>

							{allMailboxes ? (
								<p className="mt-0.5 text-xs font-medium text-accent-strong">
									{t("account.allInboxesCount", { count: mailboxes.length })}
								</p>
							) : selectedMailbox ? (
								<p className="mt-0.5 text-xs font-medium text-fg-muted">
									{t(selectedMailbox.type === "shared" ? "account.activeMailboxShared" : "account.activeMailboxPersonal")}
								</p>
							) : null}
							{selectedEmail && (
								<p className="mt-0.5 max-w-full truncate text-xs text-fg-secondary">
									{selectedEmail}
								</p>
							)}
						</Link>

						<button
							type="button"
							onClick={openAccountSettings}
							className="mt-3.5 inline-flex items-center gap-2 rounded-full border border-line bg-surface px-4 py-1.5 text-xs font-medium text-fg transition-colors duration-200 hover:bg-surface-muted"
						>
							<Settings className="h-3.5 w-3.5 text-fg-secondary" />
							{t("account.manageAccount")}
						</button>

						{showMailboxDrawer && (
							<div className="mt-4 border-t border-line-subtle pt-2 text-left">
								<button
									type="button"
									onClick={() => setInboxesOpen((value) => !value)}
									aria-expanded={inboxesOpen}
									className="flex w-full items-center justify-between rounded-xl px-2.5 py-2 text-xs font-semibold text-fg-muted transition-colors duration-200 hover:bg-surface-muted"
								>
									<span className="flex items-center gap-2 uppercase tracking-wide">
										{t("account.inboxes", { count: allMailboxes ? mailboxes.length : otherMailboxes.length })}
										{otherMailboxesUnread > 0 && (
											<span className="rounded-full bg-accent-selected px-2 py-0.5 text-xs font-semibold normal-case tracking-normal tabular-nums text-accent-strong">
												{otherMailboxesUnread > 99 ? "99+" : otherMailboxesUnread}
											</span>
										)}
									</span>
									<ChevronDown size={16} className={`transition-transform duration-200 ${inboxesOpen ? "rotate-180" : ""}`} />
								</button>
								{inboxesOpen && (
									<div className="mt-1 space-y-0.5">
										{!allMailboxes && (
											<button
												type="button"
												onClick={() => {
													setAllMailboxes(true);
													setOpen(false);
													router.push(inboxHref);
												}}
												className="flex w-full items-center gap-3 rounded-xl px-2.5 py-2 text-left transition-colors duration-200 hover:bg-accent-surface active:bg-accent-surface"
											>
												<span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-accent-surface text-accent">
													<Inbox className="h-4 w-4" />
												</span>
												<div className="min-w-0 flex-1">
													<p className="truncate text-sm font-semibold text-fg">{t("account.allInboxes")}</p>
													<p className="truncate text-xs text-fg-muted">{t("account.allInboxesDescription")}</p>
												</div>
												{totalAllMailboxesUnread > 0 && (
													<span className="rounded-full bg-accent-selected px-2 py-0.5 text-xs font-semibold tabular-nums text-accent-strong">
														{totalAllMailboxesUnread > 99 ? "99+" : totalAllMailboxesUnread}
													</span>
												)}
											</button>
										)}
										{otherMailboxes.map((mailbox) => {
											const mailboxCount = counts.mailboxes.find((count) => count.mailboxId === mailbox.id);
											return (
												<MailboxAccountRow
													key={mailbox.id}
													mailbox={mailbox}
													unread={mailboxCount?.unread ?? 0}
													avatarUrl={mailboxAvatarUrls[mailbox.id]}
													onSelect={() => {
														setSelectedMailbox(mailbox);
														setOpen(false);
														router.push(inboxHref);
													}}
												/>
											);
										})}
									</div>
								)}
							</div>
						)}
					</div>

					{/* Other signed-in accounts + add account */}
					<div className="mt-2 overflow-hidden rounded-2xl border border-line-subtle bg-surface">
						{otherAccounts.length > 0 && (
							<>
								<div className="flex items-center justify-between px-4 pb-1.5 pt-3">
									<p className="text-xs font-semibold uppercase tracking-wide text-fg-muted">
										{t("account.otherAccounts")}
									</p>
									<span className="text-xs text-fg-subtle">
										{t("account.opensInNewTab")}
									</span>
								</div>
								<div className="divide-y divide-line-subtle">
									{otherAccounts.map((account) => (
										<div
											key={account.userId}
											className="group flex items-center transition-colors duration-200 hover:bg-accent-surface focus-within:bg-accent-surface"
										>
											<a
												href={`/u/${account.index}/inbox`}
												target="_blank"
												rel="noopener noreferrer"
												onClick={() => setOpen(false)}
												className="flex min-w-0 flex-1 items-center gap-3 px-4 py-2.5 text-left"
											>
												<AccountAvatar
													name={account.name}
													colorSeed={account.email}
													hasAvatar={account.hasAvatar}
													avatarUrl={`/api/auth/accounts/${account.userId}/avatar`}
												/>
												<div className="min-w-0 flex-1">
													<p className="truncate text-sm font-semibold text-fg">{account.name}</p>
													<p className="truncate text-xs text-fg-muted">{account.email}</p>
												</div>
												<ExternalLink size={14} className="shrink-0 text-fg-subtle transition-colors duration-200 group-hover:text-accent" aria-hidden="true" />
											</a>
											<Tooltip label={t("account.signOut")}>
												<button
													type="button"
													onClick={() => void signOutAccount(account)}
													className="mr-3 flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-fg-muted opacity-0 transition-opacity duration-200 hover:bg-danger-tint hover:text-danger focus-visible:opacity-100 group-hover:opacity-100"
													aria-label={t("account.signOut")}
												>
													<LogOut size={16} />
												</button>
											</Tooltip>
										</div>
									))}
								</div>
							</>
						)}

						<div className={otherAccounts.length > 0 ? "border-t border-line-subtle" : undefined}>
							<Link
								href="/login?add=1"
								onClick={() => setOpen(false)}
								className="flex items-center gap-3 px-4 py-2.5 text-sm font-medium text-fg-body transition-colors duration-200 hover:bg-surface-muted active:bg-surface-muted"
							>
								<span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-surface-muted text-fg-secondary" aria-hidden="true">
									<UserPlus size={16} />
								</span>
								{t("account.addAnother")}
							</Link>
						</div>
					</div>

					{/* Bottom split pill bar */}
					{user?.role === "admin" ? (
						<div className="mt-2 grid grid-cols-2 gap-1.5">
							<Link
								href={adminHref}
								onClick={() => setOpen(false)}
								className={cn(
									"flex items-center justify-center gap-2 rounded-l-2xl rounded-r-lg border border-line-subtle bg-surface px-3 py-3 text-xs font-semibold transition-colors duration-200",
									adminActive
										? "bg-accent-surface text-accent-strong"
										: "text-fg hover:bg-accent-surface",
								)}
							>
								<ShieldCheck size={16} className="shrink-0 text-accent" />
								<span className="truncate">{t("account.admin")}</span>
							</Link>
							<button
								type="button"
								onClick={logout}
								className="flex items-center justify-center gap-2 rounded-l-lg rounded-r-2xl border border-line-subtle bg-surface px-3 py-3 text-xs font-semibold text-fg-body transition-colors duration-200 hover:bg-danger-tint hover:text-danger"
							>
								<LogOut size={16} className="shrink-0" />
								<span className="truncate">{t("account.signOut")}</span>
							</button>
						</div>
					) : (
						<button
							type="button"
							onClick={logout}
							className="mt-2 flex w-full items-center justify-center gap-2 rounded-2xl border border-line-subtle bg-surface px-4 py-3 text-xs font-semibold text-fg-body transition-colors duration-200 hover:bg-danger-tint hover:text-danger"
						>
							<LogOut size={16} className="shrink-0" />
							{t("account.signOut")}
						</button>
					)}
				</div>
			)}
		</div>
		</div>
	);
}
