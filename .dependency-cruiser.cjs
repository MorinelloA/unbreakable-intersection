// The split between the parts, as rules. docs/decisions/0002-no-bundler.md says why the parts exist.
module.exports = {
  forbidden: [
    {
      name: "no-circular",
      severity: "error",
      from: {},
      to: { circular: true },
    },
    {
      name: "core-is-pure",
      comment: "site/core never touches the page, Node or a package.",
      severity: "error",
      from: { path: "^site/core/" },
      to: { pathNot: "^site/core/" },
    },
    {
      name: "checker-stands-alone",
      comment: "The checker judges every controller, so it shares no code with any of them.",
      severity: "error",
      from: { path: "^site/core/checker\\.mjs$" },
      to: {},
    },
    {
      name: "page-ships-only-itself",
      comment: "Nothing on the page may use the model, the tests, the tools, Node or a package.",
      severity: "error",
      from: { path: "^site/" },
      to: { pathNot: "^site/" },
    },
    {
      name: "model-stands-alone",
      comment: "The model checks the page's code, so it shares none of it.",
      severity: "error",
      from: { path: "^model/" },
      to: { pathNot: "^model/" },
    },
  ],
  options: {
    tsConfig: { fileName: "tsconfig.json" },
    doNotFollow: { path: "node_modules" },
  },
};
