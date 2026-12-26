# ThilothiAppBuilder

Welcome to my Adobe I/O Application!

## Stage URLs

- **Runtime/static base:** https://266146-thilothiappbuilder-stage.adobeio-static.net
- **Local preview:** https://experience.adobe.com/?devMode=true#/custom-apps/?localDevUrl=https://localhost:9080

## Setup

- Populate the `.env` file in the project root and fill it as shown [below](#env)
- Add a long random `JWT_SECRET` to `.env`. It is passed to the `sign-in`, `validate-token` and `graphql`
  actions through `app.config.yaml`, so it is never stored in source code.
- Create the Adobe App Builder database (`aio app db provision`) before the first deploy.

## How it works

| Action | Purpose |
| --- | --- |
| `sign-up` | Validates input, hashes the password with bcrypt and stores the user |
| `sign-in` | Checks credentials and returns a 1 hour JWT |
| `validate-token` | Verifies a JWT sent as `Authorization: Bearer <token>` |
| `graphql` | Product list (search, category/price filters, sorting, pagination) and product details |
| `ingest-products` | Adobe-authenticated bulk product loading (max 500 per call) |

### API authorization

- Sign-in and sign-up are public and do not require a bearer token.
- The UI automatically adds `Authorization: Bearer <session JWT>` to
  `validate-token` and GraphQL requests, including calls from the Actions page.
- Both protected actions verify the session with `jsonwebtoken` using HS256,
  require a user ID and expiration, and return HTTP 401 for invalid sessions.
  Tokens must be sent in the Authorization header, not a request-body field.
- Product ingestion keeps its separate Adobe IMS bearer token and organization
  header. Supply them explicitly in the Actions page; a storefront JWT does not
  grant ingestion access.
- Product image requests go directly to the image host and do not receive the
  application's bearer token.

Deploy `graphql` and `validate-token` with the same `JWT_SECRET` as `sign-in` when
deploying this change. Requests to GraphQL without a valid session now return 401.

The UI (`web-src/`) shows the login/sign-up form, and the product list and product
details pages are only reachable with a valid token. The step-by-step explanation
of every file is in [CAPSTONE_WORKFLOW.txt](CAPSTONE_WORKFLOW.txt).

Typical flow: sign up, log in, browse and filter products, open a product, log out.

## Lint

- `npm run lint` checks JavaScript and JSX in `actions`, `test` and `web-src/src`

React UI components live in `web-src/src/components/` as `.jsx` files.
They use JSX markup; existing extensionless imports resolve these components.
API and GraphQL helpers remain `.js` files.

## Local Dev

- `aio app run` to start your local Dev server
- App will run on `localhost:9080` by default

By default the UI will be served locally but actions will be deployed and served from Adobe I/O Runtime. To run your actions locally use the `aio app dev` option.

For more information on the difference between `aio app run` and `aio app dev`, see [here](https://developer.adobe.com/app-builder/docs/guides/development/#aio-app-dev-vs-aio-app-run)

## Test & Coverage

- Run `aio app test` to run unit tests for ui and actions
- Run `aio app test --e2e` to run e2e tests

## Deploy & Cleanup

- `aio app deploy` to build and deploy all actions on Runtime and static files to CDN
- `aio app undeploy` to undeploy the app

## Session behavior

PLP and PDP require a signed-in session. Logging out clears the session and
immediately redirects to login; navigating back does not reveal protected pages.
Login and signup responses are ignored after the form unmounts, preventing stale
requests from updating the old form or restoring a session after navigation.
HTTP 401 responses for the current session also clear it and redirect to login.
Network and server errors during token validation show a retry option without
discarding the session.
Obsolete product and validation requests are cancelled with `AbortController`
when their view unmounts or a newer product query replaces them. Responses are
parsed once in the HTTP helper; HTTP status codes and server messages are kept
for authentication and error handling. Normal cross-origin OPTIONS preflight
requests remain enabled; bearer headers and authentication are not removed.

The browser stores the session under `zynkart_access_token` and `zynkart_user`.
Existing `capstone_token` and `capstone_user` entries migrate automatically when
read; if both naming schemes exist, the Zynkart entries take precedence. Saving
or clearing a session removes the old entries so logout cannot restore them.
These key names do not change token security or the Authorization header format.

If GraphQL returns HTTP 500 and its activation log reports
`JWT_SECRET is not configured`, deploy the GraphQL action with the configured
secret; renaming browser storage keys will not resolve a server configuration
error. With this project's manifest, a targeted deployment is:

```powershell
aio app deploy --no-web-assets --action graphql --action validate-token
```

## Product URLs

Each product has a unique `slug` generated from its name (for example
`#/products/classic-coffee-maker`; a clash becomes `classic-coffee-maker-2`).
New products get a slug when they are ingested. After deploying, add slugs to
products that were created earlier (safe to repeat, it only touches products without a slug):

```powershell
aio runtime action invoke CAPSTONE-APPBUILDER/__secured_ingest-products --param backfillSlugs true --result
```

Until a product has a slug, its link falls back to its id.

## Product filtering

Category filtering is a case-insensitive, literal partial match. For example,
`electronics`, `Electronics`, `Electronic`, and `elec` all match `Electronics`.
Leading and trailing spaces are ignored; a blank category applies no filter.

Filters appear in a left sidebar with sorting and products on the right; on
screens up to 800 px wide, the filters stack above the results.
The responsive filter panel updates results automatically after a 350 ms typing
pause. Search, category and price filters can be removed individually with the
selected-filter chips, or reset together with sorting using **Clear all**.
Sorting updates immediately, and filter changes return to page 1. Prices support
decimals; negative prices and reversed ranges show an inline error and are not
submitted. The result count, loading message and empty state reflect the query.

## Product shopping controls

Product cards and product details show Add to cart and wishlist buttons.
Both are intentionally disabled placeholders; they do not navigate, change
shopping state or send requests. Product images and names still open the details page.

## Product images

Products are served from the aio DB through the GraphQL action. The seed catalog
uses fixed, product-specific Unsplash and Shopify Burst photos, not random Picsum images. Photo
sources are listed in [scripts/product-images.json](scripts/product-images.json)
and are available under the [Unsplash License](https://unsplash.com/license)
or [Burst License](https://www.shopify.com/stock-photos/legal/terms).
Every Classic, Modern and Premium demo variant has a distinct source photograph.

Each product's `image` field stores its image URL in the database. GraphQL returns
that URL and the shared `ProductImage` component renders it directly on PLP and
PDP, including any query parameters. There is no bundled image catalog, local
URL mapping or frontend rebuild required when a product's image URL changes.
Failed images show an "Image unavailable" placeholder and log a console error.

The PLP requests only 12 products per page, not the entire catalog. The first
four card images load eagerly; later images use native lazy loading. PDP loads
only the selected product's image. Image downloads appear normally in DevTools.

For a production catalog, upload image files to object storage or a media service
behind a CDN, then ingest the resulting HTTPS URLs in each product's `image`
field. Image bytes should not be stored in product documents or shipped in the
JavaScript bundle. The CDN should serve appropriately sized/compressed images
and configure browser caching; versioned URLs allow safe image updates.

For catalogs approaching a million products, also provision database indexes for
supported filters/sorts and an indexed search service as needed. The current API
uses offset pagination, which can become slow at deep pages; cursor pagination
would be a separate backend improvement. The UI does not load a million products
or images at once.

To repair an existing seeded catalog without inserting duplicates:

```powershell
node scripts\seed-products.js <IMS_ACCESS_TOKEN> <IMS_ORG_ID> --update-images
```

Deploy the updated `ingest-products` action first. It remains Adobe IMS protected.
Image repair matches product name and category and replaces only Picsum URLs or
the exact `previousImage` supplied by the seed script (the formerly shared photo).
It updates only `image` and `updatedAt`, preserving IDs, prices, stock and custom
images. Already-correct images are skipped, so repeating the repair makes no changes.
Omit `--update-images` only when inserting
a new catalog.

For invocation with your configured Adobe Runtime CLI credentials:

```powershell
node scripts\seed-products.js --update-images --payload |
  Set-Content -Encoding ascii .product-image-updates.json
aio runtime action invoke CAPSTONE-APPBUILDER/__secured_ingest-products --param-file .product-image-updates.json --result
Remove-Item .product-image-updates.json
```

## Config

### `.env`

You can generate this file using the command `aio app use`. 

```bash
# This file must **not** be committed to source control

## please provide your Adobe I/O Runtime credentials
# AIO_RUNTIME_AUTH=
# AIO_RUNTIME_NAMESPACE=
```

### `app.config.yaml`

- Main configuration file that defines an application's implementation. 
- More information on this file, application configuration, and extension configuration 
  can be found [here](https://developer.adobe.com/app-builder/docs/guides/configuration/#appconfigyaml)

#### Action Dependencies

- You have two options to resolve your actions' dependencies:

  1. **Packaged action file**: Add your action's dependencies to the root
   `package.json` and install them using `npm install`. Then set the `function`
   field in `app.config.yaml` to point to the **entry file** of your action
   folder. We will use `webpack` to package your code and dependencies into a
   single minified js file. The action will then be deployed as a single file.
   Use this method if you want to reduce the size of your actions.

  2. **Zipped action folder**: In the folder containing the action code add a
     `package.json` with the action's dependencies. Then set the `function`
     field in `app.config.yaml` to point to the **folder** of that action. We will
     install the required dependencies within that directory and zip the folder
     before deploying it as a zipped action. Use this method if you want to keep
     your action's dependencies separated.

## Debugging in VS Code

While running your local server (`aio app dev`), both UI and actions can be debugged. To do so follow the instructions [here](https://developer.adobe.com/app-builder/docs/guides/development/#debugging)

## Typescript support for UI

To use typescript use `.tsx` extension for react components and add a `tsconfig.json` 
and make sure you have the below config added
```
 {
  "compilerOptions": {
      "jsx": "react"
    }
  } 
```
