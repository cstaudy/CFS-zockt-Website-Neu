import assert from "node:assert/strict";
import { pageResult, parsePagination, paginationLimits } from "../src/pagination.js";

const url = value => new URL(`http://localhost/api/test${value}`);
assert.deepEqual(parsePagination(url("")), { limit: 50, offset: 0 });
assert.deepEqual(parsePagination(url("?limit=999&offset=20000")), { limit: 100, offset: 10_000 });
assert.deepEqual(parsePagination(url("?limit=-1&offset=nope")), { limit: 50, offset: 0 });
assert.deepEqual(pageResult([1, 2, 3], { limit: 2, offset: 4 }), {
  rows: [1, 2], pagination: { limit: 2, offset: 4, has_more: true }
});
assert.deepEqual(pageResult([1], { limit: 2, offset: 0 }), {
  rows: [1], pagination: { limit: 2, offset: 0, has_more: false }
});
assert.equal(paginationLimits.max_limit, 100);
console.log("Pagination contract: bounded limit/offset, has_more and shared limits passed.");
