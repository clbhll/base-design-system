import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, it, vi } from "vitest";

import { App } from "../../lab/src/app";

vi.mock("../../lab/src/dev-tools", () => ({ DevTools: () => null }));

afterEach(cleanup);

it("lets the visual pass edit the message and independently remove both optional parts", async () => {
  const user = userEvent.setup();
  window.history.replaceState(null, "", "#/feedback/toast");
  render(<App />);
  const preview = within(screen.getByRole("group", { name: "Toast preview" }));

  expect(preview.getByText("Your changes have been saved.")).toBeVisible();
  expect(preview.getByRole("button", { name: "Undo" })).toHaveClass("base-button-subtle");

  await user.clear(screen.getByRole("textbox", { name: "Message" }));
  await user.type(screen.getByRole("textbox", { name: "Message" }), "Photo removed.");
  expect(preview.getByText("Photo removed.")).toBeVisible();

  await user.selectOptions(screen.getByRole("combobox", { name: "Leading media" }), "image");
  expect(screen.getByTestId("toast-leading-image")).toHaveAttribute("alt", "");
  await user.selectOptions(screen.getByRole("combobox", { name: "Leading media" }), "none");
  expect(screen.queryByTestId("toast-leading-image")).not.toBeInTheDocument();

  await user.click(screen.getByRole("checkbox", { name: "Trailing button" }));
  expect(preview.queryByRole("button")).not.toBeInTheDocument();
  expect(preview.getByText("Photo removed.")).toBeVisible();
});

it("pads the overlay so live toasts can be scrolled clear of the Toast band", async () => {
  const user = userEvent.setup();
  window.history.replaceState(null, "", "#/feedback/toast");
  render(<App />);
  const panel = screen.getByTestId("lab-overlay-surface").closest(".lab-overlay-panel");
  const clearance = () =>
    (panel as HTMLElement).style.getPropertyValue("--lab-toast-clearance");

  expect(clearance()).toBe("");
  await user.click(screen.getByRole("button", { name: "Show toast" }));
  await waitFor(() => expect(Number.parseFloat(clearance())).toBeGreaterThan(0));

  await user.click(screen.getByRole("button", { name: "Dismiss all" }));
  await waitFor(() => expect(clearance()).toBe("0px"));
});
