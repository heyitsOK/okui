# okUI

React, TypeScript and Tailwind CSS components under the MIT license. Each registry item is self-contained. Graphite needs a positioned parent with a height. Spotlight Button accepts native button props and exports useSpotlight for other surfaces.

Dither is a graphic style with four editable canvas examples at `/okui/dither`. Install `/r/dither.json` for the complete file, or choose an example and use Copy for AI to adapt it. Give its parent a position and height. Set `surface` to match the background and pass `progress` from 0 to 1 to move the peak climber.

Binary at `/okui/binary` includes a helix, drifting waves, inward ripples and a warning triangle. Install `/r/binary.json` and place `<Binary />` inside a positioned parent with a height. Match `surface` to the background, use `glyphs="digits"` for zeros and ones alone, or toggle `surge` to accelerate the inward waves.

Run `npm ci` and `npm run dev`, then open `/okui`. The gallery, manual source viewer and registry all use the files under `registry/`. Restart the dev server after changing registry files to regenerate CLI payloads. Use `npm test` for the production build and source checks. Run `OKUI_ORIGIN=http://localhost:5173 npm run check:browser` with Chrome installed for interaction checks.

To add a component, add a registry:ui entry in registry.json and its TSX file, define fields and defaults in controls.tsx, and add gallery, playground and example rendering. Test the generated install command in an empty shadcn project. Repository links default to https://github.com/heyitsOK/okui. To use a fork, set `VITE_OKUI_REPOSITORY` to its public URL at build time.

For standalone hosting, serve `dist/index.html` on `/okui` and `/okui/:slug`, with `dist/r` and `dist/okui-assets` mounted at the origin root. The standalone gallery includes an inline search field.

The Developer Toolkit Worker uses `dist/manifest.json` to load the same JS and CSS into `#root[data-toolkit]` alongside the shared sidebar and floating search. Both modes use the current origin for installation and share URLs.
