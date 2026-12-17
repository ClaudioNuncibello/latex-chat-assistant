export type JobResource = "events" | "pdf" | "tex";

export function jobUrl(jobId: string, resource: JobResource): string {
  return `/api/jobs/${jobId}/${resource}`;
}

async function createJob(text: string): Promise<string | null> {
  try {
    const response = await fetch("/api/jobs", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text, backend: "local" }),
    });
    if (response.status !== 202) {
      return null;
    }
    const { id } = (await response.json()) as { id: string };
    return id;
  } catch {
    return null;
  }
}

function waitForJob(jobId: string): Promise<string | null> {
  return new Promise((resolve) => {
    const events = new EventSource(jobUrl(jobId, "events"));
    // Without close() the browser reopens the stream on its own after it ends
    events.addEventListener("succeeded", () => {
      events.close();
      resolve(jobId);
    });
    events.addEventListener("error", () => {
      events.close();
      resolve(null);
    });
  });
}

export async function runJob(text: string): Promise<string | null> {
  const jobId = await createJob(text);
  return jobId === null ? null : waitForJob(jobId);
}
