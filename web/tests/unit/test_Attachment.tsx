import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, test } from "vitest";
import { Attachment } from "../../src/Attachment";

afterEach(cleanup);

function linkAttributes(link: HTMLElement): Record<string, string | null> {
  return {
    text: link.textContent,
    href: link.getAttribute("href"),
    target: link.getAttribute("target"),
    rel: link.getAttribute("rel"),
    download: link.getAttribute("download"),
  };
}

test("an active attachment shows the name and the three actions in order", () => {
  const { container } = render(<Attachment jobId="abc" active />);

  expect(container.firstElementChild?.className).toBe("attachment");
  expect(screen.getByText("documento.pdf")).toBeTruthy();
  expect(screen.getAllByRole("link").map(linkAttributes)).toEqual([
    { text: "apri", href: "/api/jobs/abc/pdf", target: "_blank", rel: "noopener", download: null },
    {
      text: "scarica PDF",
      href: "/api/jobs/abc/pdf",
      target: null,
      rel: null,
      download: "documento.pdf",
    },
    {
      text: "scarica .tex",
      href: "/api/jobs/abc/tex",
      target: null,
      rel: null,
      download: "documento.tex",
    },
  ]);
});

test("a replaced attachment shows only the name", () => {
  const { container } = render(<Attachment jobId="abc" active={false} />);

  expect(container.firstElementChild?.className).toBe("attachment replaced");
  expect(container.textContent).toBe("documento.pdf");
  expect(screen.queryAllByRole("link")).toEqual([]);
});
