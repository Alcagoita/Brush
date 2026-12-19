/** What the tests need of the Workers runtime's `cloudflare:workers`. */
export class DurableObject<Env = unknown> {
  constructor(protected ctx: DurableObjectState, protected env: Env) {}
}
