import { PluginOption } from 'vite';

type Options = {
    stylesHtmlName?: string;
    scriptsHtmlName?: string;
};

declare function export_default(options?: Options): PluginOption;

export { export_default as default };
