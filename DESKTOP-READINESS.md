# Direct desktop distribution

EditVista HR is downloaded directly from the HR website through GitHub Releases. It is not being submitted to the Microsoft Store.

Version 1.2.0 includes HR + the production-reviewed Work Tracker in one per-user Windows installer, persistent dashboard/session support, and an origin-restricted installation-info bridge. The website records adoption after authenticated desktop login and keeps the sidebar download available permanently. Old desktop versions are recognized as earlier-version installations after their next authenticated page load.

The initial 1.2.0 release is a manual, unsigned installer, consistent with the earlier release distribution. Windows can show an unknown-publisher warning. It does not auto-install binary updates. Nothing disables Windows security checks or publisher verification. Code for signed automatic updates is included; it is enabled only in a genuinely signed release. A later manual upgrade to a signed release is required once, after which verified auto-updates become available.

Signed release pipeline: configure the provider, exact publisher, signing credentials and reviewed HR SHA first; set SIGNED_RELEASES_ENABLED=true only after signing is configured. Current automated PFX route uses WINDOWS_CSC_LINK, WINDOWS_CSC_KEY_PASSWORD, WINDOWS_PUBLISHER_NAME and EDITVISTA_HR_REF. Modern certificates may use a cloud signing service/HSM instead of an exportable PFX; integrate that provider before enabling the signed job. Missing signing credentials fail closed. Never commit private keys or tokens.

Tests: 19 passed; Windows NSIS build passed. Runtime dependency audit has no vulnerabilities; remaining audit findings are build-only moderate issues. The installer bundles the production HR branch's reviewed tracker, not the separate unreleased local tracker phases. Native installation/reboot and signed two-version update pilot still require controlled Windows testing.

Local website: run npm run local in the HR repository, then npm run dev here. Use EditVista > Quit for an actual exit; closing the window hides to tray. Development profiles remain isolated from the installed app. Work Tracker pairing and consent remain required.

Full uninstall removes automatic startup/browser integration and stops the tracker; updates preserve registration. Pairing data and queued reports remain for recovery. All HR records stay in Supabase and the interface stays hosted on Netlify.
