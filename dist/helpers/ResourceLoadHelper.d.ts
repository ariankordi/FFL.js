export default ResourceLoadHelper;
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
declare class ResourceLoadHelper {
    /**
     * Inner HTML of the widget's <details> element. Elements that
     * change are marked with data-part.
     * @private
     */
    private static _widgetHTML;
    /**
     * Fetch the resource from a URL.
     * @param {string} url - The URL to fetch.
     * @returns {Promise<Uint8Array>} The response body.
     * @throws {Error} Throws if the response status is not OK.
     * @private
     */
    private static _fetchBytes;
    /**
     * If the data is a zip (detected by "PK" magic), extract the .dat resource from it with fflate.
     * Otherwise, return the data unchanged.
     * @param {Uint8Array} data - The raw file contents.
     * @returns {Uint8Array} The resource data.
     * @throws {Error} Throws if the zip exceeds the limits below or has no resource file.
     * @private
     */
    private static _maybeUnzipResource;
    /**
     * @param {Object} options - Initialization options.
     * @param {HTMLElement} options.container - The container element to insert the widget into.
     * @param {string|Uint8Array|null} options.initialResource
     * - The initial resource URL or bytes, or null to use the meta tag or prompt for a resource.
     * @param {function(Uint8Array): Promise<void>} options.onLoad -
     * Callback invoked when resource is loaded.
     * @throws {Error} Throws if the container is missing.
     */
    constructor({ container, initialResource, onLoad }: {
        container: HTMLElement;
        initialResource: string | Uint8Array | null;
        onLoad: (arg0: Uint8Array) => Promise<void>;
    });
    /** The container element in which to place the widget inside. */
    container: HTMLElement;
    /** The initial resource to load when calling {@link this.init} */
    initialResource: string | Uint8Array<ArrayBufferLike> | null;
    /** The callback to load the resource back into. */
    onLoad: (arg0: Uint8Array) => Promise<void>;
    /** @private */
    private _details;
    /** @private */
    private _status;
    /** @private */
    private _error;
    /** @private */
    private _fetchError;
    /** @private */
    private _urlInput;
    /**
     * Initialize the resource loader.
     * Inserts the widget into the container and attempts initial resource load.
     */
    init(): Promise<void>;
    /**
     * Get the resource bytes, unzip them if needed, and pass them to onLoad.
     * Errors from any step, including onLoad, are shown in the widget.
     * @param {function(): Promise<Uint8Array>} getBytes - Returns the raw file contents.
     * @private
     */
    private _load;
}
