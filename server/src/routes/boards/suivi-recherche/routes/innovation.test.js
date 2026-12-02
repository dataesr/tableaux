import assert from "node:assert/strict";
import { mock, test } from "node:test";

import { NotFoundError } from "../../../../commons/errors/index.js";

// node --experimental-test-module-mocks --test server/src/routes/boards/suivi-recherche/routes/innovation.test.js
let startupsRors = ["012345678"];
let brevetsRors = ["023456789", "012345678"];
const entitesCalls = [];

mock.module(new URL("../collections.js", import.meta.url), {
  namedExports: {
    getCollection: async (name) => {
      if (name === "startups") {
        if (startupsRors === null) throw new NotFoundError("startups absent");
        return { distinct: async () => startupsRors };
      }
      if (name === "brevets_science") {
        if (brevetsRors === null) throw new NotFoundError("brevets absent");
        return { distinct: async () => brevetsRors };
      }
      assert.equal(name, "entites");
      return {
        find: (filter) => {
          entitesCalls.push(filter);
          return {
            sort: () => ({
              toArray: async () => filter.entite_id.$in.map((id) => ({
                entite_id: id, nom: `Entité ${id}`,
                ...(id === "012345678" && { composantes_scanr: ["034567890", "045678901"] }),
              })),
            }),
            toArray: async () => [{ entite_id: "034567890", nom: "Composante" }],
          };
        },
      };
    },
  },
});

const { default: router } = await import("./innovation.js");

async function request(path, query = {}) {
  const handler = router.stack.find((layer) => layer.route?.path === path).route.stack[0].handle;
  let response;
  await handler({ query }, { json: (body) => { response = body; } });
  return response;
}

test("l'endpoint innovation/entites unit et dédoublonne les ROR startups et brevets", async () => {
  startupsRors = ["012345678"];
  brevetsRors = ["023456789", "012345678"];
  entitesCalls.length = 0;
  const res = await request("/suivi-recherche/innovation/entites");
  assert.deepEqual(entitesCalls[0], {
    entite_type: "etablissement",
    entite_id: { $in: ["012345678", "023456789"] },
  });
  assert.deepEqual(res.provenance, { startups_actif: true, brevets_actif: true });
  assert.deepEqual(res.data[0].composantes, [{ entite_id: "034567890", nom: "Composante" }]);
  assert.equal(res.data[1].composantes, undefined);
});

test("l'endpoint innovation/entites reste disponible si seul brevets est activé", async () => {
  startupsRors = null;
  brevetsRors = ["023456789"];
  const res = await request("/suivi-recherche/innovation/entites");
  assert.equal(res.data.length, 1);
  assert.deepEqual(res.provenance, { startups_actif: false, brevets_actif: true });
});

test("l'endpoint innovation/entites renvoie 404 si aucun jeu Innovation n'est activé", async () => {
  startupsRors = null;
  brevetsRors = null;
  await assert.rejects(() => request("/suivi-recherche/innovation/entites"), NotFoundError);
});
