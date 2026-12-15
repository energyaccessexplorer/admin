// Watches the marker file only the legacy deployment serves. When the marker
// disappears, or the host starts redirecting, the admin has moved to the new
// stack. Never reload on its own: unsaved forms would be lost.

const MARKER_URL = '/admin/legacy.json';
const CHECK_INTERVAL = 5 * 60 * 1000;
const MIN_CHECK_INTERVAL = 60 * 1000;
const BANNER_ID = 'legacy-moved-banner';

export function classifyMarker(status, type, body) {
	if (type === 'opaqueredirect') return 'moved';
	if (status === 404 || status === 410) return 'moved';
	if (status === 0 || status >= 500) return 'unknown';

	if (status >= 200 && status < 300) {
		try {
			const json = JSON.parse(body);
			const legacy = json !== null && typeof json === 'object' ? json.legacy : undefined;
			return legacy === true ? 'present' : 'moved';
		}
		catch {
			return 'moved';
		}
	}

	return 'unknown';
}

export function isLegacyHost(hostname) {
	return hostname.endsWith('energyaccessexplorer.org');
}

export function throttled(now, last, interval) {
	return now - last >= interval;
}

async function markerStatus() {
	try {
		const response = await fetch(MARKER_URL, { "cache": "no-store", "redirect": "manual" });
		const body = response.status >= 200 && response.status < 300 ? await response.text() : null;
		return classifyMarker(response.status, response.type, body);
	}
	catch {
		return 'unknown';
	}
}

function showBanner() {
	if (document.getElementById(BANNER_ID)) return;

	const banner = document.createElement('div');
	banner.id = BANNER_ID;
	banner.setAttribute('role', 'status');
	banner.style = [
		'position: fixed',
		'top: 0',
		'left: 0',
		'right: 0',
		'z-index: 2147483647',
		'display: flex',
		'align-items: center',
		'justify-content: center',
		'gap: 1em',
		'padding: 0.75em 1em',
		'background: #fff3cd',
		'border-bottom: 1px solid #d6b656',
		'color: #333',
		'font-family: sans-serif',
		'font-size: 14px',
	].join(';');

	const text = document.createElement('span');
	text.textContent = 'Energy Access Explorer has moved to a new system. Save nothing more here; reload to continue.';

	const reload = document.createElement('button');
	reload.type = 'button';
	reload.textContent = 'Reload';
	reload.style = 'padding: 0.35em 0.9em; cursor: pointer;';
	reload.addEventListener('click', () => { location.reload(); });

	banner.append(text, reload);
	(document.body || document.documentElement).append(banner);
}

function watch() {
	if (!isLegacyHost(location.hostname)) return;

	let last = 0;
	let moved = false;

	const check = async () => {
		if (moved) return;

		const now = Date.now();
		if (!throttled(now, last, MIN_CHECK_INTERVAL)) return;
		last = now;

		if (await markerStatus() === 'moved') {
			moved = true;
			showBanner();
		}
	};

	document.addEventListener('visibilitychange', () => {
		if (document.visibilityState === 'visible') void check();
	});
	window.addEventListener('focus', () => { void check(); });
	setInterval(() => { void check(); }, CHECK_INTERVAL);
}

if (typeof document !== 'undefined' && typeof window !== 'undefined') watch();
