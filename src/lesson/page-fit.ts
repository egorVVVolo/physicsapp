// Lay out whole teaching blocks. Sizes are measured after fonts, diagrams and
// operating-system text size have been applied; nothing here scales the content.
export type PageBlock = { height: number; keepWithNext?: boolean };
export type PageSpan = { from: number; to: number; height: number };

export function packBlocks(blocks: readonly PageBlock[], available: number, gap: number): PageSpan[] {
  const pages: PageSpan[] = [];
  let from = 0, used = 0;
  let nonEmpty = false;
  const finish = (to: number) => {
    pages.push({ from, to, height: used });
    from = to; used = 0; nonEmpty = false;
  };
  for (let i = 0; i < blocks.length; i++) {
    const h = Math.max(0, blocks[i].height);
    if (!h) continue;
    // Keep an instruction with the control it introduces if both could share
    // an empty page. Never reserve space for an impossible pair.
    let next = i + 1;
    while (next < blocks.length && blocks[next].height <= 0) next++;
    const pair = blocks[i].keepWithNext && next < blocks.length ? h + gap + blocks[next].height : h;
    const reserve = pair <= available ? pair : h;
    if (nonEmpty && used + gap + reserve > available) finish(i);
    used += (nonEmpty ? gap : 0) + h;
    nonEmpty = true;
  }
  finish(blocks.length);
  return pages;
}

export function pageOfBlock(pages: readonly PageSpan[], index: number): number {
  const found = pages.findIndex(page => page.from <= index && index < page.to);
  return found < 0 ? 0 : found;
}

export function fitPhonePages(blocks: readonly PageBlock[], height: number, gap: number, railHeight: number) {
  const first = packBlocks(blocks, height, gap);
  // Only charge the navigation strip when there are actually two or more
  // pages. This decision uses the unoccupied body and cannot oscillate.
  return first.length > 1 ? packBlocks(blocks, Math.max(0, height - railHeight), gap) : first;
}
