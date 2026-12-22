import { StrictMode } from "react";
import { createRoot } from "react-dom/client";

import App from "./app/App";
import { BoCungCapUngDung } from "./app/boCungCap";
import "@fontsource/be-vietnam-pro/400.css";
import "@fontsource/be-vietnam-pro/500.css";
import "@fontsource/be-vietnam-pro/600.css";
import "@fontsource/be-vietnam-pro/700.css";
import "@fontsource/be-vietnam-pro/800.css";
import "./styles/chung.css";
// Quy chuẩn tương tác nạp sau cùng để thống nhất hover, focus, chuyển trạng thái.
import "./styles/tuong-tac.css";
import "./styles/giao-dien.css";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <BoCungCapUngDung>
      <App />
    </BoCungCapUngDung>
  </StrictMode>,
);
