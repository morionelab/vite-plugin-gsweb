import { PluginOption } from 'vite';

type Options = {};
declare function pre(options?: Options): PluginOption;
declare function post(): PluginOption;
declare const _default: [typeof pre, typeof post];

export { _default as default };
