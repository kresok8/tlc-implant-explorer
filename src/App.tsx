import { lazy, Suspense } from "react";
import { ErrorBoundary } from "./components/ErrorBoundary";
import { Shell } from "./components/Shell";

const Scene = lazy(() => import("./three/Scene"));
const bare = new URLSearchParams(location.search).has("capture");

const Failed = () => (
  <div className="failed" role="alert"><p>The 3D model could not start on this device.</p><button className="btn" onClick={() => location.reload()}>Try again</button></div>
);

export default function App() {
  return <Shell bare={bare} scene={<ErrorBoundary fallback={<Failed />}><Suspense fallback={null}><Scene /></Suspense></ErrorBoundary>} />;
}
