import { NodeConnectionTypes, type INodeType, type INodeTypeDescription } from 'n8n-workflow';
import { operationProperty, searchFields } from './descriptions';

export class GloryCloud implements INodeType {
	description: INodeTypeDescription = {
		displayName: 'GloryCloud',
		name: 'gloryCloud',
		icon: { light: 'file:../../icons/glorycloud.svg', dark: 'file:../../icons/glorycloud.dark.svg' },
		group: ['input'],
		version: 1,
		subtitle: '={{$parameter["operation"]}}',
		description: 'Search Google web, images, shopping, news and maps with the GloryCloud SERP API',
		defaults: {
			name: 'GloryCloud',
		},
		usableAsTool: true,
		inputs: [NodeConnectionTypes.Main],
		outputs: [NodeConnectionTypes.Main],
		credentials: [
			{
				name: 'gloryCloudApi',
				required: true,
			},
		],
		// Non-2xx answers carry the GloryCloud code and request ID in the body, so they are
		// passed on to the response handler instead of failing inside the HTTP client.
		requestDefaults: {
			baseURL: '={{$credentials.baseUrl}}',
			headers: {
				Accept: 'application/json',
				'Content-Type': 'application/json',
			},
			ignoreHttpStatusErrors: true,
		},
		properties: [operationProperty, ...searchFields],
	};
}
