export const MIN_OCCLUSION_ZOOM = 1;
export const MAX_OCCLUSION_ZOOM = 4;
export const ZOOM_BUTTON_STEP = 0.5;

export interface ViewportTransform {
    zoom: number;
    panX: number;
    panY: number;
}

export interface ViewportSize {
    width: number;
    height: number;
}

export const IDENTITY_VIEWPORT: ViewportTransform = {
    zoom: 1,
    panX: 0,
    panY: 0,
};

/**
 * Clamps a zoom factor within [MIN_OCCLUSION_ZOOM, MAX_OCCLUSION_ZOOM].
 */
export function clampZoom(zoom: number): number {
    if (!Number.isFinite(zoom)) {
        return MIN_OCCLUSION_ZOOM;
    }
    const clamped = Math.max(MIN_OCCLUSION_ZOOM, Math.min(MAX_OCCLUSION_ZOOM, zoom));
    return Math.round(clamped * 1000) / 1000;
}

/**
 * Clamps pan offsets so the zoomed viewport never drifts past the edges of its container.
 */
export function clampPan(
    panX: number,
    panY: number,
    zoom: number,
    size: ViewportSize
): { panX: number; panY: number } {
    if (zoom <= MIN_OCCLUSION_ZOOM || size.width <= 0 || size.height <= 0) {
        return { panX: 0, panY: 0 };
    }
    const minPanX = size.width * (1 - zoom);
    const minPanY = size.height * (1 - zoom);
    return {
        panX: Math.max(minPanX, Math.min(0, panX)),
        panY: Math.max(minPanY, Math.min(0, panY)),
    };
}

/**
 * Updates zoom level while keeping the given container-space focal point stationary.
 */
export function zoomAroundPoint(
    current: ViewportTransform,
    nextZoomRaw: number,
    focal: { x: number; y: number },
    size: ViewportSize
): ViewportTransform {
    const nextZoom = clampZoom(nextZoomRaw);
    if (nextZoom <= MIN_OCCLUSION_ZOOM || size.width <= 0 || size.height <= 0) {
        return IDENTITY_VIEWPORT;
    }

    const baseZoom = current.zoom > 0 ? current.zoom : MIN_OCCLUSION_ZOOM;
    const unzoomedX = (focal.x - current.panX) / baseZoom;
    const unzoomedY = (focal.y - current.panY) / baseZoom;
    const rawPanX = focal.x - unzoomedX * nextZoom;
    const rawPanY = focal.y - unzoomedY * nextZoom;
    const clamped = clampPan(rawPanX, rawPanY, nextZoom, size);

    return {
        zoom: nextZoom,
        panX: clamped.panX,
        panY: clamped.panY,
    };
}

/**
 * Converts container-relative pixel coordinates into natural image coordinates.
 */
export function screenToImageCoords(
    screenPt: { x: number; y: number },
    transform: ViewportTransform,
    viewportSize: ViewportSize,
    imageSize: ViewportSize
): { x: number; y: number } {
    if (
        viewportSize.width <= 0 ||
        viewportSize.height <= 0 ||
        imageSize.width <= 0 ||
        imageSize.height <= 0 ||
        transform.zoom <= 0
    ) {
        return { x: 0, y: 0 };
    }

    const scaledWidth = viewportSize.width * transform.zoom;
    const scaledHeight = viewportSize.height * transform.zoom;
    return {
        x: ((screenPt.x - transform.panX) / scaledWidth) * imageSize.width,
        y: ((screenPt.y - transform.panY) / scaledHeight) * imageSize.height,
    };
}

/**
 * Converts a natural image-space rectangle into container-relative screen coordinates.
 */
export function imageToScreenRect(
    box: { x: number; y: number; width: number; height: number },
    transform: ViewportTransform,
    viewportSize: ViewportSize,
    imageSize: ViewportSize
): { x: number; y: number; width: number; height: number } {
    if (
        viewportSize.width <= 0 ||
        viewportSize.height <= 0 ||
        imageSize.width <= 0 ||
        imageSize.height <= 0
    ) {
        return { x: 0, y: 0, width: 0, height: 0 };
    }

    const scaleX = (viewportSize.width * transform.zoom) / imageSize.width;
    const scaleY = (viewportSize.height * transform.zoom) / imageSize.height;
    return {
        x: transform.panX + box.x * scaleX,
        y: transform.panY + box.y * scaleY,
        width: box.width * scaleX,
        height: box.height * scaleY,
    };
}
