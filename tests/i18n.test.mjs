import test from "node:test";
import assert from "node:assert/strict";
import { STRINGS } from "../js/i18n-strings.mjs";

const places = (s) => (String(s).match(/\{\w+\}/g) ?? []).sort().join();
test("EN and NL have the same keys and the same placeholders", () => {
  assert.deepEqual(Object.keys(STRINGS.nl).sort(), Object.keys(STRINGS.en).sort());
  for (const k of Object.keys(STRINGS.en)) assert.equal(places(STRINGS.nl[k]), places(STRINGS.en[k]), k);
});
