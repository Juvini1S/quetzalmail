"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useLanguage } from "@/components/language-provider";
import { useCurrentUser } from "@/hooks/use-current-user";
import type { LicenseStatus } from "@/lib/licenses/types";
import { loadLicenseIndicatorStatus } from "./license-indicator-utils";
import { LICENSE_STATUS_CHANGED_EVENT } from "@/lib/licenses/constants";

export function LicenseIndicator() {
	const { t } = useLanguage();
	const user = useCurrentUser();
	const isAdmin = user?.role === "admin";
	const [license, setLicense] = useState<LicenseStatus | null>(null);

	useEffect(() => {
		if (!isAdmin) return;
		let cancelled = false;

		function load() {
			void loadLicenseIndicatorStatus().then((nextLicense) => {
				if (!cancelled) setLicense(nextLicense);
			});
		}

		load();
		window.addEventListener(LICENSE_STATUS_CHANGED_EVENT, load);
		return () => {
			cancelled = true;
			window.removeEventListener(LICENSE_STATUS_CHANGED_EVENT, load);
		};
	}, [isAdmin]);

	if (!isAdmin || !license || license.active) return null;

	return (
		<Link
			href="/licenses"
			className="qm-upgrade-pill hidden shrink-0 md:inline-flex"
		>
			<span>{t("license.upgrade")}</span>
		</Link>
	);
}
