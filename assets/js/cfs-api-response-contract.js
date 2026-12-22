(function (root) {
  "use strict";
  function validSuccess(response, data) {
    return response?.ok === true && data !== null && typeof data === "object" &&
      !Array.isArray(data) && data.ok === true;
  }
  root.CFSApiResponseContract = Object.freeze({ validSuccess });
})(globalThis);
