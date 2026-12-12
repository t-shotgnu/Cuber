import { createRoot } from "react-dom/client";
import { errorMessage } from "./types";
import "./styles.css";

const status = document.getElementById("startup-status")!;

function showStartupError(error: unknown) {
  console.error(error);
  status.hidden = false;
  status.setAttribute("role", "alert");
  status.textContent = `Cuber could not start. ${errorMessage(error)}`;
}

void import("./app").then(({ default: App }) => {
  const root = createRoot(document.getElementById("root")!, { onUncaughtError: showStartupError });
  root.render(<App />);
  status.hidden = true;
}).catch(showStartupError);
