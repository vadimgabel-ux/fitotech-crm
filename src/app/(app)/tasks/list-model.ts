import type { ListTask, UpdatePatch } from './list-data';

// What the list holds for each task while it is on screen: the server's row,
// a key the browser invented (so a row keeps its identity from the moment it is
// typed, before the server has given it an id), the reason its last write
// failed, and whether it is finished-but-still-showing — the few seconds after
// a tap in which the circle can be tapped again to take it back.
export type Item = ListTask & {
  k: string;
  err: string | null;
  lingering: boolean;
};

export const toItem = (t: ListTask): Item => ({ ...t, k: t.id, err: null, lingering: false });

/** What a row and the detail panel may ask of the list. */
export type Ops = {
  toggleDone(k: string): void;
  patch(k: string, local: Partial<ListTask>, server: UpdatePatch): void;
  openPanel(k: string): void;
  dismissError(k: string): void;
  announce(text: string): void;
  /** One place up or down among the rows it is ordered with. */
  move(k: string, dir: -1 | 1): void;
  indent(k: string): void;
  outdent(k: string): void;
  /** Where a row's neighbours are, for the keyboard. */
  focusRow(k: string, dir: -1 | 1): void;
  canMove(k: string, dir: -1 | 1): boolean;
  canIndent(k: string): boolean;
  // Drag, mouse only.
  dragStart(k: string): void;
  dragEnd(): void;
  dragOver(k: string, pos: 'before' | 'after'): boolean;
  drop(): void;
};
