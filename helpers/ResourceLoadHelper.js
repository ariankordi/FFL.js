// @ts-check

import { unzipSync } from 'fflate';

/**
 * A helper component to load the FFL resource, particularly for demos.
 * It displays an inline widget (inside a <details> element) that
 * catches errors and provides a UI for uploading or fetching the resource.
 * @example
 * import ResourceLoadHelper from './ResourceLoadHelper.js'; // Import loader as ESM.
 * // Construct new instance.
 * const loader = new ResourceLoadHelper({
 *	 container: document.getElementById('resourceContainer'), // Container for the UI.
 *	 initialResource: resourceURLOrBytes, // Set to null for none.
 *	 onLoad: async (resourceData) => {
 *     // Call initializeFFL(resourceData, window.ModuleFFL).
 *     // Then set up your Three.js scene and use FFL.js.
 *	 }
 * });
 * loader.init(); // Inserts the widget and attempts initial load.
 */
class ResourceLoadHelper {
	/**
	 * Inner HTML of the widget's <details> element. Elements that
	 * change are marked with data-part.
	 * @private
	 */
	static _widgetHTML = `
		<style>
			.ffl-resource-helper { max-width: 40em; margin: 1em 0; padding: 0.5em 1em; border: 1px solid #8886; border-radius: 6px; }
			.ffl-resource-helper summary { cursor: pointer; font-weight: bold; }
			.ffl-resource-helper p, .ffl-resource-helper form { margin: 0.75em 0 0; }
			.ffl-resource-helper small { display: block; margin-top: 0.25em; opacity: 0.75; }
			.ffl-resource-helper [data-part=error] { margin: 0.75em 0 0; padding: 0.5em; border: 1px solid red; border-radius: 4px; }
			.ffl-resource-helper [data-part=fetch-error] { padding-left: 0.5em; border-left: 4px solid orange; }
			.ffl-resource-helper form { display: flex; align-items: flex-end; gap: 0.5em; }
			.ffl-resource-helper form label { flex: 1; }
			.ffl-resource-helper form input[type=text] { box-sizing: border-box; width: 100%; }
		</style>
		<summary>Resource File <span data-part="status">(Not Loaded)</span></summary>
		<p>
			FFL.js needs the Mii rendering resource (<code>AFLResHigh_2_3.dat</code> or <code>FFLResHigh.dat</code>) to work.
			<a href="https://github.com/ariankordi/FFL.js/blob/master/README.md" target="_blank"><b>See the README for details.</b></a>
		</p>
		<div data-part="error" hidden></div>
		<p data-part="fetch-error" hidden>
			Could not fetch the resource file. Upload it below instead, or
			<a href="https://github.com/ariankordi/FFL.js/blob/master/README.md" target="_blank">refer to the README</a>.
		</p>
		<p>
			<label>
				Upload an FFL/AFL resource file (.dat or .zip):
				<input type="file" data-part="file-input" accept=".zip,.dat">
			</label>
			<small>
				If you need one, <a target="_blank" href="https://web.archive.org/web/20180502054513/http://download-cdn.miitomo.com/native/20180125111639/android/v2/asset_model_character_mii_AFLResHigh_2_3_dat.zip">download it from archive.org</a> and put it here. (The link won't work here b/c CORS)
			</small>
		</p>
		<form data-part="url-form">
			<!-- Psst: If you are lurking, you can try this URL: http://ia-proxy.fs3d.net:8989/20180502054513/http://download-cdn.miitomo.com/native/20180125111639/android/v2/asset_model_character_mii_AFLResHigh_2_3_dat.zip -->
			<!-- That is a CORS proxy hosted by Kaeru Team. However, since it is plain HTTP, it won't work from HTTPS. -->
			<label>
				Or load it from a URL with CORS enabled:
				<input type="text" data-part="url-input" placeholder="https://cdn.jsdelivr.net/gh/GloriousGlider8/gloriousglider8.github.io@8aab6ba/assets/FFLResMiddle.dat">
			</label>
			<input type="submit" value="Load">
		</form>
	`;

	/**
	 * @param {Object} options - Initialization options.
	 * @param {HTMLElement} options.container - The container element to insert the widget into.
	 * @param {string|Uint8Array|null} options.initialResource
	 * - The initial resource URL or bytes, or null to use the meta tag or prompt for a resource.
	 * @param {function(Uint8Array): Promise<void>} options.onLoad -
	 * Callback invoked when resource is loaded.
	 * @throws {Error} Throws if the container is missing.
	 */
	constructor({ container, initialResource, onLoad }) {
		if (!container) {
			throw new Error('ResourceLoadHelper: container element is required.');
		}
		/** The container element in which to place the widget inside. */
		this.container = container;
		/** The initial resource to load when calling {@link this.init} */
		this.initialResource = initialResource;
		/** The callback to load the resource back into. */
		this.onLoad = onLoad;

		// Build the widget now; it is inserted into the container by init().
		const details = document.createElement('details');
		details.className = 'ffl-resource-helper';
		details.innerHTML = ResourceLoadHelper._widgetHTML;
		/**
		 * @param {string} name - The data-part attribute of the element.
		 * @returns {HTMLElement} The element, which must exist.
		 * @throws {TypeError} Throws if the element is missing from the widget HTML.
		 */
		const part = (name) => {
			const element = details.querySelector(`[data-part="${name}"]`);
			if (!(element instanceof HTMLElement)) {
				throw new TypeError(`ResourceLoadHelper: widget part "${name}" is missing.`);
			}
			return element;
		};
		/** @private */
		this._details = details;
		/** @private */
		this._status = part('status');
		/** @private */
		this._error = part('error');
		/** @private */
		this._fetchError = part('fetch-error');
		/** @private */
		this._urlInput = /** @type {HTMLInputElement} */ (part('url-input'));

		const fileInput = /** @type {HTMLInputElement} */ (part('file-input'));
		fileInput.addEventListener('change', () => {
			const file = fileInput.files && fileInput.files[0];
			if (file) {
				this._load(async () => new Uint8Array(await file.arrayBuffer()));
			}
		});

		const urlForm = /** @type {HTMLFormElement} */ (part('url-form'));
		urlForm.addEventListener('submit', async (event) => {
			event.preventDefault();
			const url = this._urlInput.value.trim();
			if (!url) {
				return;
			}
			urlForm.inert = true; // Disable the form while submitting.
			try {
				await this._load(() => ResourceLoadHelper._fetchBytes(url));
			} finally {
				urlForm.inert = false;
			}
		});
	}

	/**
	 * Initialize the resource loader.
	 * Inserts the widget into the container and attempts initial resource load.
	 */
	async init() {
		/** Query selector for default resource fetch path, where the path is in content. */
		const DEFAULT_RESOURCE_FETCH_PATH_SELECTOR = 'meta[itemprop=ffl-js-resource-fetch-path]';

		this.container.append(this._details);
		const initial = this.initialResource;
		if (initial instanceof Uint8Array) {
			await this._load(async () => initial);
			return;
		}
		// If no resource is explicitly passed in, try to read this meta tag.
		const meta = /** @type {HTMLMetaElement|null} */
			(document.querySelector(DEFAULT_RESOURCE_FETCH_PATH_SELECTOR));
		const url = initial || (meta ? meta.content.trim() : '');
		if (url) {
			this._urlInput.value = url;
			await this._load(() => ResourceLoadHelper._fetchBytes(url));
			return;
		}
		// Otherwise, there is no default, so open the widget.
		this._details.open = true;
	}

	/**
	 * Get the resource bytes, unzip them if needed, and pass them to onLoad.
	 * Errors from any step, including onLoad, are shown in the widget.
	 * @param {function(): Promise<Uint8Array>} getBytes - Returns the raw file contents.
	 * @private
	 */
	async _load(getBytes) {
		this._error.hidden = true;
		this._fetchError.hidden = true;
		try {
			const resource = ResourceLoadHelper._maybeUnzipResource(await getBytes());
			await this.onLoad(resource);
			this._status.textContent = '(Loaded)';
		} catch (error) {
			const message = `${error instanceof Error ? error.message : error}` || 'Unknown error';
			this._error.textContent = message;
			this._error.hidden = false;
			// Point to the README when the resource could not be fetched at all.
			this._fetchError.hidden = !message.includes('Failed to fetch');
			this._details.open = true;
			console.error(error);
		}
	}

	/**
	 * Fetch the resource from a URL.
	 * @param {string} url - The URL to fetch.
	 * @returns {Promise<Uint8Array>} The response body.
	 * @throws {Error} Throws if the response status is not OK.
	 * @private
	 */
	static async _fetchBytes(url) {
		const response = await fetch(url);
		if (!response.ok) {
			throw new Error(`_fetchBytes: Failed to fetch resource at URL = ${url}, HTTP status = ${response.status}`);
		}
		return new Uint8Array(await response.arrayBuffer());
	}

	/**
	 * If the data is a zip (detected by "PK" magic), extract the .dat resource from it with fflate.
	 * Otherwise, return the data unchanged.
	 * @param {Uint8Array} data - The raw file contents.
	 * @returns {Uint8Array} The resource data.
	 * @throws {Error} Throws if the zip exceeds the limits below or has no resource file.
	 * @private
	 */
	static _maybeUnzipResource(data) {
		/** Expected file suffix for valid files. */
		const EXPECTED_SUFFIX_IN_ZIP = '.dat';
		/** Expected fourcc header. */
		const EXPECTED_FOURCC_IN_ZIP = 'FFRA';
		/** Maximum allowed number of files in the zip. */
		const MAX_FILES = 5;
		/** Maximum allowed directory recursion level. */
		const MAX_RECURSION_LEVEL = 10;
		/** Minimum allowed file size in bytes (90 kb). */
		const MIN_FILE_SIZE = 90 * 1024;

		if (data[0] !== 0x50 || data[1] !== 0x4B) { // "PK"
			return data;
		}

		// Check the limits from the zip directory, so that only .dat files are decompressed.
		let fileCount = 0;
		const files = unzipSync(data, {
			filter: (file) => {
				if (++fileCount > MAX_FILES) {
					throw new Error(`_maybeUnzipResource: Amount of files in zip exceeded ${MAX_FILES}.`);
				}
				if (file.name.split('/').length - 1 > MAX_RECURSION_LEVEL) {
					throw new Error(`_maybeUnzipResource: Recursion level in zip exceeded ${MAX_RECURSION_LEVEL}.`);
				}
				if (!file.name.endsWith(EXPECTED_SUFFIX_IN_ZIP)) {
					return false;
				}
				if (file.originalSize < MIN_FILE_SIZE) {
					throw new Error(`_maybeUnzipResource: File in zip ${file.name} is smaller than minimum: ${MIN_FILE_SIZE}.`);
				}
				return true;
			}
		});
		for (const fileData of Object.values(files)) {
			if (String.fromCharCode(...fileData.subarray(0, 4)) === EXPECTED_FOURCC_IN_ZIP) {
				return fileData;
			}
		}
		throw new Error(`_maybeUnzipResource: Input was a zip, but no file with required fourcc (${EXPECTED_FOURCC_IN_ZIP}) or suffix (${EXPECTED_SUFFIX_IN_ZIP}) was found in it.`);
	}
}

export default ResourceLoadHelper;
