import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import api from "../api/client";
import CodeWorkspacePage from "./CodeWorkspacePage";

vi.mock("@monaco-editor/react", () => ({ default: ({ value, onChange }) => <textarea aria-label="Code editor" value={value} onChange={(event) => onChange(event.target.value)} /> }));
vi.mock("../api/client", () => ({ default: { get: vi.fn(), post: vi.fn() } }));

describe("CodeWorkspacePage", () => {
  beforeEach(() => { vi.clearAllMocks(); localStorage.clear(); api.get.mockResolvedValue({ data: { submissions: [] } }); });
  const renderPage = () => render(
    <MemoryRouter initialEntries={[{
      pathname: "/app/problems/p1/code",
      state: { problem: { _id: "p1", title: "Two Sum", source: "manual", topics: ["Array"] } }
    }]}>
      <Routes><Route path="/app/problems/:id/code" element={<CodeWorkspacePage />} /></Routes>
    </MemoryRouter>
  );

  it("autosaves language-specific drafts", async () => {
    renderPage(); fireEvent.change(screen.getByLabelText("Code editor"), { target: { value: "console.log(42)" } });
    await waitFor(() => expect(localStorage.getItem("algomentor_draft_p1_javascript")).toBe("console.log(42)"), { timeout: 1200 });
  });

  it("runs code and displays execution output", async () => {
    api.post.mockResolvedValue({ data: { submission: { _id: "s1", status: "completed", output: "42", executionTimeMs: 8, memoryKb: 1000 } } });
    renderPage(); fireEvent.click(screen.getByRole("button", { name: "Run" }));
    await waitFor(() => expect(screen.getByText("42")).toBeInTheDocument());
    expect(api.post.mock.calls[0][1]).toMatchObject({ problem: "p1", mode: "run", language: "javascript" });
  });
});
