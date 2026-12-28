import { describe, expect, it } from "vitest";
import { privateWords, problemsIn, withoutBotLines } from "../../tools/checks/private-details.mjs";

// Put together here, so that this file passes the check it tests.
const AT = "@";
const WINDOWS_HOME = ["C:", "Users", "someone", "notes.txt"].join("\\");
const LINUX_HOME = ["", "home", "someone", "notes.txt"].join("/");
const MOUNTED_HOME = ["", "mnt", "c", "Users", "someone"].join("/");
const CREDIT = ["Co-Authored", "By: A Tool"].join("-");

describe("a file fit to publish", () => {
  it.each([
    "npm run check\n",
    `uses: actions/checkout${AT}3d3c42e5aac5ba805825da76410c181273ba90b1\n`,
    `ghcr.io/rattle-tools/rattle${AT}sha256:63a26ab8\n`,
    `import { test } from "${AT}playwright/test"; // playwright${AT}1.64.0\n`,
    "https://github.com/anthropics/rattle\n",
  ])("may say %j", (text) => {
    expect(problemsIn(text, ["someone"])).toEqual([]);
  });
});

describe("a file with something planted in it", () => {
  it.each([
    [WINDOWS_HOME, "names a Windows home folder"],
    [WINDOWS_HOME.replaceAll("\\", "/"), "names a Windows home folder"],
    [LINUX_HOME, "names a Linux home folder"],
    [MOUNTED_HOME, "names a Windows drive, as Linux sees it"],
    [`Write to someone${AT}example.com.`, "has an email address"],
    [`A subject\n\n${CREDIT}`, "has an added credit line"],
    ["one line\r\nand another", "has Windows line endings"],
    ["Built by SOMEONE", 'says "someone"'],
  ])("fails for %j", (text, problem) => {
    expect(problemsIn(text, ["someone"])).toContain(problem);
  });

  it("is searched for paths and names even if it isn't text", () => {
    expect(problemsIn(`\0asm\r\n${LINUX_HOME}`, ["someone"])).toEqual([
      "names a Linux home folder",
      'says "someone"',
    ]);
  });
});

describe("a commit by GitHub's update bot", () => {
  const BOT = "dependabot[bot]";
  const SIGNED = `Bump a tool from 1 to 2\n\nSigned-off-by: ${BOT} <support${AT}github.com>`;
  const MERGED = `${SIGNED}\n${["Co-authored", "by: "].join("-")}${BOT} <1+${BOT}${AT}users.noreply.github.com>`;

  it.each([SIGNED, MERGED])("may carry the lines it signs with: %j", (message) => {
    expect(problemsIn(message, [])).not.toEqual([]);
    expect(problemsIn(withoutBotLines(message), [])).toEqual([]);
  });

  it.each([
    [`Signed-off-by: Someone <someone${AT}example.com>`, "has an email address"],
    [`Signed-off-by: ${BOT} <someone${AT}example.com>`, "has an email address"],
    [CREDIT, "has an added credit line"],
  ])("may not carry %j too", (line, problem) => {
    expect(problemsIn(withoutBotLines(`${MERGED}\n${line}`), [])).toEqual([problem]);
  });
});

describe("the words to look for", () => {
  it("are the user's name and the listed ones", () => {
    expect(privateWords("Someone", ["Project X", "", " "])).toEqual(["someone", "project x"]);
  });

  it("leave out names that many computers share", () => {
    expect(privateWords("runner", [])).toEqual([]);
    expect(privateWords("jo", [])).toEqual([]);
  });
});
