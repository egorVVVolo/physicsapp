// A web reload checkpoint is per browser tab, not persistent practice memory or a native resume promise.
export type PracticeTab = { open(owner: object, mode: string): string | null; write(owner: object, raw: string | null): void };
export const practiceTab: PracticeTab = { open: () => null, write: () => {} };
