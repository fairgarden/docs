/** What the content tells the `ContentFrame` around it (`useCode` does). */
export interface ContentFrameReport {
  /** The variants the content can show. */
  variants: string[];
  /** The variant it shows. */
  selectedVariant: string;
  /** Shows another variant. */
  selectVariant: (variant: string | null) => void;
}

/** What a `ContentFrame` knows of the variants: from the server at first, then the content. */
export interface ContentFrameState {
  variants: string[];
  selectedVariant: string;
  /** Whether the content has yet to report, so no other variant can be shown. */
  loading: boolean;
}

function haveSameItems(items: string[], others: string[]) {
  return items.length === others.length && items.every((item, index) => item === others[index]);
}

/**
 * The frame's state after the content reports, or unmounts (`null`). The same object
 * when nothing changed, so a report on every commit costs no render. A content that
 * unmounts leaves the variant it showed on show.
 */
export function reduceContentFrameState(
  state: ContentFrameState,
  report: Pick<ContentFrameReport, 'variants' | 'selectedVariant'> | null,
): ContentFrameState {
  if (!report) {
    return state.loading ? state : { ...state, loading: true };
  }
  if (
    !state.loading &&
    state.selectedVariant === report.selectedVariant &&
    haveSameItems(state.variants, report.variants)
  ) {
    return state;
  }
  return { variants: report.variants, selectedVariant: report.selectedVariant, loading: false };
}
