import { afterEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import PasswordRecoveryForm from "@/components/PasswordRecoveryForm";

describe("Password recovery UI", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("submits an email request without exposing account existence", async () => {
    const fetchMock = vi.fn().mockResolvedValue(Response.json({ message: "Request received." }, { status: 202 }));
    vi.stubGlobal("fetch", fetchMock);
    render(<PasswordRecoveryForm locale="en" />);

    fireEvent.change(screen.getByLabelText("Email"), { target: { value: "person@example.invalid" } });
    fireEvent.click(screen.getByRole("button", { name: "Send instructions" }));

    await waitFor(() => expect(fetchMock).toHaveBeenCalledWith("/api/auth/password-recovery", expect.objectContaining({ method: "POST" })));
    expect(await screen.findByRole("status")).toHaveTextContent(/If this email belongs to an active account/);
  });
});
