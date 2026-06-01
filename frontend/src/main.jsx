import "./index.css";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import ILA from "./ILA.jsx";

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <ILA />
  </StrictMode>
);
