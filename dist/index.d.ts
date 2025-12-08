import { PluginOption } from 'vite';

type Options = {
    stylesHtmlName?: string;
    scriptsHtmlName?: string;
    mainJsId?: string;
    mainGsName?: string;
    manifestJson?: string;
    devClientId?: string;
    noBaseTop?: boolean;
};

declare function export_default(options?: Options): PluginOption;

export { export_default as default };
