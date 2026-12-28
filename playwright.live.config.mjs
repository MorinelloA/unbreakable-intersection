import tests from "./playwright.config.mjs";

// The same tests on the live page: npm run check:live
//
// Every one of them also fails if the page asks another site for something.
export default {
  ...tests,
  use: { ...tests.use, baseURL: "https://tonyt908.com/intersection/" },
  webServer: undefined,
};
