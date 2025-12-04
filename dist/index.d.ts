import { PluginOption } from 'vite';

type Options = {
    stylesHtmlName?: string;
    scriptsHtmlName?: string;
    mainJsId?: string;
    mainJsName?: string;
    manifestJson?: string;
    gsRunDevId?: string;
};

declare function export_default(options?: Options): PluginOption;

export { export_default as default };
