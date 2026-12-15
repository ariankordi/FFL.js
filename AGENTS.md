# FFL.js: notes for coding agents

FFL.js renders Nintendo Mii characters with Three.js.

## If you are using FFL.js in another project

### Import it; do not copy it

- Do not copy `ffl.js`, `materials/`, `helpers/` or `emscripten/` into the project. The demos in `examples/` import by relative path (`../ffl.js`), which only works inside this repository.
- Pick one setup (details in README.md, "Usage"):
  - npm or a bundler: `npm install https://github.com/ariankordi/FFL.js#<tag>`, then `import { FFL, CharModel } from 'ffl.js'`.
  - Browser page without a build step: an import map pointing at esm.sh, pinned to a tag (the README has a complete example).
  - Browser page without ES modules: `dist/ffl.browser.js` (FFL.js is in the `FFLjs` global).
  - Node.js: npm as above, and use `emscripten/ffl-emscripten-single-file.cjs` as the Emscripten module.
- Pin to a release tag. If you must vendor it, use a tagged release and record the tag.
- `helpers/ResourceLoadHelper.js` needs `fflate` (an optional peer dependency).

### Resource file

- FFL needs a resource file such as `AFLResHigh_2_3.dat` or `FFLResHigh.dat`. Load it from a path, URL or file the user supplies.
- `FFL.initWithResource(resource, ModuleFFL)` takes a `Uint8Array` or `ArrayBuffer`, or a promise of one. To use fetch, do something like this:

```js
const ffl = await FFL.initWithResource(await (await fetch(url)).arrayBuffer(), ModuleFFL);
```

### Check what already exists before writing a wrapper

| You want to | Use |
| --- | --- |
| Make a head model from Mii data (StoreData, Studio code, NX CharInfo, RFL, FFLiCharInfo) | `new CharModel(ffl, data, descOrExpFlag, materialClass, renderer)` |
| Change the Mii or its expressions without rebuilding the scene yourself | `CharModel.update(charModel, newData, renderer, descOrExpFlag, options)`; `options.texOnly` only redraws textures |
| Know which expressions are usable | `charModel.expressions`; `setExpression` throws `ExpressionNotSet` for others |
| Place something above the head (speech bubble, name tag) | `charModel.boundingBox` (excludes invisible shapes; `Box3.setFromObject` is too large) |
| Read the Mii data | `charModel.charInfo` (unpacked, read-only snapshot) or `charModel.charInfoBytes` (raw 288-byte FFLiCharInfo) |
| Export the Mii as FFLStoreData (96 bytes) | `charModel.getStoreData()`; the Mii must have a name, otherwise it throws (verification reason 45), as with Mii Studio data |
| Random Mii data | `getRandomCharInfo(ffl, gender, age, race)` |
| Render an icon to a canvas | `ModelIcon.create(charModel, renderer, { width, height })`; the default camera is `ModelIcon.getCamera()` |
| Free a model | `charModel.dispose()` |

### Bodies

- Body models are not included; the user must supply them.
- `helpers/BodyUtilities.js`:
  - `prepareBodyForCharModel(body, materialClass, favoriteColor, bodyScale, pantsColor)` sets up materials, colors and scaling.
  - `attachHeadToBody(body, head)` attaches the head to the body's head bone (it follows animations).
  - `getFaceCamera`, `getWholeBodyCamera`, `adjustCameraForBodyHead`, `disposeModel`.
- Body scale from the Mii's height and build: `charModel.getBodyScale()`. Per-bone scaling: `applyScaleDescToBones` and `detectModelDesc` in `helpers/ModelScaleDesc.js`, with `addSkeletonScalingExtensions` from `helpers/SkeletonScalingExtensions.js`.
- Colors: `charModel.favoriteColor` for the body, `pantsColors[PantsColor.*]` for the pants. Both are raw sRGB-encoded floats.
- Body and pants materials use `FFLModulateType.CUSTOM_BODY` and `FFLModulateType.CUSTOM_PANTS`.
- `examples/nodejs-icon-body-webgpu.js` is a complete example.

### Color space

`FFLShaderMaterial` and the other materials in `materials/` output sRGB directly. With post-processing or tone mapping on the renderer, colors are encoded twice and look washed out.

## What FFL.js does not do

FFL.js only does renders, and it will stay that way until it is eventually replaced with a greater, more capable library.

It does not:

- Provide assets.
- Provide Mii data color tables (for Mii parts). Colors are applied internally while rendering; only `charModel.favoriteColor` and `pantsColors` are exposed.
- Import every Mii data format. `CharModel` accepts FFLStoreData (96 bytes), RFL (Wii) data, FFLiCharInfo, Mii Studio data and NX (Switch) CharInfo. It rejects NX CoreData/StoreData and Ver3 data that is not padded to 96 bytes with a checksum.
- Handle Mii QR codes.
- Read console Mii database files.
- Provide getters and setters for each Mii data field. `charModel.charInfo` is a read-only snapshot. The only exports are `charModel.getStoreData()` and the raw `charModel.charInfoBytes`.

If you happen to write your own Mii data getters and setters, base them on the Switch (nn::mii) CharInfo format. These are good references:

- NintendoClientsWiki, "Mii Data (Switch)": https://github.com/kinnay/NintendoClientsWiki/blob/f7b66f54862b01ebb81dac4c6ec863516f68bd7a/Mii-Data-(Switch).md
- MiiPort, `include/mii_ext.h`: https://github.com/Genwald/MiiPort/blob/4ee38bbb8aa68a2365e9c48d59d7709f760f9b5d/include/mii_ext.h

Pass the result to `CharModel` as NX CharInfo (88 bytes).

## If you are working on FFL.js itself

- FFL.js is in maintenance mode while its successor is built. Keep changes small; no restructuring, no new runtime dependencies, no changes to the WASM build.
- ESM only. `// @ts-check` with JSDoc types; keep `dist/ffl.d.ts` in sync by building.
- Run `npm run lint`, `npm run check-types` and `npm run build` before finishing. `dist/` is tracked; commit build output deliberately.
- Do not commit resource files or body models.
