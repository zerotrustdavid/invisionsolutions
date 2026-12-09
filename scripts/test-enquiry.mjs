// Tests for the rules that decide what reaches the inbox. Plain node:test, no
// dependencies. Node 22 strips the types when importing the .ts file directly.
//
// Run: npm run test:enquiry
import test from "node:test";
import assert from "node:assert/strict";
import { parseEnquiry, createRateLimiter, FORM_SUBJECTS } from "../src/lib/enquiry.ts";
import {
  FORM_RECIPIENTS,
  PUBLIC_CONTACT_ADDRESS,
  INFO_ADDRESS,
  ADMIN_ADDRESS,
  BILLING_ADDRESS,
} from "../src/lib/mailboxes.ts";

const contact = {
  name: "Ada Lovelace",
  email: "ada@example.com",
  company: "Analytical Engines",
  engagement_type: "Project-based build",
  message: "Hello.\nSecond line.",
};
const ok = (kind, fields, extra = {}) => parseEnquiry({ kind, fields, ...extra });

test("a complete contact form is accepted and builds the email", () => {
  const r = ok("contact", contact);
  assert.equal(r.ok, true);
  assert.equal(r.spam, false);
  assert.equal(r.subject, FORM_SUBJECTS.contact);
  assert.equal(r.replyTo, "ada@example.com");
  for (const line of ["Name: Ada Lovelace", "Company: Analytical Engines", "Engagement type: Project-based build", "Message:\nHello.\nSecond line."])
    assert.ok(r.text.includes(line), `email text should contain: ${line}`);
  assert.ok(r.text.includes("/contact"));
});

test("subjects are the three expected lines", () => {
  assert.equal(FORM_SUBJECTS.contact, "New enquiry: Invision Solutions website");
  assert.equal(FORM_SUBJECTS.enquiry, "General enquiry: Invision Solutions website");
  assert.equal(FORM_SUBJECTS.testimonial, "New testimonial: Invision Solutions website");
});

test("no subject contains an em dash or en dash", () => {
  for (const [kind, subject] of Object.entries(FORM_SUBJECTS))
    assert.ok(!/[\u2013\u2014]/.test(subject), `${kind} subject contains a dash: ${subject}`);
});

test("the enquiry form does not need engagement type or company", () => {
  const rest = { name: contact.name, email: contact.email, message: contact.message };
  assert.equal(ok("enquiry", rest).ok, true);
});

test("the contact form does need engagement type", () => {
  const rest = { ...contact, engagement_type: undefined };
  const r = ok("contact", rest);
  assert.equal(r.ok, false);
  assert.deepEqual(r.fields, ["engagement_type"]);
});

test("the testimonial form needs its own fields and carries them through", () => {
  const f = {
    name: "A", email: "a@example.com", role: "CTO", company: "X",
    engagement: "Other", testimonial: "It went well.", permission: "No, this is private feedback",
  };
  const r = ok("testimonial", f);
  assert.equal(r.ok, true);
  assert.ok(r.text.includes("May I publish this?: No, this is private feedback"));
  assert.ok(r.text.includes("Testimonial:\nIt went well."));
  assert.equal(ok("testimonial", { ...f, permission: "" }).ok, false);
});

test("an unknown or inherited kind is refused", () => {
  for (const kind of ["sales", "", "__proto__", "constructor", undefined, 5])
    assert.equal(parseEnquiry({ kind, fields: contact }).ok, false, String(kind));
});

test("bodies that are not objects are refused", () => {
  for (const body of [null, undefined, "x", 5, [], [contact]])
    assert.equal(parseEnquiry(body).ok, false);
  assert.equal(parseEnquiry({ kind: "contact" }).ok, false);
  assert.equal(parseEnquiry({ kind: "contact", fields: [] }).ok, false);
});

test("a filled honeypot is silently spam, whatever else is in the body", () => {
  const r = parseEnquiry({ kind: "contact", fields: {}, botcheck: "1" });
  assert.deepEqual(r, { ok: true, spam: true });
});

test("a bad email is refused, including header-injection attempts", () => {
  for (const email of ["", "nope", "a@b", "a b@example.com", "a@example.com\nBcc: x@y.com", "<a@example.com>", "a@example.com, b@example.com", "\"a\"@example.com"])
    assert.equal(ok("enquiry", { ...contact, email }).ok, false, JSON.stringify(email));
});

test("a newline in a one-line field is refused, in a block field it is kept", () => {
  assert.equal(ok("enquiry", { ...contact, name: "Ada\nBcc: x@y.com" }).ok, false);
  assert.equal(ok("enquiry", { ...contact, message: "a\n\nb" }).ok, true);
});

test("length limits apply", () => {
  assert.equal(ok("enquiry", { ...contact, message: "x".repeat(5000) }).ok, true);
  const r = ok("enquiry", { ...contact, message: "x".repeat(5001) });
  assert.equal(r.ok, false);
  assert.deepEqual(r.fields, ["message"]);
  assert.equal(ok("enquiry", { ...contact, name: "x".repeat(201) }).ok, false);
});

test("non-string values are refused", () => {
  assert.equal(ok("enquiry", { ...contact, name: ["Ada"] }).ok, false);
  assert.equal(ok("enquiry", { ...contact, message: { a: 1 } }).ok, false);
  assert.equal(ok("enquiry", { ...contact, name: 5 }).ok, false);
});

test("unlisted fields are ignored and never reach the email", () => {
  const r = ok("enquiry", { ...contact, subject: "Free money", bcc: "x@y.com", to: "x@y.com" });
  assert.equal(r.ok, true);
  assert.equal(r.subject, FORM_SUBJECTS.enquiry);
  assert.ok(!/Free money|x@y\.com/.test(r.text));
});

test("control characters are stripped and whitespace-only fields count as missing", () => {
  const r = ok("enquiry", { ...contact, message: "hello\u0000\u0007 there" });
  assert.ok(r.text.includes("hello there"));
  assert.equal(ok("enquiry", { ...contact, message: "   \n  " }).ok, false);
});

test("the rate limiter allows the limit, then refuses, then recovers", () => {
  let t = 0;
  const allow = createRateLimiter(3, 1000, () => t);
  assert.deepEqual([allow("a"), allow("a"), allow("a"), allow("a")], [true, true, true, false]);
  assert.equal(allow("b"), true, "another visitor is unaffected");
  t = 1001;
  assert.equal(allow("a"), true, "the window has passed");
});

test("each form is delivered to the address its own page shows", () => {
  // The owner's routing, 9 December 2026. The pages showing these addresses are
  // checked by e2e/behave.mjs.
  assert.deepEqual(FORM_RECIPIENTS, {
    contact: PUBLIC_CONTACT_ADDRESS,
    enquiry: INFO_ADDRESS,
    testimonial: PUBLIC_CONTACT_ADDRESS,
  });
  assert.equal(PUBLIC_CONTACT_ADDRESS, "contact@invisionsolutions.co.uk");
  assert.equal(INFO_ADDRESS, "info@invisionsolutions.co.uk");
});

test("every form has a recipient, and every recipient is a published address", () => {
  assert.deepEqual(Object.keys(FORM_RECIPIENTS).sort(), Object.keys(FORM_SUBJECTS).sort());
  const published = [PUBLIC_CONTACT_ADDRESS, INFO_ADDRESS, ADMIN_ADDRESS, BILLING_ADDRESS];
  for (const [kind, to] of Object.entries(FORM_RECIPIENTS))
    assert.ok(published.includes(to), `${kind} goes to ${to}, which the site does not publish`);
});

// Turnstile: the server-side decision, with Cloudflare's siteverify stubbed.
// The live widget is exercised in CI with Cloudflare's published test keys
// (e2e/turnstile.mjs); these cover every answer siteverify can give.
import { verifyTurnstile } from "../src/lib/turnstile.ts";

const answer = (status, body) => async (url, init) => {
  answer.calls.push({ url, body: JSON.parse(init.body) });
  return new Response(typeof body === "string" ? body : JSON.stringify(body), { status });
};
answer.calls = [];

test("turnstile: no token, or a malformed one, fails without asking Cloudflare", async () => {
  answer.calls = [];
  const stub = answer(200, { success: true });
  for (const token of [undefined, null, "", 42, "x".repeat(2049)])
    assert.equal((await verifyTurnstile(token, "s", undefined, stub)).verdict, "fail");
  assert.equal(answer.calls.length, 0);
});

test("turnstile: Cloudflare's success passes, and the request carries secret, token and address", async () => {
  answer.calls = [];
  const r = await verifyTurnstile("tok", "sec", "203.0.113.9", answer(200, { success: true, "error-codes": [] }));
  assert.equal(r.verdict, "pass");
  assert.equal(answer.calls[0].url, "https://challenges.cloudflare.com/turnstile/v0/siteverify");
  assert.deepEqual(answer.calls[0].body, { secret: "sec", response: "tok", remoteip: "203.0.113.9" });
});

test("turnstile: no address means none is sent", async () => {
  answer.calls = [];
  await verifyTurnstile("tok", "sec", undefined, answer(200, { success: true }));
  assert.deepEqual(answer.calls[0].body, { secret: "sec", response: "tok" });
});

test("turnstile: a rejected token is the visitor's fail, not an error", async () => {
  for (const codes of [["invalid-input-response"], ["timeout-or-duplicate"], []])
    assert.equal((await verifyTurnstile("tok", "s", undefined, answer(200, { success: false, "error-codes": codes }))).verdict, "fail");
});

test("turnstile: a bad secret, Cloudflare's own fault, or no answer is an error, never a pass", async () => {
  for (const codes of [["invalid-input-secret"], ["missing-input-secret"], ["internal-error"]])
    assert.equal((await verifyTurnstile("tok", "s", undefined, answer(200, { success: false, "error-codes": codes }))).verdict, "error");
  assert.equal((await verifyTurnstile("tok", "s", undefined, answer(500, { success: true }))).verdict, "error");
  assert.equal((await verifyTurnstile("tok", "s", undefined, answer(200, "<html>not json"))).verdict, "error");
  const down = async () => { throw new TypeError("fetch failed"); };
  assert.equal((await verifyTurnstile("tok", "s", undefined, down)).verdict, "error");
});

test("turnstile: only a literal true is success", async () => {
  for (const success of ["true", 1, null, undefined])
    assert.notEqual((await verifyTurnstile("tok", "s", undefined, answer(200, { success }))).verdict, "pass");
});
