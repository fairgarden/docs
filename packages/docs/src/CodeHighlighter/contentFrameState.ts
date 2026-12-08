/** What the content tells the `ContentFrame` around it (`useCode` does). */
export interface ContentFrameReport {
  /** The variants the content can show. */
  variants: string[];
  /** The variant it has selected. */
  selectedVariant: string;
  /** Selects another variant. */
  selectVariant: (variant: string | null) => void;
}

/** What a `ContentFrame` has from the content. */
export interface ContentFrameState {
  /** What the content last reported, or `null` before it has reported at all. */
  content: Pick<ContentFrameReport, 'variants' | 'selectedVariant'> | null;
  /** Whether a content is mounted that can select another variant. */
  selectable: boolean;
}

/** Whether the two lists have the same items in the same order. */
function haveSameItems(items: string[], others: string[]) {
  return items.length === others.length && items.every((item, index) => item === others[index]);
}

/**
 * The frame's state after the content reports, or unmounts (`null`). The same object
 * when nothing changed, so a report on every commit costs no render. A content that
 * unmounts leaves the variant it had selected on show.
 */
export function reduceContentFrameState(
  state: ContentFrameState,
  report: Pick<ContentFrameReport, 'variants' | 'selectedVariant'> | null,
): ContentFrameState {
  if (!report) {
    return state.selectable ? { ...state, selectable: false } : state;
  }
  if (
    state.selectable &&
    state.content?.selectedVariant === report.selectedVariant &&
    haveSameItems(state.content.variants, report.variants)
  ) {
    return state;
  }
  return {
    content: { variants: report.variants, selectedVariant: report.selectedVariant },
    selectable: true,
  };
}
