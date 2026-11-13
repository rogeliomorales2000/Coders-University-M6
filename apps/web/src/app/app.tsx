import { Router } from "./router";
import { AppProviders } from "./providers";

export function App() {
  return (
    <AppProviders>
      <Router />
    </AppProviders>
  );
}
