import { DurableObject } from "cloudflare:workers";

export class Directory extends DurableObject<Env> {}

export class UserAccount extends DurableObject<Env> {}

export class BaitSession extends DurableObject<Env> {}

export default {
  async fetch(): Promise<Response> {
    return new Response("Backfire Worker scaffold", {
      headers: { "content-type": "text/plain; charset=utf-8" },
    });
  },
} satisfies ExportedHandler<Env>;
