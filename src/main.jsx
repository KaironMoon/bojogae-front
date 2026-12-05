import { createRoot } from "react-dom/client";
import App from "./App.jsx";
import "./styles/index.css";
import { stripChunkReloadParam } from "./utils/chunk-recovery";

stripChunkReloadParam();

createRoot(document.getElementById("root")).render(<App />);
