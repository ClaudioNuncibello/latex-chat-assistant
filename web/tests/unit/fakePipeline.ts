import { type Mock, vi } from "vitest";

export class FakeEventSource extends EventTarget {
  static instances: FakeEventSource[] = [];
  readonly url: string;
  closed = false;

  constructor(url: string) {
    super();
    this.url = url;
    FakeEventSource.instances.push(this);
  }

  close(): void {
    this.closed = true;
  }
}

export function stubPipeline(): Mock<typeof fetch> {
  FakeEventSource.instances = [];
  let created = 0;
  const fakeFetch = vi.fn<typeof fetch>(async () => {
    created += 1;
    return new Response(JSON.stringify({ id: `job-${created}` }), {
      status: 202,
      headers: { "Content-Type": "application/json" },
    });
  });
  vi.stubGlobal("fetch", fakeFetch);
  vi.stubGlobal("EventSource", FakeEventSource);
  return fakeFetch;
}

export function emit(type: "succeeded" | "error"): void {
  const stream = FakeEventSource.instances.at(-1);
  if (stream === undefined) {
    throw new Error("no event stream was opened");
  }
  stream.dispatchEvent(new Event(type));
}
