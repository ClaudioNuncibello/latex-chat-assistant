import { afterEach, expect, test, vi } from "vitest";
import { jobUrl, runJob } from "../../src/jobs";
import { emit, FakeEventSource, stubPipeline } from "./fakePipeline";

afterEach(() => {
  vi.unstubAllGlobals();
});

async function streamOpened(): Promise<FakeEventSource> {
  await vi.waitFor(() => expect(FakeEventSource.instances).toHaveLength(1));
  return FakeEventSource.instances[0];
}

test("jobUrl points to the events, pdf and tex of a job", () => {
  expect(jobUrl("abc", "events")).toBe("/api/jobs/abc/events");
  expect(jobUrl("abc", "pdf")).toBe("/api/jobs/abc/pdf");
  expect(jobUrl("abc", "tex")).toBe("/api/jobs/abc/tex");
});

test("runJob posts the text with the local backend", async () => {
  const fakeFetch = stubPipeline();
  const result = runJob("ciao è");
  await streamOpened();
  emit("succeeded");
  await result;

  expect(fakeFetch).toHaveBeenCalledOnce();
  const [url, init] = fakeFetch.mock.calls[0];
  expect(url).toBe("/api/jobs");
  expect(init?.method).toBe("POST");
  expect(init?.headers).toEqual({ "Content-Type": "application/json" });
  expect(JSON.parse(String(init?.body))).toEqual({ text: "ciao è", backend: "local" });
});

test("runJob returns the job id on succeeded and closes the stream", async () => {
  stubPipeline();
  const result = runJob("ciao");
  const stream = await streamOpened();
  expect(stream.url).toBe("/api/jobs/job-1/events");

  emit("succeeded");

  expect(await result).toBe("job-1");
  expect(stream.closed).toBe(true);
});

test("runJob returns null on error, closes the stream and opens no other", async () => {
  stubPipeline();
  const result = runJob("ciao");
  const stream = await streamOpened();

  emit("error");

  expect(await result).toBeNull();
  expect(stream.closed).toBe(true);
  expect(FakeEventSource.instances).toHaveLength(1);
});

test("runJob returns null without a stream when the pipeline answers 502", async () => {
  const fakeFetch = stubPipeline();
  fakeFetch.mockResolvedValueOnce(new Response("Bad Gateway", { status: 502 }));

  expect(await runJob("ciao")).toBeNull();
  expect(FakeEventSource.instances).toHaveLength(0);
});

test("runJob returns null without a stream when fetch fails", async () => {
  const fakeFetch = stubPipeline();
  fakeFetch.mockRejectedValueOnce(new TypeError("Failed to fetch"));

  expect(await runJob("ciao")).toBeNull();
  expect(FakeEventSource.instances).toHaveLength(0);
});

test("runJob returns null without a stream when the 202 body is not JSON", async () => {
  const fakeFetch = stubPipeline();
  fakeFetch.mockResolvedValueOnce(new Response("not json", { status: 202 }));

  expect(await runJob("ciao")).toBeNull();
  expect(FakeEventSource.instances).toHaveLength(0);
});
