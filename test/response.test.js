const test = require('node:test');
const assert = require('node:assert/strict');
const { NodeApiError } = require('n8n-workflow');
const { handleSearchResponse } = require('../dist/nodes/GloryCloud/response');

const contextWith = (parameters) => ({
	getNode: () => ({
		id: 'node-1',
		name: 'GloryCloud',
		type: 'n8n-nodes-glorycloud.gloryCloud',
		typeVersion: 1,
		position: [0, 0],
		parameters,
	}),
	getNodeParameter: (name, fallback) => (name in parameters ? parameters[name] : fallback),
});

const runWith = (parameters, statusCode, body) =>
	handleSearchResponse.call(contextWith(parameters), [{ json: {} }], {
		statusCode,
		headers: {},
		body,
	});

const run = (statusCode, body) => runWith({ operation: 'webSearch' }, statusCode, body);

const success = (engine, result) => ({
	code: 0,
	msg: 'success',
	data: { requestId: '1', engine, resultCount: 1, result },
});

const rejectsWith = async (promise, check) => {
	await assert.rejects(promise, (error) => {
		assert.ok(error instanceof NodeApiError);
		check(error);
		return true;
	});
};

test('returns the data object as a single item on success', async () => {
	const data = { requestId: '1', engine: 'google_search', resultCount: 2, result: { a: 1 } };
	const items = await run(200, { code: 0, msg: 'success', data });
	assert.deepEqual(items, [{ json: data }]);
});

test('puts the code, message and request ID into the node error', async () => {
	await rejectsWith(
		run(403, { code: 1506, msg: 'quota exhausted', data: { requestId: '617582304539287554' } }),
		(error) => {
			assert.match(error.message, /1506/);
			assert.match(error.message, /quota exhausted/);
			assert.match(error.message, /617582304539287554/);
			assert.match(error.description, /support/);
			assert.equal(error.httpCode, '403');
		},
	);
});

test('points to the credential when the API key is rejected', async () => {
	await rejectsWith(
		run(401, { code: 1502, msg: 'unauthorized', data: { requestId: '9' } }),
		(error) => {
			assert.match(error.message, /1502/);
			assert.match(error.description, /API key/);
			assert.match(error.message, /request ID 9\b/);
		},
	);
});

test('warns that a timed-out search may still be charged', async () => {
	await rejectsWith(
		run(504, { code: 1517, msg: 'result wait timeout', data: { requestId: '7' } }),
		(error) => {
			assert.match(error.description, /charged/);
			assert.match(error.message, /request ID 7\b/);
		},
	);
});

test('reports the HTTP status when the body is not GloryCloud JSON', async () => {
	await rejectsWith(run(502, '<html>Bad Gateway</html>'), (error) => {
		assert.match(error.message, /502/);
		assert.equal(error.httpCode, '502');
	});
});

test('treats a non-zero code as a rejected search even with HTTP 200', async () => {
	await rejectsWith(
		run(200, { code: 1590, msg: 'internal error', data: { requestId: '5' } }),
		(error) => {
			assert.match(error.message, /1590/);
			assert.match(error.message, /request ID 5\b/);
		},
	);
});

const BASE64_IMAGE = 'data:image/png;base64,iVBORw0KGgo';

const SIMPLIFY_CASES = [
	{
		operation: 'webSearch',
		engine: 'google_search',
		result: (entries) => ({ organicResults: { organic_results: entries } }),
		entry: {
			position: 1,
			title: 'Coffee',
			link: 'https://en.wikipedia.org/wiki/Coffee',
			redirect_link: null,
			displayed_link: 'https://en.wikipedia.org › wiki › Coffee',
			favicon: BASE64_IMAGE,
			thumbnail: BASE64_IMAGE,
			snippet: 'Coffee is a beverage brewed from roasted coffee beans.',
			snippet_highlighted_words: ['a beverage'],
			source: 'Wikipedia',
			date: '2 weeks ago',
			pos: 1,
			pos_overall: 1,
			about_this_result: { source: { description: 'Coffee' } },
		},
		fields: ['position', 'title', 'link', 'snippet', 'source', 'displayed_link', 'date'],
	},
	{
		operation: 'imageSearch',
		engine: 'google_image',
		result: (entries) => ({ imageResults: entries }),
		entry: {
			position: 1,
			thumbnailUrl: 'https://encrypted-tbn0.gstatic.com/images?q=tbn:1',
			originalUrl: 'https://example.com/cats',
			thumbnail_width: 447,
			thumbnail_height: 447,
			original_width: 800,
			original_height: 800,
			original: 'https://example.com/cat.jpg',
			source: 'Example',
			title: 'House cat',
		},
		fields: [
			'position',
			'title',
			'source',
			'original',
			'original_width',
			'original_height',
			'originalUrl',
			'thumbnailUrl',
		],
	},
	{
		operation: 'shoppingSearch',
		engine: 'google_shopping',
		result: (entries) => ({ shoppingResults: entries }),
		entry: {
			pos: 1,
			title: 'Running shoe',
			price: '$129.95',
			extracted_price: 129.95,
			old_price: '$200',
			extracted_old_price: 200,
			source: 'Shop',
			multiple_sources: true,
			rating: 4.4,
			reviews: 470,
			delivery: 'Free delivery',
			condition: null,
			tags: ['35% OFF'],
			thumbnail: 'https://encrypted-tbn3.gstatic.com/shopping?q=tbn:1',
			product_id: '7902553737538934607',
			gpcid: '14093400636948273150',
			link: 'https://www.google.com/search?ibp=oshop&q=shoe',
		},
		fields: [
			'pos',
			'title',
			'price',
			'extracted_price',
			'old_price',
			'source',
			'rating',
			'reviews',
			'delivery',
			'link',
		],
	},
	{
		operation: 'newsSearch',
		engine: 'google_news',
		result: (entries) => ({ newsResults: entries }),
		entry: {
			pos: 1,
			title: 'AI news',
			link: 'https://example.com/news',
			source: 'Example News',
			snippet: 'Artificial intelligence keeps growing.',
			published: '2026-12-01T00:25:10+00:00',
			published_text: '9 hours ago',
			thumbnail: BASE64_IMAGE,
			cluster_id: '4961657390',
		},
		fields: ['pos', 'title', 'link', 'source', 'snippet', 'published'],
	},
	{
		operation: 'mapsSearch',
		engine: 'google_maps',
		result: (entries) => ({
			places: entries,
			nextPageToken: 'eyJvZmZzZXQiOjEwfQ==',
			raw: null,
			rawTruncated: false,
		}),
		entry: {
			placeId: 'ChIJx3KWOEQ5wokRNRH2ANYomjc',
			dataId: '0x89c23944389672c7:0x379a28d600f61135',
			title: 'Highlands Cafe',
			address: '300 Bay Ave, Highlands, NJ 07732',
			rating: 4.9,
			reviewsCount: 72,
			priceLevel: null,
			categories: ['Restaurant'],
			lat: 40.4047151,
			lng: -73.9926904,
			phone: '(732) 291-1108',
			website: 'http://highlandscafenj.com/',
			thumbnail: 'https://lh3.googleusercontent.com/p/1',
			hours: { Tuesday: 'Closed' },
			serviceOptions: null,
			attributes: { wheelchairAccessibleParking: true },
			description: 'Highlands Cafe',
			reviews: null,
		},
		fields: [
			'title',
			'address',
			'rating',
			'reviewsCount',
			'categories',
			'phone',
			'website',
			'lat',
			'lng',
			'placeId',
		],
	},
];

for (const { operation, engine, result, entry, fields } of SIMPLIFY_CASES) {
	test(`${operation} with Simplify returns one item per result with at most 10 fields`, async () => {
		const second = { ...entry, title: `${entry.title} 2` };
		const items = await runWith(
			{ operation, simplify: true },
			200,
			success(engine, result([entry, second])),
		);

		assert.equal(items.length, 2);
		assert.ok(fields.length <= 10);
		assert.deepEqual(Object.keys(items[0].json), fields);
		assert.deepEqual(items[1].json.title, second.title);
		for (const field of fields) assert.deepEqual(items[0].json[field], entry[field]);
	});
}

test('returns the whole data object when Simplify is off', async () => {
	const body = success('google_news', { newsResults: [SIMPLIFY_CASES[3].entry] });
	const items = await runWith({ operation: 'newsSearch', simplify: false }, 200, body);
	assert.deepEqual(items, [{ json: body.data }]);
});

test('leaves out fields a result does not have', async () => {
	const items = await runWith(
		{ operation: 'newsSearch', simplify: true },
		200,
		success('google_news', { newsResults: [{ pos: 1, title: 'Only a title' }] }),
	);
	assert.deepEqual(items, [{ json: { pos: 1, title: 'Only a title' } }]);
});

test('returns no items when Simplify is on and the search found nothing', async () => {
	const items = await runWith(
		{ operation: 'imageSearch', simplify: true },
		200,
		success('google_image', { imageResults: [] }),
	);
	assert.deepEqual(items, []);
});

test('returns the whole data object when Simplify is on but only HTML was asked for', async () => {
	const body = success('google_search', {
		organicResults: { html: '<html></html>' },
		imageResults: [],
		newsResults: [],
		shoppingResults: [],
	});
	const items = await runWith({ operation: 'webSearch', simplify: true }, 200, body);
	assert.deepEqual(items, [{ json: body.data }]);
});
