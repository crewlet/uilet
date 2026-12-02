import './Layer.css';

export {
  focusables,
  isComposing,
  isModalLayerOpen,
  layerCount,
  useBodyScrollLock,
  useEscapeWithin,
  useModalLayer,
  usePopupLayer,
  useRegionCovered,
} from './stack.js';
export type {
  DismissReason,
  LayerKind,
  ModalLayer,
  ModalLayerOptions,
  PopupLayer,
  PopupLayerOptions,
} from './stack.js';

export {
  LAYER_GAP,
  LAYER_REPOSITION_EVENT,
  anchorGone,
  outsideBounds,
  placeBeside,
  placePopup,
  viewportBounds,
  visibleBounds,
} from './place.js';
export type { BesidePlacement, Placement, PlacementRect, PlacementSize, PopupEntrance } from './place.js';

export { LayerHost, useLayerContainer, useLayerRegion } from './LayerHost.js';
export type { LayerHostProps, LayerHostScope, LayerHostTakes, LayerPlacement } from './LayerHost.js';
