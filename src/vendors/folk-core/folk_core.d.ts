/* tslint:disable */
/* eslint-disable */

/**
 * Parse lyric file `content` in the format keyed `format` (`lrc`, `lrcA2`,
 * `yrc`, `qrc`, `lyl`, `lys`, `lqe` or `spl`). Returns `Persist` JSON.
 */
export function parseLyrics(format: string, content: string): string;

/**
 * Print `Persist` JSON in the format keyed `format`.
 */
export function stringifyLyrics(format: string, persist_json: string): string;

/**
 * The format keys this build supports.
 */
export function supportedFormats(): string[];

export type InitInput = RequestInfo | URL | Response | BufferSource | WebAssembly.Module;

export interface InitOutput {
    readonly memory: WebAssembly.Memory;
    readonly parseLyrics: (a: number, b: number, c: number, d: number) => [number, number, number, number];
    readonly stringifyLyrics: (a: number, b: number, c: number, d: number) => [number, number, number, number];
    readonly supportedFormats: () => [number, number];
    readonly __wbindgen_externrefs: WebAssembly.Table;
    readonly __wbindgen_malloc: (a: number, b: number) => number;
    readonly __wbindgen_realloc: (a: number, b: number, c: number, d: number) => number;
    readonly __wbindgen_free: (a: number, b: number, c: number) => void;
    readonly __externref_table_dealloc: (a: number) => void;
    readonly __externref_drop_slice: (a: number, b: number) => void;
    readonly __wbindgen_start: () => void;
}

export type SyncInitInput = BufferSource | WebAssembly.Module;

/**
 * Instantiates the given `module`, which can either be bytes or
 * a precompiled `WebAssembly.Module`.
 *
 * @param {{ module: SyncInitInput }} module - Passing `SyncInitInput` directly is deprecated.
 *
 * @returns {InitOutput}
 */
export function initSync(module: { module: SyncInitInput } | SyncInitInput): InitOutput;

/**
 * If `module_or_path` is {RequestInfo} or {URL}, makes a request and
 * for everything else, calls `WebAssembly.instantiate` directly.
 *
 * @param {{ module_or_path: InitInput | Promise<InitInput> }} module_or_path - Passing `InitInput` directly is deprecated.
 *
 * @returns {Promise<InitOutput>}
 */
export default function __wbg_init (module_or_path?: { module_or_path: InitInput | Promise<InitInput> } | InitInput | Promise<InitInput>): Promise<InitOutput>;
