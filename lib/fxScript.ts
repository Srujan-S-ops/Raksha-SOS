/**
 * Runs before first paint (inline in the layout): marks low-end phones so glass falls back to
 * cheaper materials. Low memory or few cores are the best cheap signals the WebView gives us.
 */
export const FX_SCRIPT = `(function(){try{var m=navigator.deviceMemory||8,c=navigator.hardwareConcurrency||8;if(m<=3||c<=4)document.documentElement.setAttribute('data-fx','lite');}catch(e){}})();`;
