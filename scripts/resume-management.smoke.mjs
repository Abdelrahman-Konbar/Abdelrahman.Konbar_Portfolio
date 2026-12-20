import assert from "node:assert/strict";
import {
  publishResume,
  validateResume,
  updateResumeReference,
} from "../src/content/resumeManagement.ts";
const pdf = new File(["%PDF-1.7\nexample"], "resume.pdf", { type: "application/pdf" });
await assert.rejects(() =>
  validateResume(new File(["wrong"], "resume.pdf", { type: "application/pdf" })),
);
await assert.rejects(() =>
  validateResume(new File(["%PDF-"], "resume.txt", { type: "text/plain" })),
);
const originalFetch = globalThis.fetch;
globalThis.fetch = async () => new Response("%PDF-1.7");
function mock(fail = "") {
  const state = {
    profile: { name: "Owner", resumePdfUrl: "https://old.example/cv.pdf" },
    resume: { other: "keep" },
    status: "published",
    updated_at: "one",
  };
  const client = {
    storage: {
      from(bucket) {
        return {
          upload: async () => ({ error: fail === "upload" ? { message: "fail" } : null }),
          createSignedUrl: async () => ({
            error: fail === "signed" ? { message: "fail" } : null,
            data: { signedUrl: "https://example.test/doc" },
          }),
        };
      },
    },
    functions: {
      invoke: async () => ({
        error: fail === "promote" ? { message: "fail" } : null,
        data: { bucket: "portfolio-published", storagePath: "published/x/cv.pdf" },
      }),
    },
    from(table) {
      return {
        insert: async () => ({ error: fail === "metadata" ? { message: "fail" } : null }),
        select() {
          return {
            eq() {
              return { single: async () => ({ data: state, error: null }) };
            },
          };
        },
        update(row) {
          return {
            eq() {
              return {
                eq() {
                  return {
                    select: async () => {
                      if (fail === "conflict") return { data: [], error: null };
                      Object.assign(state, row);
                      return { data: [{ id: "primary" }], error: null };
                    },
                  };
                },
              };
            },
          };
        },
      };
    },
  };
  return { client, state };
}
for (const f of ["upload", "metadata", "promote", "signed", "conflict"]) {
  const { client, state } = mock(f);
  await assert.rejects(() => publishResume(client, pdf, () => {}));
  assert.equal(state.profile.resumePdfUrl, "https://old.example/cv.pdf");
  assert.equal(state.status, "published");
}
const { client, state } = mock();
const id = await publishResume(client, pdf, () => {});
assert.equal(state.profile.resumeMediaId, id);
assert.equal(state.resume.mediaId, id);
assert.equal(state.profile.name, "Owner");
assert.equal(state.resume.other, "keep");
await updateResumeReference(client, null);
assert.equal(state.profile.resumeMediaId, null);
assert.equal(state.resume.mediaId, null);
await publishResume(client, pdf, () => {});
assert.ok(state.profile.resumeMediaId);
globalThis.fetch = originalFetch;
console.log("Resume upload, failure, conflict, removal and re-upload mocks passed.");
