/* The three little helpers both the invite and the creator use. Loaded before everything that needs them (tools/build.js). */
window.Dom = {
  $: function (s, root) { return (root || document).querySelector(s); },
  $$: function (s, root) { return Array.prototype.slice.call((root || document).querySelectorAll(s)); },
  esc: function (s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
};
