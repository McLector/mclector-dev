import { afterEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { CopyLinkButton } from "./CopyLinkButton";

// userEvent installs its own clipboard stub, so these tests click with fireEvent and supply the clipboard.
function stubClipboard(writeText: ((text: string) => Promise<void>) | undefined) {
  Object.defineProperty(navigator, "clipboard", {
    configurable: true,
    value: writeText ? { writeText: vi.fn(writeText) } : undefined,
  });
}

const URL = "https://example.test/#/project/eiyu-system";

afterEach(() => {
  stubClipboard(undefined);
  vi.restoreAllMocks();
});

describe("CopyLinkButton", () => {
  it("reads Copy link until pressed", () => {
    stubClipboard(() => Promise.resolve());
    render(<CopyLinkButton url={URL} />);
    expect(screen.getByRole("button", { name: "Copy link" })).toBeInTheDocument();
  });

  it("copies the exact link and confirms, out loud as well as on the button", async () => {
    stubClipboard(() => Promise.resolve());
    render(<CopyLinkButton url={URL} />);

    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Copy link" }));
    });

    expect(navigator.clipboard.writeText).toHaveBeenCalledWith(URL);
    expect(screen.getByRole("button", { name: "Link copied" })).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent("Link copied");
  });

  it("says so when the browser refuses the copy", async () => {
    stubClipboard(() => Promise.reject(new Error("denied")));
    render(<CopyLinkButton url={URL} />);

    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Copy link" }));
    });

    expect(screen.getByRole("button", { name: "Couldn't copy" })).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent("Couldn't copy");
  });

  it("says so when there is no clipboard API at all (insecure context)", async () => {
    stubClipboard(undefined);
    render(<CopyLinkButton url={URL} />);

    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Copy link" }));
    });

    expect(screen.getByRole("button", { name: "Couldn't copy" })).toBeInTheDocument();
  });

  it("goes back to Copy link after a moment", async () => {
    stubClipboard(() => Promise.resolve());
    render(<CopyLinkButton url={URL} resetAfterMs={20} />);

    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Copy link" }));
    });
    expect(screen.getByRole("button", { name: "Link copied" })).toBeInTheDocument();

    await waitFor(() => expect(screen.getByRole("button", { name: "Copy link" })).toBeInTheDocument());
    expect(screen.getByRole("status")).toBeEmptyDOMElement();
  });

  it("does not update after it unmounts mid-copy", async () => {
    let resolve: () => void = () => {};
    stubClipboard(() => new Promise<void>((r) => (resolve = r)));
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const { unmount } = render(<CopyLinkButton url={URL} />);

    fireEvent.click(screen.getByRole("button", { name: "Copy link" }));
    unmount();
    await act(async () => resolve());

    expect(error).not.toHaveBeenCalled();
  });
});
