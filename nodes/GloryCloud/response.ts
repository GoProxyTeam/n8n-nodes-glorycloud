import { NodeApiError } from 'n8n-workflow';
import type {
	IDataObject,
	IExecuteSingleFunctions,
	IN8nHttpFullResponse,
	INode,
	INodeExecutionData,
	JsonObject,
} from 'n8n-workflow';

/**
 * What the user can do about the codes they can act on. Other codes only show the request ID,
 * which GloryCloud support needs to look the search up.
 */
const HINTS: Record<number, string> = {
	1501: 'Check the parameter named in the message.',
	1502: "Check the API key in the 'GloryCloud API' credential.",
	1505: 'Buy a plan in your GloryCloud dashboard.',
	1506: 'Top up your balance or buy more requests in your GloryCloud dashboard.',
	1507: "Send requests more slowly, for example with the batching settings under 'Request Options'.",
	1509: 'The result is larger than 16 MiB and the search was still charged. Ask for fewer results or leave out the HTML format.',
	1517: 'The search may still finish and be charged. Wait a while before running it again.',
};

function isObject(value: unknown): value is IDataObject {
	return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/**
 * Builds the node error for a rejected search. GloryCloud answers carry a code, a message
 * and a request ID; anything else (such as a gateway page) is reported by its HTTP status.
 */
function rejection(node: INode, statusCode: number, body: unknown): NodeApiError {
	const httpCode = String(statusCode);
	if (!isObject(body) || typeof body.code !== 'number') {
		return new NodeApiError(node, { body: String(body ?? '') } as JsonObject, {
			message: `GloryCloud answered with HTTP ${statusCode}`,
			description: 'The answer was not a GloryCloud search result. Try again in a few minutes.',
			httpCode,
		});
	}
	const data = isObject(body.data) ? body.data : {};
	const requestId = typeof data.requestId === 'string' ? data.requestId : undefined;
	// The request ID goes into the message so it also reaches the output item when the node
	// is set to continue on fail, where only the message is kept.
	const message = `GloryCloud returned code ${body.code}: ${String(body.msg ?? '')}`;
	const description = [
		HINTS[body.code],
		requestId && 'Give the request ID to GloryCloud support if you need help.',
	]
		.filter(Boolean)
		.join(' ');
	return new NodeApiError(node, body as JsonObject, {
		message: requestId ? `${message} (request ID ${requestId})` : message,
		description,
		httpCode,
	});
}

/**
 * Where each operation's main result list sits inside `result`, and the fields Simplify keeps
 * from every entry, most used first. Base64 thumbnails and nested details are left out.
 */
const SIMPLIFIED: Record<string, { list: string[]; fields: string[] }> = {
	webSearch: {
		list: ['organicResults', 'organic_results'],
		fields: ['position', 'title', 'link', 'snippet', 'source', 'displayed_link', 'date'],
	},
	imageSearch: {
		list: ['imageResults'],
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
	shoppingSearch: {
		list: ['shoppingResults'],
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
	newsSearch: {
		list: ['newsResults'],
		fields: ['pos', 'title', 'link', 'source', 'snippet', 'published'],
	},
	mapsSearch: {
		list: ['places'],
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
};

/**
 * Turns the main result list into one item per entry with only the kept fields. Returns
 * undefined when the list is missing, which happens when only the HTML format was asked for.
 */
function simplify(operation: string, data: IDataObject): INodeExecutionData[] | undefined {
	const { list, fields } = SIMPLIFIED[operation];
	let entries: unknown = data.result;
	for (const key of list) entries = isObject(entries) ? entries[key] : undefined;
	if (!Array.isArray(entries)) return undefined;
	return entries.filter(isObject).map((entry) => {
		const json: IDataObject = {};
		for (const field of fields) if (field in entry) json[field] = entry[field];
		return { json };
	});
}

/**
 * Turns a search answer into output items. By default one item holds `data` (requestId,
 * engine, resultCount, result); with Simplify on, each entry of the main result list becomes an
 * item. When there is no parsed list to simplify, the whole `data` is kept, since the search
 * was already charged. HTTP errors are not thrown by the request itself, so every rejection
 * reaches here and keeps its GloryCloud code and request ID.
 */
export async function handleSearchResponse(
	this: IExecuteSingleFunctions,
	items: INodeExecutionData[],
	response: IN8nHttpFullResponse,
): Promise<INodeExecutionData[]> {
	const { statusCode, body } = response;
	const succeeded = statusCode >= 200 && statusCode < 300;
	if (succeeded && isObject(body) && body.code === 0 && isObject(body.data)) {
		if (this.getNodeParameter('simplify', false) === true) {
			const simplified = simplify(this.getNodeParameter('operation') as string, body.data);
			if (simplified) return simplified;
		}
		return [{ json: body.data }];
	}
	throw rejection(this.getNode(), statusCode, body);
}
