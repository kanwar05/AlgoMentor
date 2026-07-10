import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import api from "../api/client";
import TodayPracticeQueue from "./TodayPracticeQueue";

vi.mock("../context/AuthContext", () => ({ useAuth: () => ({ demoMode: false }) }));
vi.mock("../api/client", () => ({ default: { get: vi.fn(), post: vi.fn() } }));

const response = {
  queue: {
    completion: 0,
    items: [
      { _id: "one", type: "revision", title: "Coin Change", difficulty: "Medium", estimatedMinutes: 25, status: "pending", reason: "Due today", link: "https://example.com" },
      { _id: "two", type: "mock_interview", title: "Google mock interview", difficulty: "Mixed", estimatedMinutes: 45, status: "pending", reason: "Timed practice", link: "/app/mock-interview" }
    ]
  },
  analytics: {}
};

describe("TodayPracticeQueue", () => {
  beforeEach(() => vi.clearAllMocks());

  it("shows a skeleton then renders today's personalized cards and progress", async () => {
    api.get.mockResolvedValue({ data: response });
    render(<MemoryRouter><TodayPracticeQueue /></MemoryRouter>);
    expect(screen.getByLabelText(/loading today's practice plan/i)).toBeInTheDocument();
    expect(await screen.findByText("Today’s study plan")).toBeInTheDocument();
    expect(screen.getByText("Coin Change")).toBeInTheDocument();
    expect(screen.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "0");
  });

  it("completes a queue item through the API and refreshes progress", async () => {
    api.get.mockResolvedValue({ data: response });
    api.post.mockResolvedValue({ data: { ...response, queue: { ...response.queue, completion: 50, items: [{ ...response.queue.items[0], status: "completed" }, response.queue.items[1]] } } });
    render(<MemoryRouter><TodayPracticeQueue /></MemoryRouter>);
    await screen.findByText("Coin Change");
    fireEvent.click(screen.getAllByRole("button", { name: /complete/i })[0]);
    await waitFor(() => expect(api.post).toHaveBeenCalledWith("/today/complete", { itemId: "one", timezoneOffset: new Date().getTimezoneOffset() }));
    expect(await screen.findByText("50%")).toBeInTheDocument();
  });

  it("renders a retryable empty state when generation fails", async () => {
    api.get.mockRejectedValue(new Error("Offline"));
    render(<MemoryRouter><TodayPracticeQueue /></MemoryRouter>);
    expect(await screen.findByText("Today’s plan is taking a break")).toBeInTheDocument();
    expect(screen.getByText("Offline")).toBeInTheDocument();
  });
});
