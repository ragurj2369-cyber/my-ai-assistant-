// Shim: tools now live in the tools/ folder (definitions, calc, datetime,
// business, links, index). Old require("./tools") imports keep working.
module.exports = require("./tools/index");
