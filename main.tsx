import { createRoot } from "react-dom/client";
import "../hnstv-web/static/css/style.css";
import "../hnstv-web/static/css/auth.css";
import "../hnstv-web/static/css/paid.css";
import App from "./App";

createRoot(document.getElementById("root")!).render(<App />);
