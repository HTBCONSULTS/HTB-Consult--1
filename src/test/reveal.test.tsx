import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import Reveal from "@/components/Reveal";

describe("Reveal", () => {
  it("renders children with the requested element, class and id", () => {
    const html = renderToStaticMarkup(
      <Reveal as="article" className="card" id="a1" index={2}>
        <p>Hello</p>
      </Reveal>,
    );
    expect(html).toMatch(/^<article[^>]*class="card"/);
    expect(html).toContain('id="a1"');
    expect(html).toContain("<p>Hello</p>");
  });

  it("starts hidden so it can fade up when scrolled into view", () => {
    const html = renderToStaticMarkup(<Reveal><span>scroll</span></Reveal>);
    expect(html).toContain("opacity:0");
  });
});
