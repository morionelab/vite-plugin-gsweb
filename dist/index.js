const PLUGIN_NAME_PRE = "gsweb-pre";
const PLUGIN_NAME_POST = "gsweb-post";
function pre(options) {
  return {
    name: PLUGIN_NAME_PRE
  };
}
function post() {
  return {
    name: PLUGIN_NAME_POST
  };
}
var index = [pre, post];

export { index as default };
