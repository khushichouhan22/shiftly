import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AdminConfirmDialog } from "./AdminConfirmDialog";
import { AdminDataTable, type AdminTableColumn } from "./AdminDataTable";
import { AdminModal } from "./AdminModal";
import { AdminNotice } from "./AdminNotice";
import { AdminPageHeader } from "./AdminPageHeader";
import { AdminSelect } from "./AdminSelect";
import { AdminTextInput } from "./AdminTextInput";
import { AdminTextarea } from "./AdminTextarea";

interface DemoRow {
  id: string;
  name: string;
  xp: number;
}

const COLUMNS: readonly AdminTableColumn<DemoRow>[] = [
  {
    key: "name",
    header: "Name",
    sortValue: (r) => r.name,
    cell: (r) => r.name,
  },
  {
    key: "xp",
    header: "XP",
    align: "right",
    sortValue: (r) => r.xp,
    cell: (r) => r.xp,
  },
];

describe("Admin UI kit", () => {
  afterEach(() => {
    cleanup();
  });

  it("renders AdminPageHeader with breadcrumbs, title, subtitle, and actions", () => {
    render(
      <AdminPageHeader
        breadcrumbs={[
          { label: "Scenarios", href: "/admin/scenarios" },
          { label: "Late Delivery" },
        ]}
        title="Edit [scenario]"
        subtitle="Update steps and feedback."
        actions={<button type="button">Save</button>}
      />,
    );

    expect(
      screen.getByRole("link", { name: "Scenarios" }).getAttribute("href"),
    ).toBe("/admin/scenarios");
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(
      "Edit [scenario]",
    );
    expect(screen.getByText("Update steps and feedback.")).toBeDefined();
    expect(screen.getByRole("button", { name: "Save" })).toBeDefined();
  });

  it("filters and sorts rows in AdminDataTable", () => {
    const rows: DemoRow[] = [
      { id: "1", name: "Vikram", xp: 400 },
      { id: "2", name: "Aarohi", xp: 900 },
      { id: "3", name: "Kavya", xp: 150 },
    ];

    render(
      <AdminDataTable
        title="Users"
        rows={rows}
        columns={COLUMNS}
        getRowKey={(r) => r.id}
        searchFn={(r, q) => r.name.toLowerCase().includes(q)}
        searchPlaceholder="Search users"
        noResultsMessage="Nobody matched"
      />,
    );

    expect(screen.getByText("Users (3)")).toBeDefined();

    // Sort by XP ascending then descending
    const xpBtn = screen.getByRole("button", { name: /XP/ });
    fireEvent.click(xpBtn);
    let cells = screen.getAllByRole("cell");
    expect(cells[0]?.textContent).toBe("Kavya");

    fireEvent.click(xpBtn);
    cells = screen.getAllByRole("cell");
    expect(cells[0]?.textContent).toBe("Aarohi");

    // Search filter
    const searchInput = screen.getByPlaceholderText("Search users");
    fireEvent.change(searchInput, { target: { value: "aar" } });
    expect(screen.getByText("Users (1)")).toBeDefined();
    expect(screen.getByText("Aarohi")).toBeDefined();
    expect(screen.queryByText("Vikram")).toBeNull();

    // No results state
    fireEvent.change(searchInput, { target: { value: "zzz" } });
    expect(screen.getByText("Nobody matched")).toBeDefined();
  });

  it("traps focus, handles Escape, and restores trigger focus in AdminModal", () => {
    function ModalHarness() {
      const [open, setOpen] = useState(false);
      return (
        <div>
          <button type="button" onClick={() => setOpen(true)}>
            Open modal
          </button>
          <AdminModal
            open={open}
            onClose={() => setOpen(false)}
            title="Create team"
            description="Add a team to the org."
            footer={
              <button type="button" onClick={() => setOpen(false)}>
                Save team
              </button>
            }
          >
            <AdminTextInput label="Team name" placeholder="Support C" />
          </AdminModal>
        </div>
      );
    }

    render(<ModalHarness />);

    const trigger = screen.getByRole("button", { name: "Open modal" });
    trigger.focus();
    fireEvent.click(trigger);

    const dialog = screen.getByRole("dialog", { name: "Create team" });
    expect(dialog.getAttribute("aria-modal")).toBe("true");

    const closeBtn = screen.getByRole("button", { name: "Close dialog" });
    const saveBtn = screen.getByRole("button", { name: "Save team" });

    // Initial focus enters the dialog (close button is first focusable)
    expect(document.activeElement).toBe(closeBtn);

    // Shift+Tab from first wraps to last
    fireEvent.keyDown(window, { key: "Tab", shiftKey: true });
    expect(document.activeElement).toBe(saveBtn);

    // Tab from last wraps to first
    fireEvent.keyDown(window, { key: "Tab" });
    expect(document.activeElement).toBe(closeBtn);

    // Escape closes and restores focus to trigger
    fireEvent.keyDown(window, { key: "Escape" });
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(document.activeElement).toBe(trigger);
  });

  it("renders AdminConfirmDialog and calls onConfirm without window.confirm", () => {
    const onConfirm = vi.fn();
    const onClose = vi.fn();

    render(
      <AdminConfirmDialog
        open
        onClose={onClose}
        onConfirm={onConfirm}
        title="Delete user"
        description="This removes the user permanently."
        confirmLabel="Delete"
        error="Could not delete user"
      />,
    );

    expect(screen.getByRole("alert").textContent).toContain("Could not delete user");
    fireEvent.click(screen.getByRole("button", { name: "Delete" }));
    expect(onConfirm).toHaveBeenCalledTimes(1);
  });

  it("wires accessible labels, hints, and error alerts on inputs, textarea, select, and notices", () => {
    const onDismiss = vi.fn();
    render(
      <div>
        <AdminTextInput label="Full name" error="Name is required" />
        <AdminTextarea label="Situation" hint="Shown before step 1" />
        <AdminSelect
          label="Role"
          placeholder="Choose role"
          options={[
            { value: "EMPLOYEE", label: "Employee" },
            { value: "ADMIN", label: "Admin" },
          ]}
        />
        <AdminNotice tone="success" message="Saved changes" onDismiss={onDismiss} />
        <AdminNotice tone="error" message="Request failed" />
      </div>,
    );

    const nameInput = screen.getByLabelText("Full name");
    expect(nameInput.getAttribute("aria-invalid")).toBe("true");
    expect(screen.getByText("Name is required").getAttribute("role")).toBe("alert");

    const situation = screen.getByLabelText("Situation");
    expect(situation.getAttribute("aria-describedby")).toBeTruthy();
    expect(screen.getByText("Shown before step 1")).toBeDefined();

    const roleSelect = screen.getByLabelText("Role");
    expect(roleSelect.tagName).toBe("SELECT");

    expect(screen.getByRole("status").textContent).toContain("Saved changes");
    fireEvent.click(screen.getByRole("button", { name: "Dismiss notice" }));
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });
});
