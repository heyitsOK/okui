# okUI

React, TypeScript and Tailwind CSS components under the MIT license. Each registry item is self-contained. Graphite needs a positioned parent with a height. Spotlight Button accepts native button props and exports useSpotlight for other surfaces.

Run `npm ci` and `npm run dev`, then open `/okui`. The gallery, manual source viewer and registry all use the files under `registry/`. Restart the dev server after changing registry files to regenerate CLI payloads. Use `npm test` for the production build and source checks. Run `OKUI_ORIGIN=http://localhost:5173 npm run check:browser` with Chrome installed for interaction checks.

To add a component, add a registry:ui entry in registry.json and its TSX file, define fields and defaults in controls.tsx, and add gallery, playground and example rendering. Test the generated install command in an empty shadcn project. To enable repository links set VITE_OKUI_REPOSITORY to the public repository URL at build time.

Serve dist/index.html on /okui and /okui/:slug, with dist/r and dist/okui-assets mounted at the origin root. The Developer Toolkit Worker provides these routes. The site uses the current origin for installation and share URLs.
