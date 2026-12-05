import { createFileRoute, Navigate } from '@tanstack/react-router';

export const Route = createFileRoute('/settings/')({
  component: SettingsIndex,
});

function SettingsIndex() {
  return <Navigate to="/settings/accounts" />;
}
