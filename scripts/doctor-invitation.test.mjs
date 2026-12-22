import test from "node:test";
import assert from "node:assert/strict";
import { inviteDoctor } from "./doctor-invitation.mjs";
import { digest } from "../app/staff/store.mjs";

const email = "doctor@example.invalid";

test("an existing email blocks all writes regardless of role or status", async () => {
  for (const status of ["pending", "active", "invited", "disabled", "rejected"]) {
    const users = {
      async findOne(filter) {
        assert.deepEqual(filter, { email });
        return { status, role: status === "pending" ? "receptionist" : "doctor" };
      },
    };
    assert.equal(await inviteDoctor({ collection: () => users }, email, "Test"), null);
  }
});

test("two simultaneous invitations issue one token and one audit event", async () => {
  const events = [];
  let account;
  const users = {
    async findOne() { return account; },
    async insertOne(doc) {
      if (account) throw Object.assign(new Error(), {code: 11000, keyPattern: {email: 1}});
      account = doc;
      return {insertedId: "new"};
    },
  };
  const db = {collection: key => key === "users" ? users : {insertOne: event => events.push(event)}};
  const tokens = await Promise.all([inviteDoctor(db,email,"A"), inviteDoctor(db,email,"B")]);
  assert.equal(tokens.filter(Boolean).length, 1);
  assert.equal(digest(tokens.find(Boolean)), account.invite);
  assert.equal(events.length, 1);
  assert.equal(events[0].target, "new");
});
