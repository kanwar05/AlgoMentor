import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import api from "../api/client";
import MistakeJournalModal from "./MistakeJournalModal";

vi.mock("../api/client", () => ({ default: { post: vi.fn(), put: vi.fn() } }));

describe("MistakeJournalModal", () => {
  beforeEach(() => vi.clearAllMocks());
  it("captures a complete reflection after solving", async () => {
    api.post.mockResolvedValue({ data: { entry: { _id: "journal-1" } } });
    const onSaved = vi.fn();
    render(<MistakeJournalModal problem={{ _id: "problem-1", title: "Two Sum", source: "manual" }} onClose={vi.fn()} onSaved={onSaved} />);
    fireEvent.change(screen.getByLabelText("Wrong assumption"), { target: { value: "I needed sorting" } });
    fireEvent.change(screen.getByLabelText("Lesson learned"), { target: { value: "Use a complement map" } });
    fireEvent.click(screen.getByRole("button", { name: "Add to journal" }));
    await waitFor(() => expect(api.post).toHaveBeenCalled());
    expect(api.post.mock.calls[0][1]).toMatchObject({ problem: "problem-1", wrongAssumption: "I needed sorting", lessonLearned: "Use a complement map" });
    expect(onSaved).toHaveBeenCalled();
  });
});
