import { Route, Routes } from "react-router-dom";
import { HomePage } from "./pages/HomePage";

interface AppProps {
  convexConfigured: boolean;
}

export default function App({ convexConfigured }: AppProps) {
  return (
    <Routes>
      <Route
        path="/"
        element={<HomePage convexConfigured={convexConfigured} />}
      />
    </Routes>
  );
}
