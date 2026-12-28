import { Suspense } from "react";
import { UsersScreen } from "@/features/admin/people";
import {
  createUserAction,
  deleteUserAction,
  loadAdminUsers,
  setUserPasswordAction,
  updateUserAction,
} from "@/server/admin/people";
import AdminLoading from "../loading";

async function AdminUsersContent() {
  const data = await loadAdminUsers();

  return (
    <UsersScreen
      users={data.users}
      teams={data.teams}
      onCreateUser={createUserAction}
      onUpdateUser={updateUserAction}
      onSetUserPassword={setUserPasswordAction}
      onDeleteUser={deleteUserAction}
    />
  );
}

export default function AdminUsersPage() {
  return (
    <Suspense fallback={<AdminLoading />}>
      <AdminUsersContent />
    </Suspense>
  );
}
