import { Suspense } from "react";
import { TeamsScreen } from "@/features/admin/people";
import {
  createTeamAction,
  deleteTeamAction,
  loadAdminTeams,
  updateTeamAction,
} from "@/server/admin/people";
import AdminLoading from "../loading";

async function AdminTeamsContent() {
  const data = await loadAdminTeams();

  return (
    <TeamsScreen
      teams={data.teams}
      eligibleManagers={data.eligibleManagers}
      onCreateTeam={createTeamAction}
      onUpdateTeam={updateTeamAction}
      onDeleteTeam={deleteTeamAction}
    />
  );
}

export default function AdminTeamsPage() {
  return (
    <Suspense fallback={<AdminLoading />}>
      <AdminTeamsContent />
    </Suspense>
  );
}
