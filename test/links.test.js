const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');
const WEBSITE_LINK = /https:\/\/www\.glorycloud\.com[^\s)"'<>\\]*/g;
// GloryCloud counts sign-ups and purchases from n8n by this parameter on its website.
const TRACKED = /[?&]link=86321f(#|$)/;

/** Lists the files whose text reaches users: the README and everything the build ships. */
function shippedFiles(dir) {
	return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
		const file = path.join(dir, entry.name);
		if (entry.isDirectory()) return shippedFiles(file);
		return /\.(js|json)$/.test(entry.name) ? [file] : [];
	});
}

const textOf = (file) => fs.readFileSync(file, 'utf8');

test('every GloryCloud website link carries the n8n tracking parameter', () => {
	const files = [path.join(ROOT, 'README.md'), ...shippedFiles(path.join(ROOT, 'dist'))];
	const links = files.flatMap((file) =>
		(textOf(file).match(WEBSITE_LINK) ?? []).map((link) => ({ file, link })),
	);

	assert.ok(links.length > 0);
	for (const { file, link } of links)
		assert.match(link, TRACKED, `${path.relative(ROOT, file)}: ${link}`);
});

test('the README sends readers to the sign-up page', () => {
	assert.match(
		textOf(path.join(ROOT, 'README.md')),
		/https:\/\/www\.glorycloud\.com\/register\?link=86321f\b/,
	);
});

test('the credential links to the sign-up page and to the page with the API key', () => {
	const { GloryCloudApi } = require('../dist/credentials/GloryCloudApi.credentials');
	const text = JSON.stringify(new GloryCloudApi().properties);

	assert.match(text, /https:\/\/www\.glorycloud\.com\/register\?link=86321f\b/);
	assert.match(text, /https:\/\/www\.glorycloud\.com\/dashboard\/settings\?link=86321f\b/);
});
