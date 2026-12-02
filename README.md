# n8n-nodes-glorycloud

This is an n8n community node. It lets you search Google web pages, images, shopping results, news and maps with the [GloryCloud](https://www.glorycloud.com/?link=86321f) SERP API, and pass the results to the next steps of your workflow.

[n8n](https://n8n.io/) is a [fair-code licensed](https://docs.n8n.io/sustainable-use-license/) workflow automation platform.

[Installation](#installation)
[Operations](#operations)
[Credentials](#credentials)
[Usage](#usage)
[Example workflow](#example-workflow)
[Compatibility](#compatibility)
[Resources](#resources)

## Installation

Follow the [installation guide](https://docs.n8n.io/integrations/community-nodes/installation/) in the n8n community nodes documentation and install `n8n-nodes-glorycloud`.

## Operations

The GloryCloud node has one operation per search type. All of them use the same credential.

| Operation | What it does | Options |
|---|---|---|
| Web Search | Search Google web results | Domain, DOM Map, Format, Location, Page |
| Image Search | Search Google Images | Domain, DOM Map, Format, Location, Page |
| Shopping Search | Search Google Shopping | Domain, DOM Map, Format, Location, Page |
| News Search | Search Google News | Domain, DOM Map, Format, Location, Page, Time Range |
| Maps Search | Search places on Google Maps | Country, Fetch Limit, Format, Include Details, Latitude, Longitude, Min Rating, Open Now, Page Token, Zoom Level |

Every operation also has **Query** (required), **Max Results**, **Language** and **Simplify**. Options you don't add are not sent, so GloryCloud uses its defaults.

## Credentials

1. Sign up at [glorycloud.com](https://www.glorycloud.com/register?link=86321f). New accounts get $1 of free credit, enough for about 1,000 searches.
2. In the GloryCloud dashboard, open **Settings** and copy your API key.
3. In n8n, create a **GloryCloud API** credential and paste the key into **API Key**. Leave **Base URL** as it is unless GloryCloud gives you another address.

When you save the credential, n8n checks the key with a search that has an empty query. GloryCloud rejects that search before running it, so the check uses none of your quota.

## Usage

The node returns one item per search:

```json
{
  "requestId": "617582304539287553",
  "engine": "google_search",
  "resultCount": 10,
  "result": {}
}
```

`result` holds the parsed Google results. Its fields depend on the search type. Keep **Format** on JSON when you pass results to an AI agent: the HTML format returns the whole Google page, which is large.

Turn on **Simplify** to get one item per result instead, with only its most used fields:

| Operation | Fields |
|---|---|
| Web Search | `position`, `title`, `link`, `snippet`, `source`, `displayed_link`, `date` |
| Image Search | `position`, `title`, `source`, `original`, `original_width`, `original_height`, `originalUrl`, `thumbnailUrl` |
| Shopping Search | `pos`, `title`, `price`, `extracted_price`, `old_price`, `source`, `rating`, `reviews`, `delivery`, `link` |
| News Search | `pos`, `title`, `link`, `source`, `snippet`, `published` |
| Maps Search | `title`, `address`, `rating`, `reviewsCount`, `categories`, `phone`, `website`, `lat`, `lng`, `placeId` |

With Simplify on, a search that finds nothing returns no items, and a search that asked only for the HTML format returns the whole answer as above. Turn Simplify off when you need `requestId` or the maps `nextPageToken` for the next page.

Things to know:

- Every search is charged as one request, so the node never retries a search by itself.
- If a search runs longer than GloryCloud's wait time, the node stops with code 1517. The search may still finish and be charged, so wait before running it again.
- When GloryCloud rejects a search, the message shows the GloryCloud code, the reason and the request ID, for example `GloryCloud returned code 1506: quota exhausted (request ID 617582304539287554)`. Give the request ID to GloryCloud support if you need help.
- Turn on **Settings → On Error → Continue** if the workflow should go on after a rejected search. The output item then has an `error` field with the same message.
- A search waits up to 5 minutes for an answer. To change that, add **Request Options → Timeout** in the node's **Settings**. n8n fills in 10000 (10 seconds), which is too short: slower searches, such as maps with place details, would be cut off and may still be charged. Set it to 120000 (two minutes) or more.

All result codes are listed in the [SERP API error codes](https://docs.glorycloud.com/Troubleshooting/SERP_API_Error_Codes) reference.

## Example workflow

[examples/web-search.json](examples/web-search.json) runs a web search for `n8n automation`. Import it in n8n with **Import from File**, then pick your GloryCloud API credential on the GloryCloud node.

## Compatibility

Tested with n8n 2.49.9.

## Resources

- [n8n community nodes documentation](https://docs.n8n.io/integrations/#community-nodes)
- [GloryCloud SERP API reference](https://docs.glorycloud.com)

## License

[MIT](LICENSE)
