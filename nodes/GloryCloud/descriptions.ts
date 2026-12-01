import type { INodeProperties, INodePropertyOptions } from 'n8n-workflow';
import { handleSearchResponse } from './response';

const GENERIC_SEARCHES = ['webSearch', 'imageSearch', 'shoppingSearch', 'newsSearch'];

/**
 * One operation per search engine. The engine is chosen by the request path and every
 * response goes through the same handler, which unwraps `data` or raises the API rejection.
 */
function searchOperation(
	name: string,
	value: string,
	action: string,
	engine: string,
): INodePropertyOptions {
	return {
		name,
		value,
		action,
		description: `${action} with Google`,
		routing: {
			request: { method: 'POST', url: `/api/serp/${engine}` },
			output: { postReceive: [handleSearchResponse] },
		},
	};
}

/**
 * Body mapping for one option inside an options collection. n8n only maps the options the
 * user added, so anything left out is not sent and the API applies its own default.
 */
function sendOption(property: string) {
	return { send: { type: 'body' as const, property } };
}

const formatOption: INodeProperties = {
	displayName: 'Format',
	name: 'format',
	type: 'multiOptions',
	options: [
		{ name: 'HTML', value: 'html' },
		{ name: 'JSON', value: 'json' },
	],
	default: ['json'],
	description: 'Which result formats to return. HTML is the original Google page and can be very large.',
	routing: sendOption('options.format'),
};

export const operationProperty: INodeProperties = {
	displayName: 'Operation',
	name: 'operation',
	type: 'options',
	noDataExpression: true,
	options: [
		searchOperation('Image Search', 'imageSearch', 'Search images', 'google_image'),
		searchOperation('Maps Search', 'mapsSearch', 'Search places on maps', 'google_maps'),
		searchOperation('News Search', 'newsSearch', 'Search news', 'google_news'),
		searchOperation('Shopping Search', 'shoppingSearch', 'Search shopping results', 'google_shopping'),
		searchOperation('Web Search', 'webSearch', 'Search the web', 'google_search'),
	],
	default: 'webSearch',
};

export const searchFields: INodeProperties[] = [
	{
		displayName: 'Query',
		name: 'query',
		type: 'string',
		required: true,
		default: '',
		placeholder: 'e.g. automation',
		description: 'What to search for, up to 2048 bytes',
		routing: { send: { type: 'body', property: 'query' } },
	},
	{
		displayName: 'Max Results',
		name: 'maxResults',
		type: 'number',
		typeOptions: { minValue: 0, maxValue: 100 },
		default: 0,
		description: 'Max number of results to return. Use 0 to let GloryCloud decide.',
		displayOptions: { show: { operation: GENERIC_SEARCHES } },
		routing: { send: { type: 'body', property: 'maxResults', value: '={{ $value || undefined }}' } },
	},
	{
		displayName: 'Max Results',
		name: 'maxResults',
		type: 'number',
		typeOptions: { minValue: 0, maxValue: 40 },
		default: 0,
		description: 'Max number of places to return. Use 0 to let GloryCloud decide.',
		displayOptions: { show: { operation: ['mapsSearch'] } },
		routing: { send: { type: 'body', property: 'maxResults', value: '={{ $value || undefined }}' } },
	},
	{
		displayName: 'Language',
		name: 'language',
		type: 'string',
		default: '',
		placeholder: 'e.g. en',
		description: 'Language of the Google interface, such as en or zh-CN',
		routing: { send: { type: 'body', property: 'language', value: '={{ $value || undefined }}' } },
	},
	{
		// Read by the response handler, which turns the main result list into one item per entry.
		displayName: 'Simplify',
		name: 'simplify',
		type: 'boolean',
		default: false,
		description: 'Whether to return a simplified version of the response instead of the raw data',
	},
	{
		displayName: 'Options',
		name: 'options',
		type: 'collection',
		placeholder: 'Add Option',
		default: {},
		displayOptions: { show: { operation: GENERIC_SEARCHES } },
		options: [
			{
				displayName: 'DOM Map',
				name: 'domMap',
				type: 'boolean',
				default: false,
				description:
					'Whether to add page-location mappings to the parsed results. Turning this on always returns both JSON and HTML.',
				routing: sendOption('options.domMap'),
			},
			{
				displayName: 'Domain',
				name: 'domain',
				type: 'string',
				default: '',
				placeholder: 'e.g. co.uk',
				description: 'Google domain to search, such as com or co.uk',
				routing: sendOption('options.domain'),
			},
			formatOption,
			{
				displayName: 'Location',
				name: 'location',
				type: 'string',
				default: '',
				placeholder: 'e.g. California,United States',
				description: 'Where the search is run from',
				routing: sendOption('options.location'),
			},
			{
				displayName: 'Page',
				name: 'page',
				type: 'number',
				typeOptions: { minValue: 1 },
				default: 1,
				description: 'Which page of results to return',
				routing: sendOption('options.page'),
			},
			{
				displayName: 'Time Range',
				name: 'timeRange',
				type: 'options',
				options: [
					{ name: 'Past Day', value: '1d' },
					{ name: 'Past Hour', value: '1h' },
					{ name: 'Past Month', value: '1m' },
					{ name: 'Past Week', value: '7d' },
					{ name: 'Past Year', value: '1y' },
				],
				default: '1d',
				description: 'How recent the news must be',
				displayOptions: { show: { '/operation': ['newsSearch'] } },
				routing: sendOption('options.timeRange'),
			},
		],
	},
	{
		displayName: 'Options',
		name: 'mapsOptions',
		type: 'collection',
		placeholder: 'Add Option',
		default: {},
		displayOptions: { show: { operation: ['mapsSearch'] } },
		options: [
			{
				displayName: 'Country',
				name: 'country',
				type: 'string',
				default: '',
				placeholder: 'e.g. us',
				description: 'Two-letter country or region code',
				routing: sendOption('country'),
			},
			{
				displayName: 'Fetch Limit',
				name: 'fetchLimit',
				type: 'number',
				typeOptions: { minValue: 1, maxValue: 40 },
				default: 10,
				description: 'Number of map places to fetch',
				routing: sendOption('options.fetchLimit'),
			},
			formatOption,
			{
				displayName: 'Include Details',
				name: 'includeDetails',
				type: 'boolean',
				default: true,
				description: 'Whether to fetch the details of each place. This takes longer.',
				routing: sendOption('options.includeDetails'),
			},
			{
				displayName: 'Latitude',
				name: 'latitude',
				type: 'number',
				typeOptions: { minValue: -90, maxValue: 90, numberPrecision: 6 },
				default: 0,
				description: 'Latitude of the map center. Set it together with Longitude.',
				routing: sendOption('options.latitude'),
			},
			{
				displayName: 'Longitude',
				name: 'longitude',
				type: 'number',
				typeOptions: { minValue: -180, maxValue: 180, numberPrecision: 6 },
				default: 0,
				description: 'Longitude of the map center. Set it together with Latitude.',
				routing: sendOption('options.longitude'),
			},
			{
				displayName: 'Min Rating',
				name: 'minRating',
				type: 'number',
				typeOptions: { minValue: 0, maxValue: 5, numberPrecision: 1 },
				default: 0,
				description: 'Lowest place rating to return',
				routing: sendOption('options.minRating'),
			},
			{
				displayName: 'Open Now',
				name: 'openNow',
				type: 'boolean',
				default: false,
				description: 'Whether to return only places that are open now',
				routing: sendOption('options.openNow'),
			},
			{
				// Named without "token": this pagination value is not a secret, and n8n treats
				// parameter names containing "token" as passwords.
				displayName: 'Page Token',
				name: 'pageCursor',
				type: 'string',
				default: '',
				description: "Value of 'nextPageToken' from the previous maps search, to get the next page",
				routing: sendOption('options.pageToken'),
			},
			{
				displayName: 'Zoom Level',
				name: 'zoomLevel',
				type: 'number',
				typeOptions: { minValue: 0, maxValue: 21 },
				default: 14,
				description: 'Zoom level of the map',
				routing: sendOption('options.zoomLevel'),
			},
		],
	},
];
