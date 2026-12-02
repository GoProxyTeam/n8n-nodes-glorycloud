import type {
	IAuthenticateGeneric,
	Icon,
	ICredentialTestRequest,
	ICredentialType,
	INodeProperties,
} from 'n8n-workflow';

export class GloryCloudApi implements ICredentialType {
	name = 'gloryCloudApi';

	displayName = 'GloryCloud API';

	icon: Icon = { light: 'file:../icons/glorycloud.svg', dark: 'file:../icons/glorycloud.dark.svg' };

	documentationUrl = 'https://docs.glorycloud.com';

	properties: INodeProperties[] = [
		{
			// Shown at the top of the credential form. The link parameter lets GloryCloud count the
			// sign-ups that come from n8n.
			displayName:
				'Copy your API key from <a href="https://www.glorycloud.com/dashboard/settings?link=86321f" target="_blank">Settings</a> in the GloryCloud dashboard. No account yet? <a href="https://www.glorycloud.com/register?link=86321f" target="_blank">Sign up</a> for $1 of free credit.',
			name: 'notice',
			type: 'notice',
			default: '',
		},
		{
			displayName: 'API Key',
			name: 'apiKey',
			type: 'string',
			typeOptions: { password: true },
			required: true,
			default: '',
		},
		{
			displayName: 'Base URL',
			name: 'baseUrl',
			type: 'string',
			default: 'https://serpapi.glorycloud.com',
			description: 'Change this only when GloryCloud gives you another address',
		},
	];

	authenticate: IAuthenticateGeneric = {
		type: 'generic',
		properties: {
			headers: {
				'X-Api-Key': '={{$credentials.apiKey}}',
			},
		},
	};

	/**
	 * GloryCloud has no free key-check endpoint, so the test sends a search with a blank query.
	 * The key is checked before the parameters: a wrong key returns code 1502, a valid key gets
	 * a parameter rejection (code 1501) without running a search or using any quota.
	 */
	test: ICredentialTestRequest = {
		request: {
			baseURL: '={{$credentials.baseUrl}}',
			url: '/api/serp/google_search',
			method: 'POST',
			body: { query: '' },
			ignoreHttpStatusErrors: true,
		},
		rules: [
			{
				type: 'responseSuccessBody',
				properties: {
					key: 'code',
					value: 1502,
					message: 'GloryCloud did not accept this API key. Copy the key again from your GloryCloud dashboard.',
				},
			},
		],
	};
}
