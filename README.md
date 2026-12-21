# ThilothiAppBuilder

Welcome to my Adobe I/O Application!

## Setup

- Populate the `.env` file in the project root and fill it as shown [below](#env)
- Add a long random `JWT_SECRET` to `.env`. It is passed to the `sign-in` and `validate-token`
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

The UI (`web-src/`) shows the login/sign-up form, and the product list and product
details pages are only reachable with a valid token. The step-by-step explanation
of every file is in [CAPSTONE_WORKFLOW.txt](CAPSTONE_WORKFLOW.txt).

Typical flow: sign up, log in, browse and filter products, open a product, log out.

## Lint

- `npm run lint` checks `actions`, `test` and `web-src/src`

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

## Product images

Products are served from the aio DB through the GraphQL action. The seed catalog
uses fixed, product-specific Unsplash and Shopify Burst photos, not random Picsum images. Photo
sources are listed in [scripts/product-images.json](scripts/product-images.json)
and are available under the [Unsplash License](https://unsplash.com/license)
or [Burst License](https://www.shopify.com/stock-photos/legal/terms).
Every Classic, Modern and Premium demo variant has a distinct source photograph.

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
