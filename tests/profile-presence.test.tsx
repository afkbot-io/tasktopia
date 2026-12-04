import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { WorkspaceHeader } from "../src/client/components/WorkspaceHeader";

describe("profile presence", () => {
  it("places the connection indicator on the profile initial without a visible online label", () => {
    const markup = renderToStaticMarkup(<WorkspaceHeader location={null} notifications={null} view="map" onView={() => undefined} initial="Н" online onSettings={() => undefined} />);

    expect(markup).toContain("profile-presence-dot");
    expect(markup).toContain("aria-label=\"Профиль\"");
    expect(markup).toContain("data-online=\"true\"");
    expect(markup).not.toContain(">В сети<");
    expect(markup).toContain(">Н<");
  });
});
