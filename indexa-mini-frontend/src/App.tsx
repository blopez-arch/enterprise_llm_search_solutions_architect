// src/App.tsx

import { useNavigate } from "react-router-dom";
import { LoginPage } from "./pages/LoginPage";

export default function App() {
  const navigate = useNavigate();

  return (
    <LoginPage
      onAuthenticated={() => {
        navigate("/search");
      }}
    />
  );
}